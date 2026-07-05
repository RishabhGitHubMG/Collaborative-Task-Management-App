const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['todo', 'in_progress', 'review', 'done'], default: 'todo' },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  assignee: {
    name: { type: String, default: null },
    avatar: { type: String, default: null },
    color: { type: String, default: null }
  },
  tags: [{ type: String }],
  subtasks: [{
    title: { type: String, required: true },
    completed: { type: Boolean, default: false }
  }],
  dueDate: { type: Date, default: null },
  lastModifiedBy: {
    name: { type: String, default: null },
    avatar: { type: String, default: null },
    color: { type: String, default: null }
  }
}, {
  timestamps: true,
  // Enable Mongoose's built-in Optimistic Concurrency Control (OCC)
  optimisticConcurrency: true
});

const ActivityLogSchema = new mongoose.Schema({
  taskId: { type: mongoose.Schema.Types.ObjectId, required: true },
  taskTitle: { type: String, required: true },
  user: {
    name: { type: String, required: true },
    avatar: { type: String, default: null },
    color: { type: String, default: null }
  },
  action: { type: String, required: true }, // 'created', 'updated', 'deleted'
  details: { type: String, default: '' }
}, {
  timestamps: true
});

const Task = mongoose.model('Task', TaskSchema);
const ActivityLog = mongoose.model('ActivityLog', ActivityLogSchema);

module.exports = { Task, ActivityLog };
