import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Play, Webhook } from 'lucide-react';
import { createWorkflow } from '@/api/workflowApi';
import { workflowToGraph } from '@/lib/workflowGraphMapper';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/common/ToastProvider';

const BLUEPRINTS = [
  {
    id: 'webhook-lead-intake',
    name: 'Webhook Lead Qualification',
    description:
      'Receives incoming webhook lead payloads, checks if score > 80, saves a lead record to MongoDB, and generates a team alert.',
    triggerLabel: 'Webhook',
    icon: Webhook,
    definition: {
      name: 'Webhook Lead Qualification',
      description: 'Save qualified leads (score > 80) and notify team.',
      trigger: { type: 'webhook', config: {} },
      condition: { enabled: true, field: 'score', operator: 'greaterThan', value: 80 },
      actions: [
        {
          id: 'act_save_lead',
          type: 'createRecord',
          name: 'Create Lead Record',
          config: {
            entity: 'leads',
            data: { email: '{{trigger.email}}', score: '{{trigger.score}}' },
          },
        },
        {
          id: 'act_notify_sales',
          type: 'notification',
          name: 'Notify Team',
          config: {
            title: 'Qualified Lead Received',
            message: 'Lead {{trigger.email}} saved as record {{steps.act_save_lead.recordId}}',
          },
        },
      ],
      isActive: false,
    },
  },
  {
    id: 'scheduled-digest',
    name: 'Hourly Operations Digest',
    description:
      'Runs automatically every hour via node-cron and persists a status notification in MongoDB.',
    triggerLabel: 'Schedule',
    icon: Clock,
    definition: {
      name: 'Hourly Operations Digest',
      description: 'Hourly scheduled operational check-in.',
      trigger: {
        type: 'schedule',
        config: {
          cron: '0 * * * *',
          payload: { source: 'hourly_cron', status: 'healthy' },
        },
      },
      condition: { enabled: false, field: '', operator: 'equals', value: '' },
      actions: [
        {
          id: 'act_digest_alert',
          type: 'notification',
          name: 'Log Digest Notification',
          config: {
            title: 'Hourly Digest',
            message: 'Scheduled check completed (source: {{trigger.source}}).',
          },
        },
      ],
      isActive: false,
    },
  },
  {
    id: 'manual-order-audit',
    name: 'High-Value Order Audit',
    description:
      'Manually triggered workflow that validates order totals above 500 and stores an audit record in MongoDB.',
    triggerLabel: 'Manual',
    icon: Play,
    definition: {
      name: 'High-Value Order Audit',
      description: 'Creates an audit record when order amount > 500.',
      trigger: { type: 'manual', config: {} },
      condition: { enabled: true, field: 'amount', operator: 'greaterThan', value: 500 },
      actions: [
        {
          id: 'act_audit_record',
          type: 'createRecord',
          name: 'Create Order Audit',
          config: {
            entity: 'order_audits',
            data: {
              orderId: '{{trigger.orderId}}',
              amount: '{{trigger.amount}}',
            },
          },
        },
      ],
      isActive: false,
    },
  },
];

export function TemplatesPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [creatingId, setCreatingId] = useState('');

  const handleUseTemplate = async (blueprint) => {
    setCreatingId(blueprint.id);
    try {
      const graph = workflowToGraph(blueprint.definition);
      const result = await createWorkflow({
        ...blueprint.definition,
        nodes: graph.nodes,
        edges: graph.edges,
      });

      toast({
        title: 'Template added to your workflows',
        description: result.webhookToken
          ? 'Webhook token generated — copy or rotate it in the Trigger settings panel.'
          : 'Review the configuration and activate when ready.',
        variant: 'success',
      });

      navigate(`/workflows/${result.workflow.id}`);
    } catch (err) {
      toast({ title: 'Could not create workflow', description: err.message, variant: 'error' });
    } finally {
      setCreatingId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-border pb-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Templates</h2>
        <p className="text-[13px] text-ink-secondary">
          Create real, editable workflows from starter automation blueprints.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {BLUEPRINTS.map((bp) => {
          const Icon = bp.icon;
          const busy = creatingId === bp.id;

          return (
            <div
              key={bp.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-subtle"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-canvas text-ink-secondary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="rounded border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                    {bp.triggerLabel}
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-semibold text-ink">{bp.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{bp.description}</p>
              </div>

              <div className="mt-4 border-t border-border pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full justify-between"
                  disabled={Boolean(creatingId)}
                  onClick={() => handleUseTemplate(bp)}
                >
                  <span>{busy ? 'Creating workflow...' : 'Use template'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
