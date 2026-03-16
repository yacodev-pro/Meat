import express from 'express';
import { createServer as createHttpServer } from 'http';
import { Server } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import path from 'path';

interface Participant {
  id: string;
  socketId: string;
  name: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isHost: boolean;
  isSharingScreen?: boolean;
}

interface Room {
  id: string;
  hostId: string;
  micsLocked: boolean;
  participants: Record<string, Participant>;
  waitingRoom: Record<string, Participant>;
}

const rooms = new Map<string, Room>();

async function startServer() {
  const app = express();
  const server = createHttpServer(app);
  const io = new Server(server, {
    cors: { origin: '*' }
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('create-room', ({ name }, callback) => {
      const roomId = Math.random().toString(36).substring(2, 8);
      const participant: Participant = {
        id: socket.id,
        socketId: socket.id,
        name,
        audioEnabled: true,
        videoEnabled: true,
        isHost: true
      };

      rooms.set(roomId, {
        id: roomId,
        hostId: socket.id,
        micsLocked: false,
        participants: { [socket.id]: participant },
        waitingRoom: {}
      });

      socket.join(roomId);
      callback({ roomId, participant, room: rooms.get(roomId) });
    });

    socket.on('join-room', ({ roomId, name }, callback) => {
      const room = rooms.get(roomId);
      if (!room) {
        return callback({ error: 'Room not found' });
      }

      const participant: Participant = {
        id: socket.id,
        socketId: socket.id,
        name,
        audioEnabled: false, // Default muted when joining
        videoEnabled: false,
        isHost: false
      };

      room.waitingRoom[socket.id] = participant;
      
      // Notify host
      io.to(room.hostId).emit('waiting-room-update', Object.values(room.waitingRoom));
      
      callback({ status: 'waiting' });
    });

    socket.on('admit-user', ({ roomId, userId }) => {
      const room = rooms.get(roomId);
      if (!room || room.hostId !== socket.id) return;

      const user = room.waitingRoom[userId];
      if (user) {
        delete room.waitingRoom[userId];
        room.participants[userId] = user;

        // Make the socket join the actual room
        const userSocket = io.sockets.sockets.get(userId);
        if (userSocket) {
          userSocket.join(roomId);
          userSocket.emit('admitted', { room, participant: user });
        }

        // Notify others
        socket.to(roomId).emit('user-joined', user);
        
        // Update host's waiting room list
        io.to(room.hostId).emit('waiting-room-update', Object.values(room.waitingRoom));
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      }
    });

    socket.on('deny-user', ({ roomId, userId }) => {
      const room = rooms.get(roomId);
      if (!room || room.hostId !== socket.id) return;

      if (room.waitingRoom[userId]) {
        delete room.waitingRoom[userId];
        io.to(userId).emit('denied');
        io.to(room.hostId).emit('waiting-room-update', Object.values(room.waitingRoom));
      }
    });

    // WebRTC Signaling
    socket.on('webrtc-offer', ({ target, caller, sdp }) => {
      io.to(target).emit('webrtc-offer', { caller, sdp });
    });

    socket.on('webrtc-answer', ({ target, caller, sdp }) => {
      io.to(target).emit('webrtc-answer', { caller, sdp });
    });

    socket.on('webrtc-ice-candidate', ({ target, caller, candidate }) => {
      io.to(target).emit('webrtc-ice-candidate', { caller, candidate });
    });

    // Media state updates
    socket.on('toggle-media', ({ roomId, type, enabled }) => {
      const room = rooms.get(roomId);
      if (room && room.participants[socket.id]) {
        if (type === 'audio') room.participants[socket.id].audioEnabled = enabled;
        if (type === 'video') room.participants[socket.id].videoEnabled = enabled;
        if (type === 'screen') room.participants[socket.id].isSharingScreen = enabled;
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      }
    });

    socket.on('end-meeting', ({ roomId }) => {
      const room = rooms.get(roomId);
      if (room && room.hostId === socket.id) {
        io.to(roomId).emit('meeting-ended');
        rooms.delete(roomId);
      }
    });

    // Host Controls
    socket.on('host-action', ({ roomId, action, targetId }) => {
      const room = rooms.get(roomId);
      if (!room || room.hostId !== socket.id) return;

      if (action === 'mute-all') {
        Object.values(room.participants).forEach(p => {
          if (p.id !== room.hostId) p.audioEnabled = false;
        });
        io.to(roomId).emit('force-mute');
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      } else if (action === 'lock-mics') {
        room.micsLocked = !room.micsLocked;
        io.to(roomId).emit('room-settings-update', { micsLocked: room.micsLocked });
      } else if (action === 'remove-user' && targetId) {
        delete room.participants[targetId];
        io.to(targetId).emit('removed');
        const targetSocket = io.sockets.sockets.get(targetId);
        if (targetSocket) targetSocket.leave(roomId);
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      } else if (action === 'force-mute-user' && targetId) {
        const p = room.participants[targetId];
        if (p) p.audioEnabled = false;
        io.to(targetId).emit('force-mute');
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      } else if (action === 'force-video-off-user' && targetId) {
        const p = room.participants[targetId];
        if (p) p.videoEnabled = false;
        io.to(targetId).emit('force-video-off');
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      } else if (action === 'turn-off-all-cameras') {
        Object.values(room.participants).forEach(p => {
          if (p.id !== room.hostId) p.videoEnabled = false;
        });
        io.to(roomId).emit('force-video-off');
        io.to(roomId).emit('participants-update', Object.values(room.participants));
      }
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
      rooms.forEach((room, roomId) => {
        if (room.participants[socket.id]) {
          delete room.participants[socket.id];
          io.to(roomId).emit('user-left', socket.id);
          io.to(roomId).emit('participants-update', Object.values(room.participants));
          
          if (room.hostId === socket.id) {
            // Host left, end meeting
            io.to(roomId).emit('meeting-ended');
            rooms.delete(roomId);
          }
        } else if (room.waitingRoom[socket.id]) {
          delete room.waitingRoom[socket.id];
          io.to(room.hostId).emit('waiting-room-update', Object.values(room.waitingRoom));
        }
      });
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
