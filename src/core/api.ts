import { language, t } from './locale.ts';
import { normalizeProgress } from './fields.ts';
import type {
  Action,
  AgentReply,
  Booking,
  CandidatePatch,
  ExportData,
  MyRecord,
  StationList,
  Transcript,
} from './types.ts';

export type FailureKind = 'network' | 'http';

export class ApiFailure extends Error {
  kind: FailureKind;
  status: number;
  code: string;

  constructor(kind: FailureKind, status: number, code: string, message: string) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.code = code;
  }

  /** The session no longer exists on the server: expired, or consent was withdrawn elsewhere. */
  get sessionGone() {
    return this.status === 401 || this.code === 'session_not_found';
  }
}

interface Request {
  method?: string;
  body?: unknown;
  audio?: Blob;
  /** Sent as Idempotency-Key. Repeating a request with the same key must not repeat its effect. */
  key?: string;
  timeout?: number;
  retries?: number;
}

export interface ApiOptions {
  base?: string;
  fetch?: typeof fetch;
  token: () => string | null;
  /** Called when a request starts. What it returns is told whether the request got through. */
  onRequest?: () => (reached: boolean) => void;
  sleep?: (ms: number) => Promise<void>;
}

const NETWORK_MESSAGE = t('网络没连上，请再试一次', 'Check your connection and try again.');

export function createApi(options: ApiOptions) {
  const base = options.base ?? '/api/v1';
  const send = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function attempt<T>(path: string, r: Request): Promise<T> {
    const report = options.onRequest?.();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), r.timeout ?? 12_000);
    const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': language };
    const token = options.token();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (r.key) headers['Idempotency-Key'] = r.key;
    if (r.body !== undefined) headers['Content-Type'] = 'application/json';
    if (r.audio) headers['Content-Type'] = r.audio.type || 'application/octet-stream';
    try {
      const res = await send(base + path, {
        method: r.method ?? 'GET',
        headers,
        body: r.audio ?? (r.body === undefined ? undefined : JSON.stringify(r.body)),
        signal: abort.signal,
        cache: 'no-store',
      });
      const text = await res.text();
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        // A 200 that is not JSON is usually a public Wi-Fi login page, not our server.
        if (res.ok) throw new Error('not json');
      }
      report?.(true);
      if (res.ok) return data as T;
      const e = (data ?? {}) as { code?: string; message?: string };
      throw new ApiFailure('http', res.status, e.code ?? `http_${res.status}`, e.message ?? t('服务出错了，请稍后再试', 'Service unavailable. Try again later.'));
    } catch (e) {
      if (e instanceof ApiFailure) throw e;
      report?.(false);
      throw new ApiFailure('network', 0, 'network', NETWORK_MESSAGE);
    } finally {
      clearTimeout(timer);
    }
  }

  async function request<T>(path: string, r: Request = {}): Promise<T> {
    const repeatable = (r.method ?? 'GET') === 'GET' || r.key !== undefined;
    const retries = repeatable ? (r.retries ?? 2) : 0;
    for (let n = 0; ; n++) {
      try {
        return await attempt<T>(path, r);
      } catch (e) {
        const failure = e as ApiFailure;
        const temporary = failure.kind === 'network' || [502, 503, 504].includes(failure.status);
        if (!temporary || n >= retries) throw failure;
        await sleep(400 * 3 ** n);
      }
    }
  }

  return {
    recordConsent: (body: { consent_version: string; consent_at: string; source_channel: string }, key: string) =>
      request<{ consent_id: string }>('/consents', { method: 'POST', body, key }),

    createSession: (
      body: { consent_id: string; consent_version: string; consent_at: string; source_channel: string },
      key: string,
    ) => request<{ session_id: string; session_token?: string }>('/agent/sessions', { method: 'POST', body, key }),

    /** No automatic retries here: the outbox in app.ts owns ordering, back-off and re-sending. */
    async sendMessage(sessionId: string, text: string, key: string): Promise<AgentReply> {
      const r = await request<Partial<AgentReply>>(`/agent/sessions/${encodeURIComponent(sessionId)}/messages`, {
        method: 'POST',
        body: { text },
        key,
        retries: 0,
        timeout: 15_000,
      });
      return {
        reply: r.reply ?? '',
        quick_replies: r.quick_replies ?? [],
        progress: normalizeProgress(r.progress),
        actions: (r.actions ?? []) as Action[],
        sources: r.sources,
      };
    },

    transcribe: (audio: Blob) =>
      request<Transcript>('/speech/transcriptions', { method: 'POST', audio, timeout: 20_000 }),

    stations: () => request<StationList>('/stations/recommendations'),
    book: (body: { station_id: string; slot_start: string }, key: string) =>
      request<Booking>('/bookings', { method: 'POST', body, key }),
    reschedule: (id: string, body: { station_id: string; slot_start: string }, key: string) =>
      request<Booking>(`/bookings/${id}`, { method: 'PATCH', body, key }),
    cancelBooking: (id: string, key: string) =>
      request<Booking>(`/bookings/${id}/cancel`, { method: 'POST', key }),

    me: () => request<MyRecord>('/candidates/me'),
    correct: (body: CandidatePatch, key: string) =>
      request<MyRecord>('/candidates/me', { method: 'PATCH', body, key }),
    exportCopy: () => request<ExportData>('/candidates/me/export'),
    withdraw: (key: string) => request<{ receipt_id: string }>('/consents/withdraw', { method: 'POST', key }),
    tokenize: (type: 'name' | 'phone', value: string, key: string) =>
      request<{ token: string }>('/vault/tokenize', { method: 'POST', body: { type, value }, key }),
  };
}

export type Api = ReturnType<typeof createApi>;
