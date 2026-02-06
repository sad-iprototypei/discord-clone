import { useState, useRef, useCallback } from 'react';
import { Smile, PlusCircle, Gift, GiftIcon } from 'lucide-react';

interface MessageInputProps {
  onSend: (content: string) => void;
  onTyping: () => void;
}

export default function MessageInput({ onSend, onTyping }: MessageInputProps) {
  const [content, setContent] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  const handleTyping = useCallback(() => {
    onTyping();
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    typingTimeoutRef.current = setTimeout(() => {
      // Stop typing indicator after delay
    }, 3000);
  }, [onTyping]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (content.trim()) {
      onSend(content.trim());
      setContent('');
      
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    handleTyping();
    
    // Auto-resize
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
  };

  return (
    <form onSubmit={handleSubmit} className="px-4 pb-6">
      <div className="bg-discord-darker rounded-lg flex items-end p-3">
        <button
          type="button"
          className="p-2 text-discord-gray hover:text-white transition-colors"
        >
          <PlusCircle className="w-5 h-5" />
        </button>
        
        <textarea
          ref={textareaRef}
          value={content}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Message #general"
          className="flex-1 bg-transparent text-white placeholder-discord-gray resize-none max-h-[200px] min-h-[24px] px-3 py-1.5 focus:outline-none"
          rows={1}
        />
        
        <div className="flex items-center space-x-2">
          <button
            type="button"
            className="p-2 text-discord-gray hover:text-white transition-colors"
          >
            <GiftIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            className="p-2 text-discord-gray hover:text-white transition-colors"
          >
            <Gift className="w-5 h-5" />
          </button>
          <button
            type="button"
            className="p-2 text-discord-gray hover:text-white transition-colors"
          >
            <Smile className="w-5 h-5" />
          </button>
        </div>
      </div>
    </form>
  );
}