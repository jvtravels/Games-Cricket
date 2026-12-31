import type { z } from 'zod';

import { getAccessToken } from '@/auth/session';

import { API_URL, apiConfigured } from './config';
import { ApiErrorBody } from './schemas';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryable: boolean) {
    super(message);
  }
}

function idempotencyKey(): string {
  // Random per user action; the server binds it to the request hash. Never derived from secrets.
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function api<S extends z.ZodType>(
  schema: S,
  path: string,
  opts: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH'; body?: unknown; key?: string; signal?: AbortSignal } = {},
): Promise<z.infer<S>> {
  if (!apiConfigured) throw new ApiError(0, 'NOT_CONFIGURED', 'The server is not configured.', false);
  const token = await getAccessToken();
  const method = opts.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['Idempotency-Key'] = opts.key ?? idempotencyKey();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch {
    throw new ApiError(0, 'OFFLINE', 'No connection. Showing your last saved data.', true);
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = ApiErrorBody.safeParse(json);
    if (e.success) throw new ApiError(res.status, e.data.code, e.data.message, e.data.retryable ?? false);
    throw new ApiError(res.status, 'HTTP_ERROR', 'Something went wrong.', res.status >= 500);
  }
  return schema.parse(json);
}
