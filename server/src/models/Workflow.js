const mongoose = require('mongoose');

const ACTION_TYPES = [
  'createRecord',
  'notification',
  'sendEmail',
  'http_request',
  'transform',
  'delay',
  'log_output',
];

const CONDITION_OPERATORS = ['equals', 'notEquals', 'greaterThan', 'lessThan', 'contains'];

const TRIGGER_TYPES = ['manual', 'webhook', 'schedule'];

const actionSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: ACTION_TYPES,
    },
    name: {
      type: String,
      trim: true,
      default: 'Action Step',
    },
    config: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: false }
);

const workflowSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Workflow name is required'],
      trim: true,
      minlength: [2, 'Workflow name must be at least 2 characters'],
      maxlength: [100, 'Workflow name must be at most 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
      default: '',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    trigger: {
      type: {
        type: String,
        enum: TRIGGER_TYPES,
        default: 'manual',
      },
      webhookTokenHash: {
        type: String,
        select: false,
        default: null,
      },
      webhookTokenLast4: {
        type: String,
        default: null,
      },
      config: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
    },
    condition: {
      enabled: {
        type: Boolean,
        default: false,
      },
      field: {
        type: String,
        trim: true,
        default: '',
      },
      operator: {
        type: String,
        enum: CONDITION_OPERATORS,
        default: 'equals',
      },
      value: {
        type: mongoose.Schema.Types.Mixed,
        default: '',
      },
    },
    actions: {
      type: [actionSchema],
      default: [],
    },
    // Visual canvas nodes & edges used by the React Flow builder
    nodes: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    edges: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    stats: {
      totalRuns: { type: Number, default: 0 },
      successRuns: { type: Number, default: 0 },
      failedRuns: { type: Number, default: 0 },
      lastRunAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        if (ret.trigger && 'webhookTokenHash' in ret.trigger) {
          delete ret.trigger.webhookTokenHash;
        }
        return ret;
      },
    },
  }
);

workflowSchema.index({ userId: 1, updatedAt: -1 });
workflowSchema.index({ isActive: 1, 'trigger.type': 1 });

module.exports = mongoose.model('Workflow', workflowSchema);
module.exports.ACTION_TYPES = ACTION_TYPES;
module.exports.CONDITION_OPERATORS = CONDITION_OPERATORS;
module.exports.TRIGGER_TYPES = TRIGGER_TYPES;
