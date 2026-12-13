const nodemailer = require('nodemailer');
const env = require('../config/env');
const AutomationRecord = require('../models/AutomationRecord');
const Notification = require('../models/Notification');
const { getNestedValue } = require('./conditionEngine');
const executionLogger = require('./executionLogger');

/**
 * Resolve {{trigger.path}} and {{steps.stepId.path}} placeholders recursively.
 * Collects any missing referenced paths so incomplete inputs fail explicitly.
 */
function resolveTemplates(value, context, missingPaths = []) {
  if (typeof value === 'string') {
    const exactMatch = value.match(/^\{\{\s*([^}]+)\s*\}\}$/);
    if (exactMatch) {
      const path = exactMatch[1].trim();
      const lookup = getNestedValue(context, path);
      if (!lookup.exists || lookup.value === null || lookup.value === '') {
        missingPaths.push(path);
        return undefined;
      }
      return lookup.value;
    }

    return value.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, rawPath) => {
      const path = rawPath.trim();
      const lookup = getNestedValue(context, path);
      if (!lookup.exists || lookup.value === null || lookup.value === '') {
        missingPaths.push(path);
        return '';
      }
      return typeof lookup.value === 'object' ? JSON.stringify(lookup.value) : String(lookup.value);
    });
  }

  if (Array.isArray(value)) {
    return value.map((item) => resolveTemplates(item, context, missingPaths));
  }

  if (value && typeof value === 'object') {
    const resolved = {};
    for (const [k, v] of Object.entries(value)) {
      resolved[k] = resolveTemplates(v, context, missingPaths);
    }
    return resolved;
  }

  return value;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSingleAction(action, resolvedConfig, { userId, workflowId, runId }) {
  switch (action.type) {
    case 'createRecord': {
      const { entity, data } = resolvedConfig;
      if (!entity || !String(entity).trim()) {
        throw new Error('createRecord requires a non-empty entity');
      }
      if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
        throw new Error('createRecord requires a non-empty data object');
      }

      const record = await AutomationRecord.create({
        userId,
        workflowId,
        runId,
        entity: String(entity).trim(),
        data,
      });

      return {
        recordId: record._id.toString(),
        entity: record.entity,
        data: record.data,
      };
    }

    case 'notification': {
      const { title, message } = resolvedConfig;
      if (!title || !String(title).trim() || !message || !String(message).trim()) {
        throw new Error('notification requires non-empty title and message');
      }

      const notification = await Notification.create({
        userId,
        workflowId,
        runId,
        title: String(title).trim(),
        message: String(message).trim(),
      });

      return {
        notificationId: notification._id.toString(),
        title: notification.title,
        message: notification.message,
      };
    }

    case 'sendEmail': {
      if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
        throw new Error(
          'Email provider is not configured (set SMTP_HOST, SMTP_USER, and SMTP_PASS in environment variables)'
        );
      }

      const { to, subject, body } = resolvedConfig;
      if (!to || !subject || !body) {
        throw new Error('sendEmail requires to, subject, and body');
      }

      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });

      const info = await transporter.sendMail({
        from: env.SMTP_FROM || env.SMTP_USER,
        to,
        subject,
        text: body,
      });

      return {
        messageId: info.messageId,
        accepted: info.accepted,
        to,
        subject,
      };
    }

    case 'http_request': {
      const { method = 'GET', url, headers = {}, body } = resolvedConfig;
      if (!url || !/^https?:\/\//i.test(String(url))) {
        throw new Error('http_request requires a valid http:// or https:// url');
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);

      try {
        const fetchOptions = {
          method: String(method).toUpperCase(),
          headers: { 'Content-Type': 'application/json', ...headers },
          signal: controller.signal,
        };
        if (body !== undefined && !['GET', 'HEAD'].includes(fetchOptions.method)) {
          fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
        }

        const response = await fetch(url, fetchOptions);
        const text = await response.text();
        let parsedBody = text;
        try {
          parsedBody = JSON.parse(text);
        } catch {
          // Keep plain text when response is not JSON
        }

        if (!response.ok) {
          throw new Error(`HTTP request failed with status ${response.status}`);
        }

        return {
          status: response.status,
          body: parsedBody,
        };
      } finally {
        clearTimeout(timer);
      }
    }

    case 'transform': {
      return resolvedConfig.mappings || resolvedConfig;
    }

    case 'delay': {
      const delayMs = Math.min(Math.max(Number(resolvedConfig.delayMs) || 100, 100), 10000);
      await sleep(delayMs);
      return { delayedMs: delayMs };
    }

    case 'log_output': {
      return {
        logged: true,
        message: resolvedConfig.message || '',
      };
    }

    default:
      throw new Error(`Unsupported action type "${action.type}"`);
  }
}

function sanitizeConfigForLog(config) {
  if (!config || typeof config !== 'object') return config;
  const clone = { ...config };
  if (clone.headers && typeof clone.headers === 'object') {
    const maskedHeaders = {};
    for (const [k, v] of Object.entries(clone.headers)) {
      const lower = k.toLowerCase();
      maskedHeaders[k] =
        lower === 'authorization' || lower === 'x-api-key' || lower === 'x-webhook-token'
          ? '[REDACTED]'
          : v;
    }
    clone.headers = maskedHeaders;
  }
  return clone;
}

/**
 * Step 4: Execute actions sequentially, halting on the first failure
 * and marking remaining actions as skipped.
 */
async function executeActions(actions, context, executionLog, metadata) {
  for (let i = 0; i < actions.length; i += 1) {
    const action = actions[i];
    const stepName = action.name || action.id;
    const missingPaths = [];
    const resolvedConfig = resolveTemplates(action.config || {}, context, missingPaths);

    const logEntry = executionLogger.startStep(
      stepName,
      action.type,
      sanitizeConfigForLog(resolvedConfig)
    );

    try {
      if (missingPaths.length > 0) {
        throw new Error(`Missing required input field(s): ${missingPaths.join(', ')}`);
      }

      const output = await runSingleAction(action, resolvedConfig, metadata);
      context.steps[action.id] = output;
      executionLog.push(executionLogger.succeedStep(logEntry, output));
    } catch (err) {
      executionLog.push(executionLogger.failStep(logEntry, err));

      for (let j = i + 1; j < actions.length; j += 1) {
        const remaining = actions[j];
        executionLog.push(
          executionLogger.skipStep(
            remaining.name || remaining.id,
            remaining.type,
            `Skipped because previous step "${stepName}" failed`
          )
        );
      }

      return {
        success: false,
        errorMessage: err.message,
      };
    }
  }

  return {
    success: true,
    errorMessage: null,
  };
}

module.exports = {
  resolveTemplates,
  executeActions,
};
