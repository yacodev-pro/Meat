import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Video, VideoOff, Monitor, BadgeCheck } from 'lucide-react';
import { Participant } from '../hooks/useSocket';
import { cn } from '../lib/utils';

interface VideoPlayerProps {
  key?: React.Key;
  stream: MediaStream | null;
  participant: Participant;
  isLocal?: boolean;
}

export function VideoPlayer({ stream, participant, isLocal = false }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className={cn(
      "relative bg-zinc-900 rounded-xl overflow-hidden shadow-lg group",
      participant.isSharingScreen ? "col-span-1 md:col-span-2 lg:col-span-3 aspect-video" : "aspect-video"
    )}>
      {stream && (participant.videoEnabled || participant.isSharingScreen) ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={cn(
            "w-full h-full object-cover",
            participant.isSharingScreen && "object-contain bg-black"
          )}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-zinc-800">
          <div className="w-20 h-20 rounded-full bg-zinc-700 flex items-center justify-center text-3xl font-semibold text-white">
            {participant.name.charAt(0).toUpperCase()}
          </div>
        </div>
      )}

      {participant.isSharingScreen && (
        <div className="absolute top-3 right-3 bg-indigo-600 text-white px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 shadow-sm">
          <Monitor className="w-3 h-3" />
          Screen
        </div>
      )}

      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
        <div className="bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg flex items-center gap-2">
          <span className="text-white text-sm font-medium truncate max-w-[120px]">
            {participant.name} {isLocal && '(You)'}
          </span>
          {participant.isHost && (
            <div className="flex items-center gap-1 text-blue-400 bg-blue-500/20 px-1.5 py-0.5 rounded text-xs font-semibold" title="Verified Host">
              <BadgeCheck className="w-3 h-3" />
              Host
            </div>
          )}
          {!participant.audioEnabled ? (
            <MicOff className="w-4 h-4 text-red-500" />
          ) : (
            <Mic className="w-4 h-4 text-green-500" />
          )}
        </div>
      </div>
    </div>
  );
}
