const { z } = require('zod');
const cron = require('node-cron');

const TRIGGER_TYPES = ['manual', 'webhook', 'schedule'];
const CONDITION_OPERATORS = ['equals', 'notEquals', 'greaterThan', 'lessThan', 'contains'];
const ACTION_TYPES = [
  'createRecord',
  'notification',
  'sendEmail',
  'http_request',
  'transform',
  'delay',
  'log_output',
];

const triggerSchema = z
  .object({
    type: z.enum(TRIGGER_TYPES),
    config: z.record(z.any()).optional().default({}),
  })
  .superRefine((trigger, ctx) => {
    if (trigger.type === 'schedule') {
      const interval = trigger.config?.intervalMinutes;
      const cronExpr = trigger.config?.cron;

      if (interval !== undefined && (typeof interval !== 'number' || interval < 1)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'intervalMinutes'],
          message: 'Scheduled trigger intervalMinutes must be at least 1',
        });
      }

      if (cronExpr !== undefined) {
        if (typeof cronExpr !== 'string' || !cronExpr.trim() || !cron.validate(cronExpr.trim())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['config', 'cron'],
            message: 'Scheduled trigger cron expression is invalid',
          });
        }
      }

      if (!interval && (!cronExpr || typeof cronExpr !== 'string' || !cronExpr.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config'],
          message: 'Scheduled trigger requires either intervalMinutes or a valid cron expression',
        });
      }
    }
  });

const conditionSchema = z
  .object({
    enabled: z.boolean().default(false),
    field: z.string().trim().max(200).optional().default(''),
    operator: z.enum(CONDITION_OPERATORS).default('equals'),
    value: z.any().optional().default(''),
  })
  .superRefine((condition, ctx) => {
    if (condition.enabled) {
      if (!condition.field || !condition.field.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['field'],
          message: 'Condition field is required when condition is enabled',
        });
      }
      if (condition.value === undefined || condition.value === null || condition.value === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['value'],
          message: 'Condition value is required when condition is enabled',
        });
      }
      if (
        (condition.operator === 'greaterThan' || condition.operator === 'lessThan') &&
        Number.isNaN(Number(condition.value))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['value'],
          message: `${condition.operator} operator requires a numeric value`,
        });
      }
    }
  });

function validateActionConfig(action, ctx) {
  const cfg = action.config || {};

  if (action.type === 'createRecord') {
    if (!cfg.entity || typeof cfg.entity !== 'string' || !cfg.entity.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'entity'],
        message: 'createRecord action requires a non-empty entity name',
      });
    }
    if (!cfg.data || typeof cfg.data !== 'object' || Object.keys(cfg.data).length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'data'],
        message: 'createRecord action requires a non-empty data object',
      });
    }
  } else if (action.type === 'notification') {
    if (!cfg.title || typeof cfg.title !== 'string' || !cfg.title.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'title'],
        message: 'notification action requires a non-empty title',
      });
    }
    if (!cfg.message || typeof cfg.message !== 'string' || !cfg.message.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'message'],
        message: 'notification action requires a non-empty message',
      });
    }
  } else if (action.type === 'sendEmail') {
    const to = typeof cfg.to === 'string' ? cfg.to.trim() : '';
    const isTemplate = to.includes('{{') && to.includes('}}');
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to);
    if (!to || (!isTemplate && !isValidEmail)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'to'],
        message: 'sendEmail action requires a valid recipient email or template variable',
      });
    }
    if (!cfg.subject || typeof cfg.subject !== 'string' || !cfg.subject.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'subject'],
        message: 'sendEmail action requires a non-empty subject',
      });
    }
    if (!cfg.body || typeof cfg.body !== 'string' || !cfg.body.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'body'],
        message: 'sendEmail action requires a non-empty body',
      });
    }
  } else if (action.type === 'http_request') {
    if (!cfg.url || typeof cfg.url !== 'string' || !cfg.url.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'url'],
        message: 'http_request action requires a non-empty url',
      });
    }
  } else if (action.type === 'delay') {
    if (typeof cfg.delayMs !== 'number' || cfg.delayMs < 100 || cfg.delayMs > 10000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'delayMs'],
        message: 'delay action requires delayMs between 100 and 10000',
      });
    }
  } else if (action.type === 'log_output') {
    if (!cfg.message || typeof cfg.message !== 'string' || !cfg.message.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['config', 'message'],
        message: 'log_output action requires a non-empty message',
      });
    }
  }
}

const actionSchema = z
  .object({
    id: z.string().trim().min(1, 'Action id is required'),
    type: z.enum(ACTION_TYPES),
    name: z.string().trim().min(1).max(100).optional().default('Action Step'),
    config: z.record(z.any()).default({}),
  })
  .superRefine(validateActionConfig);

const nodeSchema = z.object({
  id: z.string().trim().min(1),
  type: z.string().trim().min(1),
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  data: z.record(z.any()).optional().default({}),
});

const edgeSchema = z.object({
  id: z.string().trim().min(1),
  source: z.string().trim().min(1),
  target: z.string().trim().min(1),
  sourceHandle: z.string().nullable().optional(),
  targetHandle: z.string().nullable().optional(),
});

const createWorkflowSchema = z.object({
  name: z.string().trim().min(2, 'Workflow name must be at least 2 characters').max(100),
  description: z.string().trim().max(500).optional().default(''),
  trigger: triggerSchema.default({ type: 'manual', config: {} }),
  condition: conditionSchema.optional().default({ enabled: false, field: '', operator: 'equals', value: '' }),
  actions: z.array(actionSchema).min(1, 'Workflow must include at least one action'),
  nodes: z.array(nodeSchema).optional().default([]),
  edges: z.array(edgeSchema).optional().default([]),
  isActive: z.boolean().optional().default(false),
});

const updateWorkflowSchema = z
  .object({
    name: z.string().trim().min(2, 'Workflow name must be at least 2 characters').max(100).optional(),
    description: z.string().trim().max(500).optional(),
    trigger: triggerSchema.optional(),
    condition: conditionSchema.optional(),
    actions: z.array(actionSchema).min(1, 'Workflow must include at least one action').optional(),
    nodes: z.array(nodeSchema).optional(),
    edges: z.array(edgeSchema).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const statusWorkflowSchema = z.object({
  isActive: z.boolean(),
});

const listWorkflowsQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  status: z.enum(['all', 'active', 'inactive']).optional().default('all'),
  triggerType: z.enum(['all', ...TRIGGER_TYPES]).optional().default('all'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

module.exports = {
  createWorkflowSchema,
  updateWorkflowSchema,
  statusWorkflowSchema,
  listWorkflowsQuerySchema,
};
