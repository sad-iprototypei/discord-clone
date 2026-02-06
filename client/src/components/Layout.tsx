import { Outlet } from 'react-router-dom';
import GuildList from './GuildList';
import ChannelList from './ChannelList';
import UserPanel from './UserPanel';

export default function Layout() {
  return (
    <div className="h-screen flex bg-discord-darkest">
      {/* Guild List (Servers) */}
      <GuildList />
      
      {/* Channel List */}
      <ChannelList />
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <Outlet />
      </div>
      
      {/* User Panel */}
      <UserPanel />
    </div>
  );
}