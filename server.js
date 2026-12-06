const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let waiting = null;            // one user waiting for a partner
const partners = new Map();    // socket.id -> partner socket
const lastMsg = new Map();     // socket.id -> timestamp (rate limit)

function pair(a, b) {
  partners.set(a.id, b);
  partners.set(b.id, a);
  a.emit('matched');
  b.emit('matched');
}

function leave(socket, notify = true) {
  if (waiting === socket) waiting = null;
  const partner = partners.get(socket.id);
  if (partner) {
    partners.delete(socket.id);
    partners.delete(partner.id);
    if (notify) partner.emit('partner-left');
  }
}

io.on('connection', (socket) => {
  io.emit('online', io.engine.clientsCount);

  socket.on('find', () => {
    leave(socket);
    if (waiting && waiting !== socket && waiting.connected) {
      const other = waiting;
      waiting = null;
      pair(socket, other);
    } else {
      waiting = socket;
      socket.emit('waiting');
    }
  });

  socket.on('message', (text) => {
    const partner = partners.get(socket.id);
    if (!partner || typeof text !== 'string') return;

    // basic spam protection: max 1 message per 400ms
    const now = Date.now();
    if (now - (lastMsg.get(socket.id) || 0) < 400) return;
    lastMsg.set(socket.id, now);

    const clean = text.trim().slice(0, 500);
    if (clean) partner.emit('message', clean);
  });

  socket.on('typing', (isTyping) => {
    const partner = partners.get(socket.id);
    if (partner) partner.emit('typing', !!isTyping);
  });

  socket.on('report', () => {
    const partner = partners.get(socket.id);
    if (partner) {
      // In a real site, save this to a database and review it.
      console.log(`REPORT: ${socket.id} reported ${partner.id} at ${new Date().toISOString()}`);
      socket.emit('reported');
    }
  });

  socket.on('leave', () => leave(socket));

  socket.on('disconnect', () => {
    leave(socket);
    lastMsg.delete(socket.id);
    io.emit('online', io.engine.clientsCount);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Running on http://localhost:${PORT}`));
