// The model on this computer. Ollama by default; any OpenAI-compatible local server works.
export const OLLAMA = 'http://127.0.0.1:11434/v1';
const PREFERRED = 'llama3.2';

export interface LocalAi { url: string; model: string }

/** The chosen model; otherwise llama3.2 if installed, otherwise the first installed one. */
export async function localAi(env: Partial<Record<string, string>>, send: typeof fetch = fetch): Promise<LocalAi> {
  const url = env.AIWORLD_AI_URL ?? OLLAMA;
  return { url, model: env.AIWORLD_AI_MODEL ?? await installed(url, send) };
}

async function installed(url: string, send: typeof fetch): Promise<string> {
  try {
    const res = await send(`${url}/models`, { signal: AbortSignal.timeout(2000) });
    const names = ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? [];
    return names.find((n) => n.startsWith(PREFERRED)) ?? names[0] ?? PREFERRED;
  } catch {
    // Not running yet: talking will work once it is.
    return PREFERRED;
  }
}
