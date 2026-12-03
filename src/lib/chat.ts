// 献立ボットのサーバー(Render)に質問を送って、返事をもらう
const API_URL =
  import.meta.env.VITE_API_URL || 'https://kodate-line-bot.onrender.com/api/chat';

// サーバーが寝ていると最初の返事に1分ほどかかるので、90秒まで待つ
const TIMEOUT_MS = 90_000;

// ページを開くたびに新しい会話IDを作る(再読み込みすると、会話は最初から)
const sessionId = crypto.randomUUID();

export async function sendMessage(message: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, session_id: sessionId }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    if (typeof data.answer !== 'string' || !data.answer) {
      throw new Error('empty answer');
    }
    return cleanMarkdown(data.answer);
  } finally {
    clearTimeout(timer);
  }
}
// ボットの返事にある Markdown 記号を、読みやすい形に直す
function cleanMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, '■ ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '・');
}