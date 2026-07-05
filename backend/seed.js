const mongoose = require('mongoose');
const { Task, ActivityLog } = require('./models');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/collaborative-tasks';

const dummyUsers = [
  { name: 'Alice', avatar: '🦊', color: '#ec4899' },
  { name: 'Bob', avatar: '🐙', color: '#3b82f6' },
  { name: 'Charlie', avatar: '🧙', color: '#10b981' }
];

const seedTasks = [
  {
    title: 'Set up MongoDB Optimistic Concurrency Control',
    description: 'Configure Mongoose versioning and catch VersionError in the PUT route to prevent concurrent edits from overwriting each other.',
    status: 'done',
    priority: 'high',
    assignee: dummyUsers[0], // Alice
    tags: ['Database', 'Backend'],
    subtasks: [
      { title: 'Enable optimisticConcurrency in Schema config', completed: true },
      { title: 'Catch version error on save()', completed: true },
      { title: 'Return 409 status code with latest doc', completed: true }
    ],
    dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000 * 2), // 2 days ago
    lastModifiedBy: dummyUsers[0]
  },
  {
    title: 'Design Kanban Board Glassmorphic UI',
    description: 'Implement a sleek, modern visual design using custom CSS variables, background radial gradients, and backdrop-blur panels.',
    status: 'done',
    priority: 'medium',
    assignee: dummyUsers[1], // Bob
    tags: ['Frontend', 'UI/UX'],
    subtasks: [
      { title: 'Define global CSS variables for dark theme', completed: true },
      { title: 'Implement card hover transitions and shadows', completed: true },
      { title: 'Style priority badges', completed: true }
    ],
    dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000 * 1), // 1 day ago
    lastModifiedBy: dummyUsers[1]
  },
  {
    title: 'Implement Socket.io Event Connection',
    description: 'Integrate real-time socket events on the backend. Handle user list broadcasts, active editor tracking, and real-time task operations.',
    status: 'in_progress',
    priority: 'high',
    assignee: dummyUsers[0], // Alice
    tags: ['Backend', 'Security'],
    subtasks: [
      { title: 'Setup express server websocket listener', completed: true },
      { title: 'Implement user:join and disconnect handlers', completed: true },
      { title: 'Add task:editing:start and task:editing:stop hooks', completed: false }
    ],
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000 * 3), // 3 days from now
    lastModifiedBy: dummyUsers[0]
  },
  {
    title: 'Add Filter Panels for Tags and Priorities',
    description: 'Create a top search/filter header component in Angular. Integrate tags list and priority checkboxes with RxJS combineLatest for client filtering.',
    status: 'review',
    priority: 'low',
    assignee: dummyUsers[2], // Charlie
    tags: ['Frontend'],
    subtasks: [
      { title: 'Create filter layout structure', completed: true },
      { title: 'Bind search box to BehaviorSubject', completed: true },
      { title: 'Add tag filter arrays', completed: false }
    ],
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000 * 1), // Tomorrow
    lastModifiedBy: dummyUsers[2]
  },
  {
    title: 'Create Smart Merge Conflict UI Screen',
    description: 'Build a comparative side-by-side card overlay in the task editor modal displaying the server version vs. local changes when 409 status is captured.',
    status: 'review',
    priority: 'high',
    assignee: dummyUsers[1], // Bob
    tags: ['Frontend', 'UI/UX'],
    subtasks: [
      { title: 'Create conflict modal layout structure', completed: true },
      { title: 'Display side-by-side variables comparison list', completed: true },
      { title: 'Implement smart merge function combining descriptions', completed: true }
    ],
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000 * 2), // 2 days from now
    lastModifiedBy: dummyUsers[1]
  },
  {
    title: 'Write Unit Tests for Task Store Service',
    description: 'Ensure filtering, sorting, and socket synchronization handlers process state correctly under multiple edge cases.',
    status: 'todo',
    priority: 'low',
    assignee: null,
    tags: ['Testing'],
    subtasks: [
      { title: 'Mock socket service callbacks', completed: false },
      { title: 'Test tag union operations', completed: false }
    ],
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000 * 7), // 7 days from now
    lastModifiedBy: dummyUsers[2]
  },
  {
    title: 'Optimize Page Load and Bundle Sizes',
    description: 'Analyze main bundle sizes and optimize Angular component compilation imports. Minify static assets and clean unused layout styles.',
    status: 'todo',
    priority: 'medium',
    assignee: null,
    tags: ['Performance'],
    subtasks: [
      { title: 'Measure compilation chunk sizes', completed: false },
      { title: 'Review dependency layouts', completed: false }
    ],
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000 * 5), // 5 days from now
    lastModifiedBy: dummyUsers[1]
  }
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB for seeding...');

    // Clear existing
    await Task.deleteMany({});
    await ActivityLog.deleteMany({});
    console.log('Cleared existing Tasks and ActivityLogs.');

    // Seed tasks
    const insertedTasks = await Task.insertMany(seedTasks);
    console.log(`Successfully seeded ${insertedTasks.length} Tasks.`);

    // Seed activity logs corresponding to done/in_progress tasks
    const logs = [
      new ActivityLog({
        taskId: insertedTasks[0]._id,
        taskTitle: insertedTasks[0].title,
        user: dummyUsers[0],
        action: 'updated',
        details: 'completed task "Set up MongoDB Optimistic Concurrency Control"'
      }),
      new ActivityLog({
        taskId: insertedTasks[1]._id,
        taskTitle: insertedTasks[1].title,
        user: dummyUsers[1],
        action: 'updated',
        details: 'completed task "Design Kanban Board Glassmorphic UI"'
      }),
      new ActivityLog({
        taskId: insertedTasks[2]._id,
        taskTitle: insertedTasks[2].title,
        user: dummyUsers[0],
        action: 'updated',
        details: 'started working on "Implement Socket.io Event Connection"'
      })
    ];

    await ActivityLog.insertMany(logs);
    console.log('Successfully seeded activity logs.');

    console.log('Database Seeding Complete!');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

seed();
