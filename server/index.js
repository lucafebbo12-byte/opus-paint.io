import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { GameRoom } from './GameRoom.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

let room = new GameRoom(io);

io.on('connection', (socket) => {
  let joined = false;

  // Explicit join with name + weapon
  socket.on('join', (data) => {
    if (joined) return; // prevent double-join
    joined = true;
    room.addPlayer(socket, data?.name, data?.weapon);
  });

  // Fallback: auto-join after 800ms if client never sends join
  const autoJoinTimer = setTimeout(() => {
    if (!joined) {
      joined = true;
      room.addPlayer(socket);
    }
  }, 800);

  socket.on('input', (data) => room.handleInput(socket.id, data));
  socket.on('shoot', (data) => room.handleShoot(socket.id, data));
  socket.on('disconnect', () => {
    clearTimeout(autoJoinTimer);
    room.removePlayer(socket.id);
  });

  socket.on('request_reset', () => {
    if (room.gameOver) {
      room = new GameRoom(io);
    }
  });
});

const PORT = 3001;
httpServer.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
