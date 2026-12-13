const mongoose = require('mongoose');

const executionLogEntrySchema = new mongoose.Schema(
  {
    step: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'skipped'],
      required: true,
    },
    input: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    output: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const workflowRunSchema = new mongoose.Schema(
  {
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true,
      index: true,
    },
    workflowName: {
      type: String,
      default: '',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    triggerSource: {
      type: String,
      enum: ['manual', 'webhook', 'schedule', 'retry'],
      default: 'manual',
    },
    idempotencyKey: {
      type: String,
      default: undefined,
    },
    status: {
      type: String,
      enum: ['pending', 'running', 'success', 'failed'],
      default: 'pending',
      required: true,
    },
    triggerData: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    conditionResult: {
      type: Boolean,
      default: null,
    },
    executionLog: {
      type: [executionLogEntrySchema],
      default: [],
    },
    errorMessage: {
      type: String,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

workflowRunSchema.index({ userId: 1, createdAt: -1 });
workflowRunSchema.index({ workflowId: 1, createdAt: -1 });
workflowRunSchema.index({ userId: 1, status: 1, createdAt: -1 });
workflowRunSchema.index(
  { workflowId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('WorkflowRun', workflowRunSchema);
