import { useState } from 'react';
import { UserPlus, UserCheck, Clock } from 'lucide-react';
import { friendsApi } from '../lib/api';

export default function Friends() {
  const [activeTab, setActiveTab] = useState<'online' | 'all' | 'pending'>('online');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [friendUsername, setFriendUsername] = useState('');

  const handleAddFriend = async () => {
    try {
      // Search for user and send request
      // Implementation would search and then send request
      setFriendUsername('');
      setShowAddFriend(false);
    } catch (error) {
      console.error('Failed to add friend:', error);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-discord-dark">
      {/* Header */}
      <div className="h-12 flex items-center px-4 border-b border-black/20 shadow-sm">
        <div className="flex items-center space-x-6">
          <div className="flex items-center text-white font-bold">
            <UserCheck className="w-5 h-5 mr-2 text-discord-gray" />
            Friends
          </div>
          
          <div className="h-6 w-px bg-discord-gray/30" />
          
          <div className="flex space-x-4">
            <button
              onClick={() => setActiveTab('online')}
              className={`px-2 py-1 rounded text-sm font-medium transition-colors ${
                activeTab === 'online' 
                  ? 'bg-discord-gray/20 text-white' 
                  : 'text-discord-gray hover:text-white'
              }`}
            >
              Online
            </button>
            <button
              onClick={() => setActiveTab('all')}
              className={`px-2 py-1 rounded text-sm font-medium transition-colors ${
                activeTab === 'all' 
                  ? 'bg-discord-gray/20 text-white' 
                  : 'text-discord-gray hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveTab('pending')}
              className={`px-2 py-1 rounded text-sm font-medium transition-colors ${
                activeTab === 'pending' 
                  ? 'bg-discord-gray/20 text-white' 
                  : 'text-discord-gray hover:text-white'
              }`}
            >
              Pending
            </button>
          </div>

          <button
            onClick={() => setShowAddFriend(true)}
            className="bg-discord-success hover:bg-discord-success/90 text-white px-3 py-1.5 rounded text-sm font-medium transition-colors"
          >
            Add Friend
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-8">
        {showAddFriend ? (
          <div className="max-w-md">
            <h2 className="text-xl font-bold text-white mb-4">ADD FRIEND</h2>
            <p className="text-discord-gray mb-4">
              You can add friends with their Discord username.
            </p>
            <div className="flex space-x-2">
              <input
                type="text"
                value={friendUsername}
                onChange={(e) => setFriendUsername(e.target.value)}
                placeholder="Enter a username"
                className="flex-1 bg-discord-darkest border border-discord-darker rounded px-4 py-2 text-white focus:outline-none focus:border-discord-primary"
              />
              <button
                onClick={handleAddFriend}
                disabled={!friendUsername}
                className="bg-discord-primary hover:bg-discord-primary/90 text-white px-4 py-2 rounded font-medium transition-colors disabled:opacity-50"
              >
                Send Friend Request
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center text-discord-gray mt-20">
            <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-discord-darker flex items-center justify-center">
              {activeTab === 'pending' ? (
                <Clock className="w-12 h-12" />
              ) : (
                <UserPlus className="w-12 h-12" />
              )}
            </div>
            <p className="text-lg">
              {activeTab === 'pending' 
                ? 'No pending friend requests' 
                : 'No friends online'
              }
            </p>
            <p className="text-sm mt-2">
              {activeTab === 'pending'
                ? 'Woohoo! You\'re all caught up.'
                : 'You can add friends to see them here.'
              }
            </p>
          </div>
        )}
      </div>
    </div>
  );
}