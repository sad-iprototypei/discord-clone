import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Compass } from 'lucide-react';
import { guildsApi } from '../lib/api';
import { useAuthStore } from '../stores/authStore';

interface Guild {
  id: string;
  name: string;
  icon_url: string | null;
}

export default function GuildList() {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const { guildId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  useEffect(() => {
    loadGuilds();
  }, []);

  const loadGuilds = async () => {
    try {
      const response = await guildsApi.getGuilds();
      setGuilds(response.data);
    } catch (error) {
      console.error('Failed to load guilds:', error);
    }
  };

  const handleCreateGuild = async () => {
    const name = prompt('Enter server name:');
    if (name) {
      try {
        const response = await guildsApi.createGuild({ name });
        navigate(`/channels/${response.data.id}`);
        loadGuilds();
      } catch (error) {
        console.error('Failed to create guild:', error);
      }
    }
  };

  return (
    <div className="w-[72px] bg-discord-darkest flex flex-col items-center py-3 space-y-2 overflow-y-auto">
      {/* Home Button */}
      <button
        onClick={() => navigate('/channels/@me')}
        className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
          !guildId 
            ? 'bg-discord-primary rounded-2xl' 
            : 'bg-discord-dark hover:bg-discord-primary hover:rounded-2xl'
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="currentColor">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </button>

      <div className="w-8 h-[2px] bg-discord-dark rounded-full" />

      {/* Guild List */}
      {guilds.map((guild) => (
        <button
          key={guild.id}
          onClick={() => navigate(`/channels/${guild.id}`)}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group relative ${
            guildId === guild.id 
              ? 'rounded-2xl bg-discord-primary' 
              : 'bg-discord-dark hover:rounded-2xl hover:bg-discord-primary'
          }`}
        >
          {guild.icon_url ? (
            <img 
              src={guild.icon_url} 
              alt={guild.name}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <span className="text-white font-medium text-sm">
              {guild.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          
          {/* Tooltip */}
          <div className="absolute left-14 bg-black px-2 py-1 rounded text-sm whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
            {guild.name}
          </div>
        </button>
      ))}

      {/* Add Guild Button */}
      <button
        onClick={handleCreateGuild}
        className="w-12 h-12 rounded-full bg-discord-dark text-discord-success flex items-center justify-center hover:bg-discord-success hover:text-white hover:rounded-2xl transition-all"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Explore Button */}
      <button className="w-12 h-12 rounded-full bg-discord-dark text-discord-primary flex items-center justify-center hover:bg-discord-primary hover:text-white hover:rounded-2xl transition-all">
        <Compass className="w-6 h-6" />
      </button>
    </div>
  );
}