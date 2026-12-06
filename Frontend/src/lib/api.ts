const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? '/api').replace(/\/+$/, '');

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'Request failed' }));
    const rawMsg = error?.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : typeof rawMsg === 'string'
      ? rawMsg
      : 'Request failed';
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export function getGoogleLoginUrl(): string {
  return `${API_BASE}/auth/google`;
}

export function getLogoutUrl(): string {
  return `${API_BASE}/auth/logout`;
}

export function resolveReceiptUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/')) {
    return `${API_BASE.replace(/\/api\/?$/, '')}${url}`;
  }
  return url;
}

export async function uploadReceiptFile(
  file: File,
): Promise<{ filename: string; url: string; mimetype: string; size: number }> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_BASE}/uploads/receipt`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'Upload failed' }));
    const rawMsg = error?.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join(', ')
      : typeof rawMsg === 'string'
      ? rawMsg
      : 'Failed to upload receipt';
    throw new Error(message);
  }

  return res.json();
}
