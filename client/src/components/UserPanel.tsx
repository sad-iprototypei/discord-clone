import { useState } from 'react';
import { Mic, Headphones, Settings, LogOut } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useSocketStore } from '../stores/socketStore';

export default function UserPanel() {
  const { user, logout } = useAuthStore();
  const { updatePresence } = useSocketStore();
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  if (!user) return null;

  return (
    <div className="h-14 bg-discord-darker flex items-center px-2 border-t border-black/20">
      <div className="flex items-center flex-1">
        <div className="relative">
          <div className="w-8 h-8 rounded-full bg-discord-primary flex items-center justify-center">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.username} className="w-full h-full rounded-full" />
            ) : (
              <span className="text-white text-sm font-medium">
                {user.username[0].toUpperCase()}
              </span>
            )}
          </div>
          <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-discord-darker ${
            user.status === 'online' ? 'bg-discord-success' :
            user.status === 'idle' ? 'bg-yellow-500' :
            user.status === 'dnd' ? 'bg-discord-danger' :
            'bg-discord-gray'
          }`} />
        </div>
        
        <div className="ml-2 flex-1 min-w-0">
          <div className="text-sm font-medium text-white truncate">
            {user.display_name || user.username}
          </div>
          <div className="text-xs text-discord-gray truncate">
            {user.custom_status || user.status}
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-1">
        <button
          onClick={() => setIsMuted(!isMuted)}
          className={`p-2 rounded hover:bg-discord-dark/50 ${isMuted ? 'text-discord-danger' : 'text-discord-gray'}`}
        >
          <Mic className="w-5 h-5" />
        </button>
        
        <button
          onClick={() => setIsDeafened(!isDeafened)}
          className={`p-2 rounded hover:bg-discord-dark/50 ${isDeafened ? 'text-discord-danger' : 'text-discord-gray'}`}
        >
          <Headphones className="w-5 h-5" />
        </button>
        
        <button className="p-2 rounded hover:bg-discord-dark/50 text-discord-gray">
          <Settings className="w-5 h-5" />
        </button>
        
        <button
          onClick={handleLogout}
          className="p-2 rounded hover:bg-discord-dark/50 text-discord-gray hover:text-discord-danger"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}