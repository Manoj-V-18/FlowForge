const { z } = require('zod');

const executeWorkflowSchema = z.object({
  triggerData: z.any().optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

const listRunsQuerySchema = z.object({
  workflowId: z.string().trim().optional().default(''),
  status: z.enum(['all', 'pending', 'running', 'success', 'failed']).optional().default('all'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

module.exports = {
  executeWorkflowSchema,
  listRunsQuerySchema,
};
