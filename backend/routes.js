const express = require('express');
const { Task, ActivityLog } = require('./models');

function createRouter() {
  const router = express.Router();

  // Helper to log activities
  async function logActivity(io, taskId, taskTitle, user, action, details) {
    try {
      const log = new ActivityLog({ taskId, taskTitle, user, action, details });
      await log.save();
      io.emit('activity:new', log);
    } catch (err) {
      console.error('Failed to save activity log:', err);
    }
  }

  // GET all tasks
  router.get('/tasks', async (req, res) => {
    try {
      const tasks = await Task.find({}).sort({ updatedAt: -1 });
      res.json(tasks);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET all activity logs (last 50)
  router.get('/activities', async (req, res) => {
    try {
      const logs = await ActivityLog.find({}).sort({ createdAt: -1 }).limit(50);
      res.json(logs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST create task
  router.post('/tasks', async (req, res) => {
    const io = req.app.get('io');
    const { title, description, status, priority, assignee, tags, subtasks, dueDate, lastModifiedBy } = req.body;

    try {
      const task = new Task({
        title,
        description,
        status,
        priority,
        assignee,
        tags,
        subtasks,
        dueDate,
        lastModifiedBy
      });

      await task.save();
      
      // Broadcast update
      io.emit('task:created', task);

      // Log activity
      await logActivity(
        io,
        task._id,
        task.title,
        lastModifiedBy,
        'created',
        `created task "${task.title}"`
      );

      res.status(201).json(task);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // PUT update task (Conflict detection occurs here)
  router.put('/tasks/:id', async (req, res) => {
    const io = req.app.get('io');
    const { id } = req.params;
    const {
      title,
      description,
      status,
      priority,
      assignee,
      tags,
      subtasks,
      dueDate,
      lastModifiedBy,
      __v,
      forceOverwrite // client can send forceOverwrite: true to bypass version check
    } = req.body;

    try {
      const task = await Task.findById(id);
      if (!task) {
        return res.status(404).json({ error: 'Task not found' });
      }

      // Check version conflict
      // If version is provided, and it doesn't match the database version, and we're not forcing overwrite
      if (__v !== undefined && task.__v !== __v && !forceOverwrite) {
        return res.status(409).json({
          error: 'Conflict detected. This task has been modified by another user.',
          currentTask: task
        });
      }

      // Detect what changed to generate log message
      let actionDetails = '';
      if (task.status !== status) {
        actionDetails = `moved task to column "${status.replace('_', ' ')}"`;
      } else if (task.title !== title) {
        actionDetails = `renamed task to "${title}"`;
      } else {
        actionDetails = `updated details of task "${title}"`;
      }

      // Apply updates
      task.title = title !== undefined ? title : task.title;
      task.description = description !== undefined ? description : task.description;
      task.status = status !== undefined ? status : task.status;
      task.priority = priority !== undefined ? priority : task.priority;
      task.assignee = assignee !== undefined ? assignee : task.assignee;
      task.tags = tags !== undefined ? tags : task.tags;
      task.subtasks = subtasks !== undefined ? subtasks : task.subtasks;
      task.dueDate = dueDate !== undefined ? dueDate : task.dueDate;
      task.lastModifiedBy = lastModifiedBy;

      // Save checking Mongoose versioning
      await task.save();

      // Broadcast update to all clients
      io.emit('task:updated', task);

      // Log activity
      await logActivity(
        io,
        task._id,
        task.title,
        lastModifiedBy,
        'updated',
        actionDetails
      );

      res.json(task);
    } catch (err) {
      if (err.name === 'VersionError') {
        // OCC Error caught from Mongoose save
        const currentTask = await Task.findById(id);
        return res.status(409).json({
          error: 'Conflict detected. This task has been modified by another user.',
          currentTask
        });
      }
      res.status(400).json({ error: err.message });
    }
  });

  // DELETE task
  router.delete('/tasks/:id', async (req, res) => {
    const io = req.app.get('io');
    const { id } = req.params;
    const user = req.query.user ? JSON.parse(req.query.user) : { name: 'Unknown User' };

    try {
      const task = await Task.findByIdAndDelete(id);
      if (!task) {
        return res.status(404).json({ error: 'Task not found' });
      }

      // Broadcast deletion
      io.emit('task:deleted', { id });

      // Log activity
      await logActivity(
        io,
        task._id,
        task.title,
        user,
        'deleted',
        `deleted task "${task.title}"`
      );

      res.json({ message: 'Task deleted successfully', id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = createRouter;
