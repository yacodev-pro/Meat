import { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export interface Participant {
  id: string;
  socketId: string;
  name: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isHost: boolean;
  isSharingScreen?: boolean;
}

export interface Room {
  id: string;
  hostId: string;
  micsLocked: boolean;
  participants: Record<string, Participant>;
  waitingRoom: Record<string, Participant>;
}

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [me, setMe] = useState<Participant | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [waitingRoom, setWaitingRoom] = useState<Participant[]>([]);
  const [status, setStatus] = useState<'idle' | 'waiting' | 'connected' | 'denied' | 'removed'>('idle');

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on('participants-update', (updatedParticipants: Participant[]) => {
      setParticipants(updatedParticipants);
      const myData = updatedParticipants.find(p => p.id === newSocket.id);
      if (myData) setMe(myData);
    });

    newSocket.on('waiting-room-update', (updatedWaitingRoom: Participant[]) => {
      setWaitingRoom(updatedWaitingRoom);
    });

    newSocket.on('admitted', ({ room, participant }) => {
      setRoom(room);
      setMe(participant);
      setStatus('connected');
    });

    newSocket.on('denied', () => {
      setStatus('denied');
    });

    newSocket.on('removed', () => {
      setStatus('removed');
      setRoom(null);
      setParticipants([]);
    });

    newSocket.on('room-settings-update', (settings) => {
      setRoom(prev => prev ? { ...prev, ...settings } : null);
    });

    newSocket.on('force-mute', () => {
      setMe(prev => prev ? { ...prev, audioEnabled: false } : null);
    });

    newSocket.on('force-video-off', () => {
      setMe(prev => prev ? { ...prev, videoEnabled: false } : null);
    });

    newSocket.on('meeting-ended', () => {
      setStatus('idle');
      setRoom(null);
      setParticipants([]);
      alert('The host has ended the meeting.');
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const createRoom = (name: string) => {
    if (!socket) return;
    socket.emit('create-room', { name }, ({ roomId, participant, room }: any) => {
      setRoom(room);
      setMe(participant);
      setStatus('connected');
    });
  };

  const joinRoom = (roomId: string, name: string) => {
    if (!socket) return;
    socket.emit('join-room', { roomId, name }, (response: any) => {
      if (response.error) {
        alert(response.error);
        return;
      }
      setStatus('waiting');
    });
  };

  const admitUser = (userId: string) => {
    if (!socket || !room) return;
    socket.emit('admit-user', { roomId: room.id, userId });
  };

  const denyUser = (userId: string) => {
    if (!socket || !room) return;
    socket.emit('deny-user', { roomId: room.id, userId });
  };

  const toggleMedia = (type: 'audio' | 'video' | 'screen', enabled: boolean) => {
    if (!socket || !room) return;
    socket.emit('toggle-media', { roomId: room.id, type, enabled });
    if (type !== 'screen') {
      setMe(prev => prev ? { ...prev, [`${type}Enabled`]: enabled } : null);
    } else {
      setMe(prev => prev ? { ...prev, isSharingScreen: enabled } : null);
    }
  };

  const hostAction = (action: 'mute-all' | 'lock-mics' | 'remove-user' | 'force-mute-user' | 'force-video-off-user' | 'turn-off-all-cameras', targetId?: string) => {
    if (!socket || !room) return;
    socket.emit('host-action', { roomId: room.id, action, targetId });
  };

  const endMeeting = () => {
    if (!socket || !room) return;
    socket.emit('end-meeting', { roomId: room.id });
  };

  return {
    socket,
    room,
    me,
    participants,
    waitingRoom,
    status,
    createRoom,
    joinRoom,
    admitUser,
    denyUser,
    toggleMedia,
    hostAction,
    endMeeting
  };
}
