import { useEffect, useRef, useState } from 'react';
import { Send, UtensilsCrossed, Loader2 } from 'lucide-react';
import { sendMessage } from '@/lib/chat';

type Message = {
  id: string;
  role: 'user' | 'bot';
  text: string;
  pending?: boolean;
};

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'bot',
  text:
    'こんにちは！献立ボットです。\n今ある食材を教えてください。献立を3案提案します。\n例: 「鶏もも肉、玉ねぎ、しめじ」',
};

function newId() {
  return crypto.randomUUID();
}

function ChatBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="mr-2 mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-600 shadow-sm">
          <UtensilsCrossed className="h-4 w-4" />
        </div>
      )}
      <div
        className={[
          'max-w-[80%] sm:max-w-[70%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words shadow-sm',
          isUser
            ? 'rounded-br-sm bg-orange-500 text-white'
            : 'rounded-bl-sm bg-white text-stone-700 border border-orange-100',
        ].join(' ')}
      >
        {message.pending ? (
          <span className="flex items-center gap-2 text-stone-500">
            <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
            考え中…（最大1分ほどかかります）
          </span>
        ) : (
          message.text
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const userMessage: Message = { id: newId(), role: 'user', text };
    const pendingMessage: Message = { id: newId(), role: 'bot', text: '', pending: true };

    setMessages((prev) => [...prev, userMessage, pendingMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const reply = await sendMessage(text);
      setMessages((prev) =>
        prev.map((m) => (m.id === pendingMessage.id ? { ...m, text: reply, pending: false } : m))
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === pendingMessage.id
            ? { ...m, text: 'すみません、エラーが発生しました。もう一度お試しください。', pending: false }
            : m
        )
      );
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-dvh flex-col bg-orange-50">
      <header className="border-b border-orange-100 bg-white/90 px-4 py-4 shadow-sm sm:py-5">
        <div className="mx-auto max-w-2xl">
          <h1 className="flex items-center gap-2 text-xl font-bold text-stone-800 sm:text-2xl">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white shadow-sm">
              <UtensilsCrossed className="h-5 w-5" />
            </span>
            献立ボット
          </h1>
          <p className="mt-1.5 text-sm text-stone-500 sm:text-base">
            今ある食材を送ると、献立を3案提案します
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {messages.map((message) => (
            <ChatBubble key={message.id} message={message} />
          ))}
          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="border-t border-orange-100 bg-white/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm">
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="例: 鶏もも肉、玉ねぎ、しめじ"
            className="min-h-[44px] max-h-32 flex-1 resize-none rounded-2xl border border-orange-200 bg-white px-4 py-2.5 text-[15px] text-stone-700 placeholder-stone-400 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-200"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white shadow-sm transition hover:bg-orange-600 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-300"
            aria-label="送信"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </footer>
    </div>
  );
}
