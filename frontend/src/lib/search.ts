export interface Video {
  id: string;
  title: string;
  channel: string;
  published: string;
  thumbnail: string;
}

export interface Results {
  items: Video[];
  previous: string | null;
  next: string | null;
}

export function discoveryUrl(query: string, page?: string | null): string {
  const params = new URLSearchParams({ q: query.trim() });
  if (page) params.set('page', page);
  return '/?' + params;
}

// Only the last page, in tab memory, for returning from the player.
let recent: { url: string; results: Results; expires: number } | undefined;

export function lastPage() {
  return recent && recent.expires > Date.now() ? recent : undefined;
}

export async function getResults(url: string, signal: AbortSignal, refresh = false): Promise<Results> {
  const cached = lastPage();
  if (!refresh && cached?.url === url) return cached.results;
  const response = await fetch('/api/search' + url.slice(1), { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(body?.items)) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Search is unavailable. Try again shortly.');
  }
  signal.throwIfAborted();
  recent = { url, results: body, expires: Date.now() + 300_000 };
  return body;
}
