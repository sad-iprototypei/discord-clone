import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { guildsApi } from '../lib/api';
import { useSocketStore } from '../stores/socketStore';

export default function Guild() {
  const { guildId } = useParams();
  const navigate = useNavigate();
  const { joinGuild } = useSocketStore();

  useEffect(() => {
    if (guildId) {
      joinGuild(guildId);
      
      // Load first channel and redirect
      guildsApi.getGuildChannels(guildId).then(response => {
        const textChannels = response.data.filter((c: any) => c.type === 0);
        if (textChannels.length > 0) {
          navigate(`/channels/${guildId}/${textChannels[0].id}`, { replace: true });
        }
      });
    }
  }, [guildId]);

  return (
    <div className="flex-1 flex items-center justify-center bg-discord-dark">
      <div className="text-center text-discord-gray">
        <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-discord-darker flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-12 h-12" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/>
          </svg>
        </div>
        <p className="text-lg">Select a channel to start chatting</p>
      </div>
    </div>
  );
}