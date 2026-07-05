const onlineUsers = new Map(); // socket.id -> user { name, avatar, color }
const activeEdits = new Map();  // taskId -> Map(socket.id -> user)

function setupSockets(io) {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Send initial lists to newly connected client
    socket.emit('user:list', Array.from(onlineUsers.values()));

    // When a user declares their profile
    socket.on('user:join', (user) => {
      onlineUsers.set(socket.id, user);
      io.emit('user:list', Array.from(onlineUsers.values()));
      console.log(`User joined: ${user.name}`);
    });

    // Notify that a user started editing a task
    socket.on('task:editing:start', (taskId) => {
      const user = onlineUsers.get(socket.id);
      if (user && taskId) {
        if (!activeEdits.has(taskId)) {
          activeEdits.set(taskId, new Map());
        }
        activeEdits.get(taskId).set(socket.id, user);

        // Broadcast the updated list of editors for this task
        io.emit('task:editing:update', {
          taskId,
          editors: Array.from(activeEdits.get(taskId).values())
        });
      }
    });

    // Notify that a user stopped editing a task
    socket.on('task:editing:stop', (taskId) => {
      if (taskId && activeEdits.has(taskId)) {
        activeEdits.get(taskId).delete(socket.id);
        if (activeEdits.get(taskId).size === 0) {
          activeEdits.delete(taskId);
        }

        io.emit('task:editing:update', {
          taskId,
          editors: activeEdits.has(taskId) ? Array.from(activeEdits.get(taskId).values()) : []
        });
      }
    });

    // Handle user disconnection
    socket.on('disconnect', () => {
      const user = onlineUsers.get(socket.id);
      if (user) {
        console.log(`User disconnected: ${user.name}`);
        onlineUsers.delete(socket.id);
        io.emit('user:list', Array.from(onlineUsers.values()));

        // Clean up editing locks for this socket
        for (const [taskId, editorsMap] of activeEdits.entries()) {
          if (editorsMap.has(socket.id)) {
            editorsMap.delete(socket.id);
            if (editorsMap.size === 0) {
              activeEdits.delete(taskId);
            }

            io.emit('task:editing:update', {
              taskId,
              editors: activeEdits.has(taskId) ? Array.from(activeEdits.get(taskId).values()) : []
            });
          }
        }
      }
    });
  });
}

module.exports = setupSockets;
