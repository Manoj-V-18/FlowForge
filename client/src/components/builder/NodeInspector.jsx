import React from 'react';
import { Copy, KeyRound, Settings2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField, Input, Select, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/common/ToastProvider';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function NodeInspector({
  selectedNode,
  workflowId,
  workflowMeta,
  workflowDescription = '',
  onChangeDescription,
  revealedWebhookToken,
  onUpdateNode,
  onDeleteNode,
  onRotateWebhookToken,
  rotatingToken,
}) {
  const { toast } = useToast();

  if (!selectedNode) {
    return (
      <aside className="flex h-full w-72 shrink-0 flex-col border-l border-border bg-surface lg:w-80">
        <div className="border-b border-border px-4 py-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Workflow Settings
          </h2>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {onChangeDescription && (
            <FormField
              label="Workflow description"
              htmlFor="workflow-description"
              hint="Shown on the Workflows list to help teammates understand this automation."
            >
              <Textarea
                id="workflow-description"
                rows={3}
                value={workflowDescription}
                onChange={(e) => onChangeDescription(e.target.value)}
                placeholder="Describe what this workflow automates..."
              />
            </FormField>
          )}

          <div className="rounded-md border border-border bg-canvas p-3.5">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink">
              <Settings2 className="h-3.5 w-3.5 text-ink-secondary" />
              <span>Node Inspector</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Click any Trigger, Condition, or Action node on the canvas to configure its fields,
              or press <kbd className="rounded border border-border bg-surface px-1 font-mono text-[10px]">Delete</kbd> to remove a selected node.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const updateData = (patch) => {
    onUpdateNode(selectedNode.id, {
      ...selectedNode.data,
      ...patch,
    });
  };

  const updateConfig = (patch) => {
    onUpdateNode(selectedNode.id, {
      ...selectedNode.data,
      config: {
        ...(selectedNode.data?.config || {}),
        ...patch,
      },
    });
  };

  const copyText = (text, label) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied`, variant: 'info' });
  };

  const webhookUrl = workflowId ? `${API_BASE_URL}/webhooks/${workflowId}` : 'Save workflow to generate URL';

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-border bg-surface lg:w-80">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            {selectedNode.type} settings
          </h2>
          <p className="text-[11px] font-mono text-ink-muted">{selectedNode.id}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onDeleteNode(selectedNode.id)}
          title="Delete node"
          aria-label="Delete selected node"
        >
          <Trash2 className="h-4 w-4 text-status-errorText" />
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <FormField label="Node label" htmlFor="node-label">
          <Input
            id="node-label"
            value={selectedNode.data?.label || ''}
            onChange={(e) => updateData({ label: e.target.value })}
            placeholder="Step name"
          />
        </FormField>

        {/* Trigger Configuration */}
        {selectedNode.type === 'trigger' && (
          <div className="space-y-4 border-t border-border pt-4">
            <FormField label="Trigger mechanism" htmlFor="trigger-type">
              <Select
                id="trigger-type"
                value={selectedNode.data?.triggerType || 'manual'}
                onChange={(e) => {
                  const nextType = e.target.value;
                  updateData({
                    triggerType: nextType,
                    config:
                      nextType === 'schedule'
                        ? { cron: '*/15 * * * *', payloadText: '{}' }
                        : {},
                  });
                }}
              >
                <option value="manual">Manual trigger</option>
                <option value="webhook">Webhook trigger (HTTP POST)</option>
                <option value="schedule">Scheduled trigger (Cron)</option>
              </Select>
            </FormField>

            {selectedNode.data?.triggerType === 'manual' && (
              <p className="rounded-md border border-border bg-canvas p-2.5 text-xs text-ink-secondary">
                Run this workflow on demand using the <strong>Test Workflow</strong> toolbar button
                with any JSON payload.
              </p>
            )}

            {selectedNode.data?.triggerType === 'webhook' && (
              <div className="space-y-3 rounded-md border border-border bg-canvas p-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    Webhook Endpoint
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <code className="flex-1 truncate rounded border border-border bg-surface px-2 py-1 font-mono text-[11px] text-ink">
                      {webhookUrl}
                    </code>
                    {workflowId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => copyText(webhookUrl, 'Webhook URL')}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    Webhook Secret (<code className="lowercase">x-webhook-token</code>)
                  </p>
                  {revealedWebhookToken ? (
                    <div className="mt-1 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 truncate rounded border border-status-successBorder bg-status-successBg px-2 py-1 font-mono text-[11px] text-status-successText">
                          {revealedWebhookToken}
                        </code>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => copyText(revealedWebhookToken, 'Webhook token')}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        Save this token now—only its SHA-256 hash is stored in MongoDB.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-secondary">
                      {workflowMeta?.trigger?.webhookTokenLast4
                        ? `Active token ending in ••••${workflowMeta.trigger.webhookTokenLast4}`
                        : 'Save workflow to generate a one-time webhook secret.'}
                    </p>
                  )}

                  {workflowId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2 w-full"
                      onClick={onRotateWebhookToken}
                      disabled={rotatingToken}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {rotatingToken ? 'Rotating...' : 'Regenerate Token'}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {selectedNode.data?.triggerType === 'schedule' && (
              <div className="space-y-3">
                <FormField
                  label="Cron expression"
                  htmlFor="trigger-cron"
                  hint="5-field cron (e.g. */15 * * * *)"
                >
                  <Input
                    id="trigger-cron"
                    className="font-mono text-xs"
                    value={selectedNode.data?.config?.cron || ''}
                    onChange={(e) => updateConfig({ cron: e.target.value })}
                    placeholder="*/15 * * * *"
                  />
                </FormField>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Every 5m', expr: '*/5 * * * *' },
                    { label: 'Hourly', expr: '0 * * * *' },
                    { label: 'Daily 9am', expr: '0 9 * * *' },
                  ].map((preset) => (
                    <button
                      key={preset.expr}
                      type="button"
                      onClick={() => updateConfig({ cron: preset.expr })}
                      className="rounded border border-border bg-canvas px-2 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <FormField label="Default JSON payload" htmlFor="schedule-payload">
                  <Textarea
                    id="schedule-payload"
                    className="font-mono text-xs"
                    value={
                      selectedNode.data?.config?.payloadText ??
                      JSON.stringify(selectedNode.data?.config?.payload || {}, null, 2)
                    }
                    onChange={(e) => updateConfig({ payloadText: e.target.value })}
                    placeholder="{}"
                  />
                </FormField>
              </div>
            )}
          </div>
        )}

        {/* Condition Configuration */}
        {selectedNode.type === 'condition' && (
          <div className="space-y-3.5 border-t border-border pt-4">
            <label className="flex cursor-pointer items-center justify-between rounded-md border border-border bg-canvas px-3 py-2">
              <span className="text-xs font-medium text-ink">Enable condition check</span>
              <input
                type="checkbox"
                checked={selectedNode.data?.enabled !== false}
                onChange={(e) => updateData({ enabled: e.target.checked })}
                className="h-4 w-4 accent-accent"
              />
            </label>

            <FormField
              label="Trigger payload field"
              htmlFor="cond-field"
              hint="Supports dot notation, e.g. order.amount"
            >
              <Input
                id="cond-field"
                className="font-mono text-xs"
                value={selectedNode.data?.field || ''}
                onChange={(e) => updateData({ field: e.target.value })}
                placeholder="score"
              />
            </FormField>

            <FormField label="Operator" htmlFor="cond-operator">
              <Select
                id="cond-operator"
                value={selectedNode.data?.operator || 'equals'}
                onChange={(e) => updateData({ operator: e.target.value })}
              >
                <option value="equals">equals</option>
                <option value="notEquals">notEquals</option>
                <option value="greaterThan">greaterThan</option>
                <option value="lessThan">lessThan</option>
                <option value="contains">contains</option>
              </Select>
            </FormField>

            <FormField label="Comparison value" htmlFor="cond-value">
              <Input
                id="cond-value"
                value={String(selectedNode.data?.value ?? '')}
                onChange={(e) => updateData({ value: e.target.value })}
                placeholder="80"
              />
            </FormField>
          </div>
        )}

        {/* Action Configuration */}
        {selectedNode.type === 'action' && (
          <div className="space-y-3.5 border-t border-border pt-4">
            <FormField label="Action type" htmlFor="action-type">
              <Select
                id="action-type"
                value={selectedNode.data?.actionType || 'createRecord'}
                onChange={(e) => {
                  const nextAction = e.target.value;
                  const presets = {
                    createRecord: { entity: 'leads', dataText: '{\n  "email": "{{trigger.email}}"\n}' },
                    notification: { title: 'Workflow Alert', message: 'Event for {{trigger.email}}' },
                    sendEmail: { to: '{{trigger.email}}', subject: 'Alert', body: 'Hello from FlowForge' },
                  };
                  updateData({ actionType: nextAction, config: presets[nextAction] });
                }}
              >
                <option value="createRecord">Create database record</option>
                <option value="notification">Generate notification</option>
                <option value="sendEmail">Send email (SMTP)</option>
              </Select>
            </FormField>

            {selectedNode.data?.actionType === 'createRecord' && (
              <>
                <FormField label="Entity / Collection label" htmlFor="act-entity">
                  <Input
                    id="act-entity"
                    value={selectedNode.data?.config?.entity || ''}
                    onChange={(e) => updateConfig({ entity: e.target.value })}
                    placeholder="leads"
                  />
                </FormField>

                <FormField
                  label="Record JSON data"
                  htmlFor="act-data"
                  hint="Supports {{trigger.field}} variables"
                >
                  <Textarea
                    id="act-data"
                    rows={5}
                    className="font-mono text-xs"
                    value={selectedNode.data?.config?.dataText || ''}
                    onChange={(e) => updateConfig({ dataText: e.target.value })}
                    placeholder='{"email": "{{trigger.email}}"}'
                  />
                </FormField>
              </>
            )}

            {selectedNode.data?.actionType === 'notification' && (
              <>
                <FormField label="Notification title" htmlFor="act-title">
                  <Input
                    id="act-title"
                    value={selectedNode.data?.config?.title || ''}
                    onChange={(e) => updateConfig({ title: e.target.value })}
                    placeholder="Qualified Lead"
                  />
                </FormField>

                <FormField
                  label="Message"
                  htmlFor="act-message"
                  hint="Supports {{trigger.*}} and {{steps.<id>.*}}"
                >
                  <Textarea
                    id="act-message"
                    rows={4}
                    value={selectedNode.data?.config?.message || ''}
                    onChange={(e) => updateConfig({ message: e.target.value })}
                    placeholder="Lead {{trigger.email}} processed."
                  />
                </FormField>
              </>
            )}

            {selectedNode.data?.actionType === 'sendEmail' && (
              <>
                <FormField label="Recipient email" htmlFor="act-to">
                  <Input
                    id="act-to"
                    value={selectedNode.data?.config?.to || ''}
                    onChange={(e) => updateConfig({ to: e.target.value })}
                    placeholder="{{trigger.email}}"
                  />
                </FormField>

                <FormField label="Subject" htmlFor="act-subject">
                  <Input
                    id="act-subject"
                    value={selectedNode.data?.config?.subject || ''}
                    onChange={(e) => updateConfig({ subject: e.target.value })}
                    placeholder="Workflow notification"
                  />
                </FormField>

                <FormField label="Email body" htmlFor="act-body">
                  <Textarea
                    id="act-body"
                    rows={4}
                    value={selectedNode.data?.config?.body || ''}
                    onChange={(e) => updateConfig({ body: e.target.value })}
                    placeholder="Hello {{trigger.name}},"
                  />
                </FormField>

                <p className="rounded-md border border-status-warningBorder bg-status-warningBg px-2.5 py-2 text-[11px] text-status-warningText">
                  Requires SMTP_HOST, SMTP_USER, and SMTP_PASS configured on the backend server.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
