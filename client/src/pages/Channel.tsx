import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Hash } from 'lucide-react';
import { messagesApi } from '../lib/api';
import { useSocketStore } from '../stores/socketStore';
import MessageInput from '../components/MessageInput';
import MessageList from '../components/MessageList';

interface Message {
  id: string;
  content: string;
  author_id: string;
  author_username: string;
  author_avatar: string | null;
  timestamp: string;
  edited_timestamp: string | null;
}

export default function Channel() {
  const { channelId, guildId } = useParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [channelName, setChannelName] = useState('');
  const { socket, joinChannel, sendTyping, typingUsers } = useSocketStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (channelId) {
      loadMessages();
      joinChannel(channelId);
      
      // Listen for new messages
      socket?.on('MESSAGE_CREATE', (data) => {
        if (data.message.channel_id === channelId) {
          setMessages(prev => [...prev, data.message]);
        }
      });

      return () => {
        socket?.off('MESSAGE_CREATE');
      };
    }
  }, [channelId]);

  const loadMessages = async () => {
    try {
      const response = await messagesApi.getMessages(channelId!);
      setMessages(response.data);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const handleSendMessage = async (content: string) => {
    try {
      await messagesApi.sendMessage(channelId!, content);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const typingInChannel = Array.from(typingUsers.entries())
    .filter(([_, data]) => data.timestamp > Date.now() - 10000)
    .map(([_, data]) => data.username);

  return (
    <div className="flex-1 flex flex-col bg-discord-dark">
      {/* Header */}
      <div className="h-12 flex items-center px-4 border-b border-black/20 shadow-sm">
        <Hash className="w-5 h-5 text-discord-gray mr-2" />
        <span className="font-bold text-white">{channelName || 'general'}</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        <MessageList messages={messages} />
        
        {/* Typing indicator */}
        {typingInChannel.length > 0 && (
          <div className="text-xs text-discord-gray mt-2">
            {typingInChannel.length === 1 
              ? `${typingInChannel[0]} is typing...`
              : `${typingInChannel.slice(0, 3).join(', ')} are typing...`
            }
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <MessageInput 
        onSend={handleSendMessage}
        onTyping={() => sendTyping(channelId!)}
      />
    </div>
  );
}