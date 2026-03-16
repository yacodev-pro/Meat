import { Check, X, Users } from 'lucide-react';
import { Participant } from '../hooks/useSocket';

interface WaitingRoomListProps {
  waitingRoom: Participant[];
  onAdmit: (id: string) => void;
  onDeny: (id: string) => void;
}

export function WaitingRoomList({ waitingRoom, onAdmit, onDeny }: WaitingRoomListProps) {
  if (waitingRoom.length === 0) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-zinc-200 overflow-hidden">
      <div className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex items-center gap-2">
        <Users className="w-5 h-5 text-zinc-500" />
        <h3 className="font-semibold text-zinc-700">Waiting Room ({waitingRoom.length})</h3>
      </div>
      <div className="divide-y divide-zinc-100 max-h-[300px] overflow-y-auto">
        {waitingRoom.map((user) => (
          <div key={user.id} className="p-4 flex items-center justify-between hover:bg-zinc-50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-medium">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="font-medium text-zinc-900">{user.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onDeny(user.id)}
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Deny"
              >
                <X className="w-5 h-5" />
              </button>
              <button
                onClick={() => onAdmit(user.id)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-1"
              >
                <Check className="w-4 h-4" />
                Admit
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
