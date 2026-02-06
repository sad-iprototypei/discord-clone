import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Hash, Volume2, Plus, Settings } from 'lucide-react';
import { guildsApi } from '../lib/api';
import { useAuthStore } from '../stores/authStore';

interface Channel {
  id: string;
  name: string;
  type: number;
}

export default function ChannelList() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [guildName, setGuildName] = useState('');
  const { guildId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthStore();

  useEffect(() => {
    if (guildId && guildId !== '@me') {
      loadGuildData();
    } else {
      setChannels([]);
      setGuildName('Direct Messages');
    }
  }, [guildId]);

  const loadGuildData = async () => {
    try {
      const [guildRes, channelsRes] = await Promise.all([
        guildsApi.getGuild(guildId!),
        guildsApi.getGuildChannels(guildId!)
      ]);
      setGuildName(guildRes.data.name);
      setChannels(channelsRes.data);
    } catch (error) {
      console.error('Failed to load guild data:', error);
    }
  };

  const isActive = (channelId: string) => {
    return location.pathname.includes(channelId);
  };

  if (guildId === '@me' || !guildId) {
    return (
      <div className="w-60 bg-discord-darker flex flex-col">
        <div className="h-12 flex items-center px-4 border-b border-black/20 shadow-sm">
          <h2 className="font-bold text-white">Direct Messages</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2">
          <button
            onClick={() => navigate('/channels/@me')}
            className={`w-full flex items-center px-2 py-2 rounded text-sm transition-colors ${
              location.pathname === '/channels/@me' 
                ? 'bg-discord-dark/50 text-white' 
                : 'text-discord-gray hover:bg-discord-dark/30 hover:text-white'
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-discord-gray/20 flex items-center justify-center mr-3">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/>
              </svg>
            </div>
            Friends
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-60 bg-discord-darker flex flex-col">
      <div className="h-12 flex items-center px-4 border-b border-black/20 shadow-sm">
        <h2 className="font-bold text-white truncate">{guildName}</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2">
        {/* Text Channels */}
        <div className="mb-4">
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-xs font-semibold text-discord-gray uppercase tracking-wide">
              Text Channels
            </span>
            <Plus className="w-4 h-4 text-discord-gray hover:text-white cursor-pointer" />
          </div>
          
          {channels.filter(c => c.type === 0).map((channel) => (
            <button
              key={channel.id}
              onClick={() => navigate(`/channels/${guildId}/${channel.id}`)}
              className={`w-full flex items-center px-2 py-1 rounded text-sm transition-colors ${
                isActive(channel.id)
                  ? 'bg-discord-dark/50 text-white' 
                  : 'text-discord-gray hover:bg-discord-dark/30 hover:text-white'
              }`}
            >
              <Hash className="w-5 h-5 mr-1.5 text-discord-gray" />
              {channel.name}
            </button>
          ))}
        </div>

        {/* Voice Channels */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-xs font-semibold text-discord-gray uppercase tracking-wide">
              Voice Channels
            </span>
            <Plus className="w-4 h-4 text-discord-gray hover:text-white cursor-pointer" />
          </div>
          
          {channels.filter(c => c.type === 2).map((channel) => (
            <button
              key={channel.id}
              onClick={() => navigate(`/channels/${guildId}/${channel.id}`)}
              className={`w-full flex items-center px-2 py-1 rounded text-sm transition-colors ${
                isActive(channel.id)
                  ? 'bg-discord-dark/50 text-white' 
                  : 'text-discord-gray hover:bg-discord-dark/30 hover:text-white'
              }`}
            >
              <Volume2 className="w-5 h-5 mr-1.5 text-discord-gray" />
              {channel.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}