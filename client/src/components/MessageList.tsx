import { formatDistanceToNow } from 'date-fns';

interface Message {
  id: string;
  content: string;
  author_id: string;
  author_username: string;
  author_display_name?: string;
  author_avatar: string | null;
  timestamp: string;
  edited_timestamp: string | null;
}

interface MessageListProps {
  messages: Message[];
}

export default function MessageList({ messages }: MessageListProps) {
  const renderMessage = (message: Message, index: number) => {
    const prevMessage = messages[index - 1];
    const isCompact = prevMessage && 
      prevMessage.author_id === message.author_id &&
      new Date(message.timestamp).getTime() - new Date(prevMessage.timestamp).getTime() < 600000; // 10 minutes

    const displayName = message.author_display_name || message.author_username;
    const timeAgo = formatDistanceToNow(new Date(message.timestamp), { addSuffix: true });

    if (isCompact) {
      return (
        <div key={message.id} className="group flex hover:bg-discord-dark/30 py-0.5 px-4">
          <div className="w-10 mr-4 flex-shrink-0 text-right">
            <span className="text-xs text-discord-gray opacity-0 group-hover:opacity-100">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div className="flex-1 text-discord-light">
            {message.content}
          </div>
        </div>
      );
    }

    return (
      <div key={message.id} className="group flex py-2 px-4 hover:bg-discord-dark/30">
        <div className="w-10 h-10 mr-4 flex-shrink-0">
          {message.author_avatar ? (
            <img 
              src={message.author_avatar} 
              alt={displayName}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-discord-primary flex items-center justify-center">
              <span className="text-white font-medium">
                {displayName[0].toUpperCase()}
              </span>
            </div>
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline">
            <span className="font-medium text-white mr-2 hover:underline cursor-pointer">
              {displayName}
            </span>
            <span className="text-xs text-discord-gray">
              {timeAgo}
            </span>
          </div>
          <div className="text-discord-light break-words">
            {message.content}
          </div>
        </div>
      </div>
    );
  };

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-discord-gray">
        <div className="text-center">
          <p className="text-lg font-medium">No messages yet</p>
          <p className="text-sm">Be the first to send a message!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {messages.map((message, index) => renderMessage(message, index))}
    </div>
  );
}