import { MicOff, Lock, Unlock, UserMinus, VideoOff, BadgeCheck } from 'lucide-react';
import { Participant, Room } from '../hooks/useSocket';

interface HostControlsProps {
  room: Room;
  participants: Participant[];
  onAction: (action: 'mute-all' | 'lock-mics' | 'remove-user' | 'force-mute-user' | 'force-video-off-user' | 'turn-off-all-cameras', targetId?: string) => void;
}

export function HostControls({ room, participants, onAction }: HostControlsProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
      <div className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
        <h3 className="font-semibold text-zinc-700">Host Controls</h3>
      </div>
      
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onAction('mute-all')}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg text-sm font-medium transition-colors"
          >
            <MicOff className="w-4 h-4" />
            Mute All
          </button>
          
          <button
            onClick={() => onAction('lock-mics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              room.micsLocked 
                ? 'bg-red-100 text-red-700 hover:bg-red-200' 
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            {room.micsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            {room.micsLocked ? 'Mics Locked' : 'Lock Mics'}
          </button>
          
          <button
            onClick={() => onAction('turn-off-all-cameras')}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg text-sm font-medium transition-colors"
          >
            <VideoOff className="w-4 h-4" />
            Cameras Off
          </button>
        </div>

        <div className="pt-4 border-t border-zinc-100">
          <h4 className="text-sm font-medium text-zinc-500 mb-3">Manage Participants</h4>
          <div className="space-y-2 max-h-[200px] overflow-y-auto">
            {participants.map(p => (
              <div key={p.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-zinc-50">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-sm font-medium text-zinc-600">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-zinc-700 flex items-center gap-1.5">
                    {p.name}
                    {p.isHost && (
                      <span className="flex items-center gap-1 text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded text-xs font-semibold" title="Verified Host">
                        <BadgeCheck className="w-3 h-3" />
                        Host
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {!p.isHost && (
                    <>
                      <button
                        onClick={() => onAction('force-mute-user', p.id)}
                        className="p-1.5 text-zinc-500 hover:bg-zinc-200 rounded-md transition-colors"
                        title="Mute User"
                      >
                        <MicOff className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onAction('force-video-off-user', p.id)}
                        className="p-1.5 text-zinc-500 hover:bg-zinc-200 rounded-md transition-colors"
                        title="Turn Off Camera"
                      >
                        <VideoOff className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onAction('remove-user', p.id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-md transition-colors"
                        title="Remove from meeting"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
