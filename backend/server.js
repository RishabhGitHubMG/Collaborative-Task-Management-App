const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const createRouter = require('./routes');
const setupSockets = require('./socket');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // Open CORS for development, allows simple local connections
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Port and DB settings
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/collaborative-tasks';

// Middleware
app.use(cors());
app.use(express.json());

// Share socket.io instance with express routes
app.set('io', io);

// Mount API routes
app.use('/api', createRouter());

// Initialize WebSocket connection events
setupSockets(io);

// Basic health check route
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// Connect to MongoDB & Start server
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('Successfully connected to MongoDB.');
    server.listen(PORT, () => {
      console.log(`Collaborative server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  });
