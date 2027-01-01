// Asking a provider what it has. Ollama on this computer is the default.
const PREFERRED = 'llama3.2';

/** The models on offer, or nothing when no AI server answers. Not every provider can list them. */
export async function installed(url: string, key = '', send: typeof fetch = fetch): Promise<string[] | undefined> {
  try {
    const res = await send(`${url}/models`, { signal: AbortSignal.timeout(5000), headers: key ? { Authorization: `Bearer ${key}` } : {} });
    return ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? [];
  } catch {
    // Not running yet: talking will work once it is.
    return undefined;
  }
}

/** llama3.2 if installed, otherwise the first one. */
export const preferred = (names: string[]): string => names.find((n) => n.startsWith(PREFERRED)) ?? names[0] ?? PREFERRED;
