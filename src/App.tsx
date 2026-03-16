import React, { useState, useEffect, useRef } from 'react';
import { Video, Mic, MicOff, VideoOff, Users, Settings, LogOut, Copy, Check, MonitorUp, MonitorOff, BadgeCheck, PhoneOff } from 'lucide-react';
import { useSocket } from './hooks/useSocket';
import { useWebRTC } from './hooks/useWebRTC';
import { VideoPlayer } from './components/VideoPlayer';
import { WaitingRoomList } from './components/WaitingRoomList';
import { HostControls } from './components/HostControls';
import { cn } from './lib/utils';

export default function App() {
  const [name, setName] = useState('');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [copied, setCopied] = useState(false);
  const [showControls, setShowControls] = useState(false);

  const {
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
  } = useSocket();

  const { remoteStreams, replaceVideoTrack } = useWebRTC(socket, room?.id || '', localStream);

  // Sync localStream tracks with me state (for force mute/video off)
  useEffect(() => {
    if (me && localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack && audioTrack.enabled !== me.audioEnabled) {
        audioTrack.enabled = me.audioEnabled;
      }
      
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack && videoTrack.enabled !== me.videoEnabled && !me.isSharingScreen) {
        videoTrack.enabled = me.videoEnabled;
      }
    }
  }, [me?.audioEnabled, me?.videoEnabled, localStream, me?.isSharingScreen]);

  useEffect(() => {
    if (status === 'connected' && !localStream) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        .then(stream => {
          setLocalStream(stream);
          toggleMedia('audio', true);
          toggleMedia('video', true);
        })
        .catch(err => {
          console.error("Error accessing media devices.", err);
          alert("Could not access camera or microphone.");
        });
    }
  }, [status, localStream, toggleMedia]);

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) createRoom(name);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() && roomIdInput.trim()) joinRoom(roomIdInput, name);
  };

  const handleToggleAudio = () => {
    if (!localStream || !me) return;
    
    if (room?.micsLocked && !me.isHost && !me.audioEnabled) {
      alert("The host has locked microphones.");
      return;
    }

    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      toggleMedia('audio', audioTrack.enabled);
    }
  };

  const handleToggleVideo = () => {
    if (!localStream || !me) return;
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      toggleMedia('video', videoTrack.enabled);
    }
  };

  const handleScreenShare = async () => {
    if (me?.isSharingScreen) {
      // Stop sharing
      screenStream?.getTracks().forEach(t => t.stop());
      setScreenStream(null);
      toggleMedia('screen', false);
      
      const videoTrack = localStream?.getVideoTracks()[0];
      if (videoTrack) {
        replaceVideoTrack(videoTrack);
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        setScreenStream(stream);
        toggleMedia('screen', true);
        
        const screenTrack = stream.getVideoTracks()[0];
        replaceVideoTrack(screenTrack);
        
        screenTrack.onended = () => {
          setScreenStream(null);
          toggleMedia('screen', false);
          const videoTrack = localStream?.getVideoTracks()[0];
          if (videoTrack) replaceVideoTrack(videoTrack);
        };
      } catch (err) {
        console.error("Error sharing screen", err);
      }
    }
  };

  const copyRoomId = () => {
    if (room) {
      navigator.clipboard.writeText(room.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (status === 'idle' || status === 'removed') {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden border border-zinc-100">
          <div className="p-8 text-center bg-indigo-600 text-white">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
              <Video className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Zoom Clone</h1>
            <p className="text-indigo-100 mt-2">Connect with anyone, anywhere.</p>
          </div>
          
          <div className="p-8 space-y-6">
            {status === 'removed' && (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl text-sm font-medium border border-red-100 text-center">
                You have been removed from the meeting.
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Your Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none"
                  placeholder="Enter your name"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4 pt-2">
                <button
                  onClick={handleCreateRoom}
                  disabled={!name.trim()}
                  className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium rounded-xl transition-colors shadow-sm"
                >
                  New Meeting
                </button>
                
                <div className="space-y-2">
                  <input
                    type="text"
                    value={roomIdInput}
                    onChange={(e) => setRoomIdInput(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-none text-center uppercase"
                    placeholder="Room ID"
                    maxLength={6}
                  />
                  <button
                    onClick={handleJoinRoom}
                    disabled={!name.trim() || !roomIdInput.trim()}
                    className="w-full py-3 px-4 bg-zinc-100 hover:bg-zinc-200 disabled:bg-zinc-50 disabled:text-zinc-400 text-zinc-800 font-medium rounded-xl transition-colors"
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'waiting') {
    return (
      <div className="min-h-screen bg-zinc-900 flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-zinc-800 rounded-2xl shadow-2xl overflow-hidden border border-zinc-700 text-center p-10">
          <div className="w-20 h-20 bg-zinc-700 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Users className="w-10 h-10 text-zinc-400" />
          </div>
          <h2 className="text-2xl font-semibold text-white mb-2">Please wait</h2>
          <p className="text-zinc-400">The meeting host will let you in soon.</p>
        </div>
      </div>
    );
  }

  if (status === 'denied') {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden border border-zinc-100 text-center p-10">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <VideoOff className="w-10 h-10 text-red-600" />
          </div>
          <h2 className="text-2xl font-semibold text-zinc-900 mb-2">Entry Denied</h2>
          <p className="text-zinc-500 mb-8">The host declined your request to join the meeting.</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col font-sans text-zinc-100">
      {/* Header */}
      <header className="h-16 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-zinc-800 px-3 py-1.5 rounded-lg">
            <span className="text-zinc-400 text-sm font-medium">Room ID:</span>
            <span className="text-white font-mono tracking-wider font-bold">{room?.id}</span>
            <button 
              onClick={copyRoomId}
              className="ml-2 p-1.5 hover:bg-zinc-700 rounded-md transition-colors text-zinc-400 hover:text-white"
              title="Copy Room ID"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          {room?.micsLocked && (
            <div className="flex items-center gap-2 bg-red-500/10 text-red-500 px-3 py-1.5 rounded-lg text-sm font-medium">
              <MicOff className="w-4 h-4" />
              Mics Locked
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setShowControls(!showControls)}
            className={cn(
              "p-2 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium",
              showControls ? "bg-indigo-600 text-white" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            )}
          >
            <Settings className="w-4 h-4" />
            {me?.isHost ? 'Host Controls' : 'Participants'}
            <span className="bg-black/20 px-2 py-0.5 rounded-full text-xs">{participants.length}</span>
          </button>
          {me?.isHost ? (
            <button 
              onClick={() => {
                endMeeting();
                window.location.reload();
              }}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <PhoneOff className="w-4 h-4" />
              End Meeting for All
            </button>
          ) : (
            <button 
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Leave
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden relative">
        {/* Video Grid */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 auto-rows-max">
            {me && (
              <VideoPlayer 
                stream={screenStream || localStream} 
                participant={me} 
                isLocal 
              />
            )}
            
            {participants.filter(p => p.id !== me?.id).map(p => (
              <VideoPlayer 
                key={p.id} 
                stream={remoteStreams[p.id] || null} 
                participant={p} 
              />
            ))}
          </div>
        </div>

        {/* Sidebar Controls */}
        {showControls && (
          <div className="w-80 bg-zinc-100 border-l border-zinc-200 flex flex-col shrink-0 overflow-y-auto">
            <div className="p-4 space-y-4">
              {me?.isHost && (
                <>
                  <WaitingRoomList 
                    waitingRoom={waitingRoom} 
                    onAdmit={admitUser} 
                    onDeny={denyUser} 
                  />
                  {room && (
                    <HostControls 
                      room={room} 
                      participants={participants} 
                      onAction={hostAction} 
                    />
                  )}
                </>
              )}
              
              {!me?.isHost && (
                <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
                  <div className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex items-center gap-2">
                    <Users className="w-5 h-5 text-zinc-500" />
                    <h3 className="font-semibold text-zinc-700">Participants ({participants.length})</h3>
                  </div>
                  <div className="p-2 max-h-[400px] overflow-y-auto space-y-1">
                    {participants.map(p => (
                      <div key={p.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-zinc-50">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-sm font-medium text-zinc-600">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-sm font-medium text-zinc-700 flex items-center gap-1.5">
                            {p.name} {p.id === me?.id && '(You)'}
                            {p.isHost && (
                              <span className="flex items-center gap-1 text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded text-xs font-semibold" title="Verified Host">
                                <BadgeCheck className="w-3 h-3" />
                                Host
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {!p.audioEnabled ? (
                            <MicOff className="w-4 h-4 text-red-500" />
                          ) : (
                            <Mic className="w-4 h-4 text-zinc-400" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer Controls */}
      <footer className="h-20 bg-zinc-900 border-t border-zinc-800 flex items-center justify-center gap-4 shrink-0">
        <button
          onClick={handleToggleAudio}
          className={cn(
            "flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all",
            me?.audioEnabled 
              ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-300" 
              : "bg-red-500/10 text-red-500 hover:bg-red-500/20"
          )}
        >
          {me?.audioEnabled ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
          <span className="text-[10px] font-medium mt-1">
            {me?.audioEnabled ? 'Mute' : 'Unmute'}
          </span>
        </button>

        <button
          onClick={handleToggleVideo}
          className={cn(
            "flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all",
            me?.videoEnabled 
              ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-300" 
              : "bg-red-500/10 text-red-500 hover:bg-red-500/20"
          )}
        >
          {me?.videoEnabled ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
          <span className="text-[10px] font-medium mt-1">
            {me?.videoEnabled ? 'Stop' : 'Start'}
          </span>
        </button>

        <button
          onClick={handleScreenShare}
          className={cn(
            "flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all",
            me?.isSharingScreen 
              ? "bg-indigo-500 text-white hover:bg-indigo-600" 
              : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
          )}
        >
          {me?.isSharingScreen ? <MonitorOff className="w-6 h-6" /> : <MonitorUp className="w-6 h-6" />}
          <span className="text-[10px] font-medium mt-1">
            {me?.isSharingScreen ? 'Stop Share' : 'Share'}
          </span>
        </button>
      </footer>
    </div>
  );
}
