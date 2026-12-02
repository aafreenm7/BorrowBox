import React, { useState, useRef, useEffect } from 'react';
import { ChatThread } from '../types';
import { ResilientImage } from './ResilientImage';

interface ChatDrawerProps {
  thread: ChatThread | null;
  onClose: () => void;
  onSendMessage: (peerId: string, text: string) => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  thread,
  onClose,
  onSendMessage,
}) => {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages.length]);

  if (!thread) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(thread.peerId, trimmed);
    setDraft('');
  };

  const quickReplies = [
    'Can we meet at Moffitt 3rd Fl?',
    'Is it still available today?',
    'Heading to Evans Hall now!',
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-end md:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-surface-container flex items-center justify-between gap-3 bg-surface-container-lowest">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center font-bold text-sm shrink-0">
              <ResilientImage
                src={thread.peerAvatar}
                alt={thread.peerName}
                className="w-full h-full object-cover"
                fallbackText={thread.peerInitials}
                fallbackClassName="bg-secondary-fixed text-on-secondary-fixed w-full h-full"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-[15px] font-bold text-on-surface truncate">
                  {thread.peerName}
                </h3>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-secondary">
                  <span className="material-symbols-outlined text-[13px] material-symbols-filled">
                    verified
                  </span>
                  Cal ID
                </span>
              </div>
              <p className="text-[12px] text-on-surface-variant truncate">
                {thread.itemContext
                  ? `${thread.itemContext} · ${thread.peerSubtitle}`
                  : thread.peerSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="w-9 h-9 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface min-h-[260px]">
          <div className="text-center text-[11px] text-on-surface-variant bg-surface-container-low rounded-lg px-3 py-1.5 mx-auto w-fit">
            Verified @berkeley.edu handover chat · Meet at campus safe zones
          </div>

          {thread.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'me' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs ${
                  msg.sender === 'me'
                    ? 'bg-secondary text-on-secondary rounded-br-sm'
                    : 'bg-surface-container-lowest text-on-surface rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[10px] text-on-surface-variant mt-1 px-1">
                {msg.time}
              </span>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Quick Replies */}
        <div className="px-4 py-2 bg-surface-container-lowest border-t border-surface-container flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {quickReplies.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => onSendMessage(thread.peerId, qr)}
              className="shrink-0 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-[12px] font-medium text-on-surface transition-colors cursor-pointer"
            >
              {qr}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="p-3 bg-surface-container-lowest border-t border-surface-container flex items-center gap-2 pb-safe"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${thread.peerName}...`}
            className="flex-1 h-11 px-4 rounded-xl bg-surface-container-low text-on-surface text-[14px] placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-secondary"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="h-11 px-4 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]">send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
