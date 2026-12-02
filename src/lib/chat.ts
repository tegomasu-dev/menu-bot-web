let sessionId = crypto.randomUUID();

export function getSessionId(): string {
  return sessionId;
}

// TODO: あとでDifyのAPI連携に差し替える
export async function sendMessage(message: string): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 2000));
  return `ここにDifyの返事が入ります\n(受け取った食材: ${message})`;
}
