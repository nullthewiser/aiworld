// The model on this computer. Ollama by default; any OpenAI-compatible local server works.
export const OLLAMA = 'http://127.0.0.1:11434/v1';
const PREFERRED = 'llama3.2';

export interface LocalAi { url: string; model: string }
/** What the Settings screen shows. */
export interface AiStatus { model: string; models: string[]; running: boolean }

/** The installed models, or nothing when no AI server answers. */
export async function installed(url: string, send: typeof fetch = fetch): Promise<string[] | undefined> {
  try {
    const res = await send(`${url}/models`, { signal: AbortSignal.timeout(2000) });
    return ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? [];
  } catch {
    // Not running yet: talking will work once it is.
    return undefined;
  }
}

/** The chosen model; otherwise llama3.2 if installed, otherwise the first installed one. */
export async function localAi(env: Partial<Record<string, string>>, chosen?: string, send: typeof fetch = fetch): Promise<LocalAi> {
  const url = env.AIWORLD_AI_URL ?? OLLAMA;
  const asked = chosen ?? env.AIWORLD_AI_MODEL;
  if (asked) return { url, model: asked };
  const names = await installed(url, send) ?? [];
  return { url, model: names.find((n) => n.startsWith(PREFERRED)) ?? names[0] ?? PREFERRED };
}
