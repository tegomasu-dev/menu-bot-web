import { useEffect, useRef, useState } from 'react';
import { Send, UtensilsCrossed, Loader2 } from 'lucide-react';
import { sendMessage } from '@/lib/chat';

type Message = {
  id: string;
  role: 'user' | 'bot';
  text: string;
  pending?: boolean;
  request?: string; // この返事のもとになった入力（保存できる返事だけに入る）
};

type Favorite = {
  id: string; // もとの返事のID
  request: string;
  text: string;
  savedAt: string;
};

// お気に入りをブラウザ(localStorage)に保存するときの名前
const FAVORITES_KEY = 'menu-bot-favorites';

function loadFavorites(): Favorite[] {
  try {
    const data = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// 保存できたら true を返す
function storeFavorites(list: Favorite[]): boolean {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'bot',
  text:
    'こんにちは！献立ボットです。\n今ある食材を教えてください。献立を3案提案します。\n例: 「鶏もも肉、玉ねぎ、しめじ」',
};

// 条件の選択肢
const PEOPLE_OPTIONS = ['1人', '2人', '3人', '4人'];
const TIME_OPTIONS = ['15分以内', '30分以内', '60分以内'];

type Conditions = {
  people: string; // 人数（''は指定なし）
  time: string; // 調理時間（''は指定なし）
  avoid: string; // 苦手な食材・アレルギー
};

const EMPTY_CONDITIONS: Conditions = { people: '', time: '', avoid: '' };

// 入力した文の後ろに、選んだ条件を付け足す
function addConditions(text: string, c: Conditions): string {
  const lines: string[] = [];
  if (c.people) lines.push(`・人数: ${c.people}`);
  if (c.time) lines.push(`・調理時間: ${c.time}`);
  if (c.avoid.trim()) lines.push(`・使わない食材（苦手・アレルギー）: ${c.avoid.trim()}`);

  if (lines.length === 0) return text;
  return `${text}\n\n【条件】\n${lines.join('\n')}`;
}

// 選択肢のボタン（もう一度押すと解除）
function OptionButtons({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 text-sm text-stone-500">{label}</span>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onSelect(selected === option ? '' : option)}
          aria-pressed={selected === option}
          className={[
            'rounded-full border px-3 py-1 text-sm transition',
            selected === option
              ? 'border-orange-500 bg-orange-500 text-white'
              : 'border-orange-200 bg-white text-stone-600 hover:bg-orange-50',
          ].join(' ')}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function newId() {
  return crypto.randomUUID();
}

type ShoppingItem = {
  key: string;
  name: string;
  plan: string; // どの案で使うか
};

// 「、」で区切る（かっこの中の「、」では区切らない）
function splitItems(text: string): string[] {
  return text
    .split(/[、,，](?![^（(]*[）)])/)
    .map((item) => item.replace(/。$/, '').trim())
    .filter((item) => item && !/^(特に)?(なし|無し|ありません|不要)/.test(item));
}

// 返事の中の「買い足し:」から、食材を取り出す
function findShoppingItems(reply: string): ShoppingItem[] {
  const lines = reply.split('\n');
  const items: ShoppingItem[] = [];
  let plan = '';

  lines.forEach((line, i) => {
    if (line.includes('■')) plan = line.replace('■', '').trim();

    const match = line.match(/買い(足し|足す)[^:：]*[:：](.*)$/);
    if (!match) return;

    let names = splitItems(match[2]);
    // 次の行から箇条書きで並んでいる場合
    if (!match[2].trim()) {
      for (const next of lines.slice(i + 1)) {
        if (!next.trim().startsWith('・') || /[:：]/.test(next)) break;
        names = names.concat(splitItems(next.trim().slice(1)));
      }
    }
    names.forEach((name) => items.push({ key: `${items.length}`, name, plan }));
  });

  return items;
}

// 買い物リスト（チェックとコピーができる）
function ShoppingList({
  items,
  checked,
  onToggle,
}: {
  items: ShoppingItem[];
  checked: string[];
  onToggle: (key: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  if (items.length === 0) {
    return (
      <p className="text-sm text-stone-500">
        買い足す食材は見つかりませんでした。返事の内容も確認してください。
      </p>
    );
  }

  // チェックしていない（まだ買っていない）食材だけをコピーする
  const rest = items.filter((item) => !checked.includes(item.key));
  const names = Array.from(new Set(rest.map((item) => item.name)));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(names.map((name) => `・${name}`).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.alert('コピーできませんでした。');
    }
  };

  return (
    <div className="rounded-2xl border border-orange-200 bg-white p-4 shadow-sm">
      <p className="mb-2 text-sm font-bold text-stone-700">🛒 買い物リスト</p>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.key}>
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={checked.includes(item.key)}
                onChange={() => onToggle(item.key)}
                className="mt-1 h-4 w-4 accent-orange-500"
              />
              <span>
                <span
                  className={`text-[15px] ${
                    checked.includes(item.key) ? 'text-stone-400 line-through' : 'text-stone-700'
                  }`}
                >
                  {item.name}
                </span>
                {item.plan && <span className="block text-xs text-stone-400">{item.plan}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={copy}
        disabled={names.length === 0}
        className="mt-3 rounded-full bg-orange-500 px-4 py-1.5 text-sm font-bold text-white disabled:bg-stone-300"
      >
        {copied ? 'コピーしました！' : '残りをコピー'}
      </button>
    </div>
  );
}

// 保存した献立の一覧
function FavoriteList({
  favorites,
  onRemove,
}: {
  favorites: Favorite[];
  onRemove: (id: string) => void;
}) {
  if (favorites.length === 0) {
    return (
      <p className="text-center text-sm text-stone-500">
        まだ保存した献立はありません。返事の下の「☆ 保存」を押してください。
      </p>
    );
  }

  return (
    <>
      {favorites.map((favorite) => (
        <details key={favorite.id} className="rounded-2xl border border-orange-100 bg-white p-4 shadow-sm">
          <summary className="cursor-pointer text-[15px] font-bold text-stone-700">
            {favorite.request}
            <span className="ml-2 text-xs font-normal text-stone-400">{favorite.savedAt}</span>
          </summary>
          <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-stone-700">
            {favorite.text}
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('この献立を削除しますか？')) onRemove(favorite.id);
            }}
            className="mt-3 text-sm text-stone-500 underline"
          >
            削除する
          </button>
        </details>
      ))}
    </>
  );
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
  const [conditions, setConditions] = useState<Conditions>(EMPTY_CONDITIONS);
  const [showConditions, setShowConditions] = useState(false);
  const [favorites, setFavorites] = useState<Favorite[]>(loadFavorites);
  const [showFavorites, setShowFavorites] = useState(false);
  // 返事ごとの買い物リスト（キーがあれば表示中、中身はチェックした食材）
  const [shoppingLists, setShoppingLists] = useState<Record<string, string[]>>({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, showFavorites]);

  const updateFavorites = (list: Favorite[]) => {
    if (storeFavorites(list)) {
      setFavorites(list);
    } else {
      window.alert('このブラウザでは保存できませんでした。');
    }
  };

  const removeFavorite = (id: string) => {
    updateFavorites(favorites.filter((f) => f.id !== id));
  };

  // 保存ボタン（もう一度押すと取り消し）
  const toggleFavorite = (message: Message) => {
    if (favorites.some((f) => f.id === message.id)) {
      removeFavorite(message.id);
      return;
    }
    const favorite: Favorite = {
      id: message.id,
      request: message.request ?? '',
      text: message.text,
      savedAt: new Date().toLocaleDateString('ja-JP'),
    };
    updateFavorites([favorite, ...favorites]);
  };

  // 買い物リストを開く・閉じる
  const toggleShoppingList = (id: string) => {
    setShoppingLists((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = [];
      return next;
    });
  };

  const toggleChecked = (id: string, key: string) => {
    setShoppingLists((prev) => ({
      ...prev,
      [id]: prev[id].includes(key) ? prev[id].filter((k) => k !== key) : [...prev[id], key],
    }));
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const fullText = addConditions(text, conditions);
    const userMessage: Message = { id: newId(), role: 'user', text: fullText };
    const pendingMessage: Message = { id: newId(), role: 'bot', text: '', pending: true };

    setMessages((prev) => [...prev, userMessage, pendingMessage]);
    setInput('');
    setIsLoading(true);
    setShowFavorites(false);

    try {
      const reply = await sendMessage(fullText);
      setMessages((prev) =>
        prev.map((m) => (m.id === pendingMessage.id ? { ...m, text: reply, pending: false, request: text } : m))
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

  // 今選んでいる条件の数
  const conditionCount = [conditions.people, conditions.time, conditions.avoid.trim()].filter(
    Boolean
  ).length;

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
          <button
            type="button"
            onClick={() => setShowFavorites((prev) => !prev)}
            className="mt-2 rounded-full border border-orange-300 px-3 py-1 text-sm font-bold text-orange-600 hover:bg-orange-50"
          >
            {showFavorites ? '← チャットに戻る' : `★ お気に入り（${favorites.length}件）`}
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {showFavorites ? (
            <FavoriteList favorites={favorites} onRemove={removeFavorite} />
          ) : (
            messages.map((message) => (
              <div key={message.id} className="flex flex-col gap-1">
                <ChatBubble message={message} />
                {message.request && (
                  <div className="ml-11 flex flex-col items-start gap-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(message)}
                        className="rounded-full border border-orange-200 bg-white px-3 py-1 text-sm text-orange-600 hover:bg-orange-50"
                      >
                        {favorites.some((f) => f.id === message.id) ? '★ 保存済み' : '☆ 保存'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleShoppingList(message.id)}
                        className="rounded-full border border-orange-200 bg-white px-3 py-1 text-sm text-orange-600 hover:bg-orange-50"
                      >
                        {shoppingLists[message.id]
                          ? '買い物リストを閉じる'
                          : '🛒 買い足す食材をリストにする'}
                      </button>
                    </div>
                    {shoppingLists[message.id] && (
                      <ShoppingList
                        items={findShoppingItems(message.text)}
                        checked={shoppingLists[message.id]}
                        onToggle={(key) => toggleChecked(message.id, key)}
                      />
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="border-t border-orange-100 bg-white/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm">
        <div className="mx-auto mb-2 max-w-2xl">
          <button
            type="button"
            onClick={() => setShowConditions((prev) => !prev)}
            aria-expanded={showConditions}
            className="text-sm font-bold text-orange-600"
          >
            {showConditions ? '▼' : '▶'} 条件を選ぶ
            {conditionCount > 0 && `（${conditionCount}件選択中）`}
          </button>

          {showConditions && (
            <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-orange-100 bg-orange-50 p-3">
              <OptionButtons
                label="人数"
                options={PEOPLE_OPTIONS}
                selected={conditions.people}
                onSelect={(people) => setConditions((prev) => ({ ...prev, people }))}
              />
              <OptionButtons
                label="調理時間"
                options={TIME_OPTIONS}
                selected={conditions.time}
                onSelect={(time) => setConditions((prev) => ({ ...prev, time }))}
              />
              <label className="flex items-center gap-2">
                <span className="w-16 text-sm text-stone-500">苦手</span>
                <input
                  type="text"
                  value={conditions.avoid}
                  onChange={(e) => setConditions((prev) => ({ ...prev, avoid: e.target.value }))}
                  placeholder="例: えび、ピーマン"
                  className="min-w-0 flex-1 rounded-full border border-orange-200 bg-white px-3 py-1.5 text-base text-stone-700 placeholder-stone-400 outline-none focus:border-orange-400"
                />
              </label>
              <button
                type="button"
                onClick={() => setConditions(EMPTY_CONDITIONS)}
                className="self-end text-sm text-stone-500 underline"
              >
                条件をクリア
              </button>
              <p className="text-xs text-stone-500">
                アレルギーがある場合は、提案された材料と食品表示を必ず自分でも確認してください。
              </p>
            </div>
          )}
        </div>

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
