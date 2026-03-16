import { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';

export function useWebRTC(socket: Socket | null, roomId: string, localStream: MediaStream | null) {
  const [peers, setPeers] = useState<Record<string, RTCPeerConnection>>({});
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const peersRef = useRef<Record<string, RTCPeerConnection>>({});

  const createPeer = useCallback((targetId: string, callerId: string, stream: MediaStream | null) => {
    const peer = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' }
      ]
    });

    if (stream) {
      stream.getTracks().forEach(track => peer.addTrack(track, stream));
    }

    peer.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('webrtc-ice-candidate', {
          target: targetId,
          caller: callerId,
          candidate: event.candidate
        });
      }
    };

    peer.ontrack = (event) => {
      setRemoteStreams(prev => ({
        ...prev,
        [targetId]: event.streams[0]
      }));
    };

    return peer;
  }, [socket]);

  useEffect(() => {
    if (!socket) return;

    const handleUserJoined = async (user: any) => {
      const peer = createPeer(user.id, socket.id!, localStream);
      peersRef.current[user.id] = peer;
      setPeers({ ...peersRef.current });

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);

      socket.emit('webrtc-offer', {
        target: user.id,
        caller: socket.id,
        sdp: offer
      });
    };

    const handleOffer = async ({ caller, sdp }: { caller: string, sdp: RTCSessionDescriptionInit }) => {
      const peer = createPeer(caller, socket.id!, localStream);
      peersRef.current[caller] = peer;
      setPeers({ ...peersRef.current });

      await peer.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      socket.emit('webrtc-answer', {
        target: caller,
        caller: socket.id,
        sdp: answer
      });
    };

    const handleAnswer = async ({ caller, sdp }: { caller: string, sdp: RTCSessionDescriptionInit }) => {
      const peer = peersRef.current[caller];
      if (peer) {
        await peer.setRemoteDescription(new RTCSessionDescription(sdp));
      }
    };

    const handleIceCandidate = async ({ caller, candidate }: { caller: string, candidate: RTCIceCandidateInit }) => {
      const peer = peersRef.current[caller];
      if (peer) {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      }
    };

    const handleUserLeft = (userId: string) => {
      if (peersRef.current[userId]) {
        peersRef.current[userId].close();
        delete peersRef.current[userId];
        setPeers({ ...peersRef.current });
      }
      setRemoteStreams(prev => {
        const newStreams = { ...prev };
        delete newStreams[userId];
        return newStreams;
      });
    };

    socket.on('user-joined', handleUserJoined);
    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice-candidate', handleIceCandidate);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('user-joined', handleUserJoined);
      socket.off('webrtc-offer', handleOffer);
      socket.off('webrtc-answer', handleAnswer);
      socket.off('webrtc-ice-candidate', handleIceCandidate);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, localStream, createPeer]);

  const replaceVideoTrack = useCallback((newVideoTrack: MediaStreamTrack) => {
    Object.values(peersRef.current).forEach((peer: RTCPeerConnection) => {
      const sender = peer.getSenders().find(s => s.track?.kind === 'video');
      if (sender) {
        sender.replaceTrack(newVideoTrack);
      }
    });
  }, []);

  return { remoteStreams, replaceVideoTrack };
}
