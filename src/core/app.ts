import { t } from './locale.ts';
import type { Api, ApiFailure } from './api.ts';
import { CONSENT_VERSION } from './consent.ts';
import { FIELDS, normalizeProgress } from './fields.ts';
import { isPhone, maskPhone, redact, splitReply, type Sensitive } from './text.ts';
import { fullSlot } from './time.ts';
import type { AgentReply, Booking, CandidatePatch, MyRecord, Progress, Source, StationList } from './types.ts';

export const STORAGE_KEY = 'rider-apply';
const LOCAL_DAYS = 7;
const MAX_MESSAGES = 300;
const BACKOFF = [1000, 2000, 4000, 8000, 15_000];
const HIDDEN_OPENING = t('开始报名', 'Start application');

export interface Session {
  id: string;
  token: string;
  consentVersion: string;
  consentAt: string;
  channel: string;
}

export type MessageKind = 'user' | 'agent' | 'policy' | 'note' | 'stations' | 'booking' | 'handoff';

export interface Message {
  id: string;
  kind: MessageKind;
  text: string;
  at: number;
  /** Delivery state of the applicant's own messages. `id` doubles as the idempotency key. */
  state?: 'queued' | 'sent' | 'failed';
  hidden?: boolean;
  sources?: Source[];
}

interface Saved {
  session: Session | null;
  messages: Message[];
  progress: Progress;
  quickReplies: string[];
  handoff: boolean;
  callbackPhone: string | null;
  minor: boolean;
  booking: Booking | null;
}

export interface State extends Saved {
  link: 'ok' | 'down' | 'back';
  waiting: 'no' | 'yes' | 'slow';
  stations: { status: 'idle' | 'loading' | 'ready' | 'error'; data: StationList | null };
  ended: { kind: 'withdrawn'; receipt: string } | { kind: 'expired' } | null;
  canStore: boolean;
}

export interface Env {
  api: (hooks: { token: () => string | null; onRequest: () => (reached: boolean) => void }) => Api;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  uuid: () => string;
  /** Clears whatever else the browser holds: session storage, caches, service worker. */
  purge: () => Promise<void>;
  now?: () => number;
}

const NOTES: Record<Sensitive, string> = {
  id: t('身份证号已隐去。报名不需要证件号，请不要发。', 'ID number removed. We don’t need your ID number.'),
  bank: t('银行卡号已隐去。报名不需要银行卡，请不要发。', 'Bank card removed. Never send card details here.'),
  phone: t('手机号已隐去。想让专员回电，点「转人工」留号码。', 'Phone number removed. Tap Staff to request a call.'),
};

const blank = (): Saved => ({
  session: null,
  messages: [],
  progress: { done: 0, total: FIELDS.length, fields: [] },
  quickReplies: [],
  handoff: false,
  callbackPhone: null,
  minor: false,
  booking: null,
});

export class RiderApp {
  readonly api: Api;
  private env: Env;
  private now: () => number;
  private state: State;
  private listeners = new Set<() => void>();
  /** Bumped whenever local data is wiped, so replies still in flight cannot bring it back. */
  private epoch = 0;
  private pumping = false;
  private outages = 0;
  private failures = 0;
  private serverErrors = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private starting: Promise<void> | null = null;
  private startAttempt: { key: string; at: string } | null = null;
  private keys = new Map<string, string>();

  constructor(env: Env) {
    this.env = env;
    this.now = env.now ?? Date.now;
    this.api = env.api({
      token: () => this.state.session?.token ?? null,
      onRequest: () => {
        const outage = this.outages;
        // A reply that was already on its way when the connection dropped does not mean it is back.
        return (reached) => (reached ? outage === this.outages && this.linkUp() : this.linkDown());
      },
    });
    this.state = {
      ...(this.load() ?? blank()),
      link: 'ok',
      waiting: 'no',
      stations: { status: 'idle', data: null },
      ended: null,
      canStore: true,
    };
  }

  // ---- state ------------------------------------------------------------------

  getState = () => this.state;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  private set(patch: Partial<State>, save = true) {
    this.state = { ...this.state, ...patch };
    if (save) this.save();
    for (const fn of this.listeners) fn();
  }

  private load(): Saved | null {
    try {
      const raw = this.env.storage?.getItem(STORAGE_KEY);
      if (!raw) return null;
      const { savedAt, ...saved } = JSON.parse(raw) as Saved & { savedAt: number };
      const usable = saved.session?.token && Array.isArray(saved.messages) && Array.isArray(saved.progress?.fields);
      if (usable && this.now() - savedAt <= LOCAL_DAYS * 86_400_000) return { ...blank(), ...saved };
    } catch {
      // Damaged data is dropped below. Keeping it would break every later visit.
    }
    this.dropSaved();
    return null;
  }

  private dropSaved() {
    try {
      this.env.storage?.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked entirely; then there is nothing to drop.
    }
  }

  private save() {
    const { session, messages, progress, quickReplies, handoff, callbackPhone, minor, booking } = this.state;
    // Nothing is written to the phone before consent.
    if (!session) return;
    const saved = { session, messages, progress, quickReplies, handoff, callbackPhone, minor, booking };
    try {
      if (!this.env.storage) throw new Error('no storage');
      this.env.storage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, savedAt: this.now() }));
      this.state.canStore = true;
    } catch {
      this.state.canStore = false;
    }
  }

  /** Another tab changed or deleted the data, or this page came back from the browser's page cache. */
  syncFromStorage = () => {
    const saved = this.load();
    if (saved) {
      if (JSON.stringify(saved) !== JSON.stringify(this.savedPart())) this.set(saved, false);
    } else if (this.state.session && this.state.canStore) {
      this.forget({ kind: 'expired' });
    }
  };

  private savedPart(): Saved {
    const { session, messages, progress, quickReplies, handoff, callbackPhone, minor, booking } = this.state;
    return { session, messages, progress, quickReplies, handoff, callbackPhone, minor, booking };
  }

  private forget(ended: State['ended']) {
    this.epoch++;
    this.stopTimer();
    this.keys.clear();
    this.startAttempt = null;
    this.failures = this.serverErrors = 0;
    this.dropSaved();
    this.set({ ...blank(), link: 'ok', waiting: 'no', stations: { status: 'idle', data: null }, ended }, false);
  }

  /** One key per intended action: double taps and retries reuse it, a new choice gets a new one. */
  private async withKey<T>(action: string, run: (key: string) => Promise<T>): Promise<T> {
    const key = this.keys.get(action) ?? this.env.uuid();
    this.keys.set(action, key);
    try {
      const result = await run(key);
      this.keys.delete(action);
      return result;
    } catch (e) {
      if ((e as ApiFailure).kind === 'http') this.keys.delete(action);
      if ((e as ApiFailure).sessionGone) this.forget({ kind: 'expired' });
      throw e;
    }
  }

  private add(...messages: Omit<Message, 'id' | 'at'>[]): Message[] {
    const added = messages.map((m) => ({ ...m, id: this.env.uuid(), at: this.now() }));
    return [...this.state.messages, ...added].slice(-MAX_MESSAGES);
  }

  // ---- connection ---------------------------------------------------------------

  private linkUp() {
    if (this.state.link !== 'down') return;
    this.failures = 0;
    this.set({ link: 'back' }, false);
    setTimeout(() => this.state.link === 'back' && this.set({ link: 'ok' }, false), 3000);
  }

  private linkDown() {
    if (this.state.link !== 'down') {
      this.outages++;
      this.set({ link: 'down' }, false);
    }
    if (this.state.session) this.retryLater();
  }

  /** The browser's online and offline events are only hints. Requests that really went through decide. */
  setOnline = (online: boolean) => {
    if (!online) return this.linkDown();
    this.failures = 0;
    this.reconnect();
  };

  private retryLater() {
    if (this.timer) return;
    const wait = BACKOFF[Math.min(this.failures++, BACKOFF.length - 1)]!;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.reconnect();
    }, wait);
  }

  private stopTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private reconnect() {
    this.stopTimer();
    if (!this.state.session) {
      if (this.state.link === 'down') this.set({ link: 'ok' }, false);
    } else if (this.state.messages.some((m) => m.state === 'queued')) {
      void this.pump();
    } else {
      this.refresh().catch(() => {});
    }
  }

  // ---- consent and session --------------------------------------------------------

  /** Records consent first, then opens the session. Repeated taps share one attempt. */
  start(channel: string): Promise<void> {
    this.starting ??= this.doStart(channel).finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  private async doStart(channel: string) {
    this.startAttempt ??= { key: this.env.uuid(), at: new Date(this.now()).toISOString() };
    const { key, at } = this.startAttempt;
    const consent = { consent_version: CONSENT_VERSION, consent_at: at, source_channel: channel };
    try {
      const { consent_id } = await this.api.recordConsent(consent, `${key}-consent`);
      const created = await this.api.createSession({ consent_id, ...consent }, `${key}-session`);
      const session: Session = {
        id: created.session_id,
        token: created.session_token ?? created.session_id,
        consentVersion: CONSENT_VERSION,
        consentAt: at,
        channel,
      };
      this.startAttempt = null;
      this.set({ ...blank(), session, ended: null });
      this.set({ messages: this.add({ kind: 'agent', text: t('你好，我是 AI 招聘助手，不是真人。填 7 项就能约面试，有问题随时问。', 'Hi, I’m your AI hiring assistant. Answer seven questions to book an interview. Ask me questions at any time.') }) });
      this.send(HIDDEN_OPENING, true);
    } catch (e) {
      if ((e as ApiFailure).kind === 'http') this.startAttempt = null;
      throw e;
    }
  }

  // ---- conversation -----------------------------------------------------------------

  send(input: string, hidden = false) {
    if (!this.state.session || this.state.minor) return;
    const { text, found, empty } = redact(input);
    if (!text) return;
    const notes = found.map((kind) => ({ kind: 'note' as const, text: NOTES[kind] }));
    if (empty) {
      this.set({ messages: this.add({ kind: 'user', text, state: 'sent' }, ...notes) });
      return;
    }
    this.set({
      messages: this.add({ kind: 'user', text: text.slice(0, 500), state: 'queued', hidden }, ...notes),
      quickReplies: [],
    });
    void this.pump();
  }

  retryFailed() {
    this.serverErrors = 0;
    this.set({ messages: this.state.messages.map((m) => (m.state === 'failed' ? { ...m, state: 'queued' } : m)) });
    void this.pump();
  }

  /** Sends queued messages one at a time, in order. Each keeps its key, so a lost reply is safe to re-request. */
  private async pump() {
    if (this.pumping) return;
    this.pumping = true;
    const epoch = this.epoch;
    const slow = setTimeout(() => this.state.waiting === 'yes' && this.set({ waiting: 'slow' }, false), 5000);
    try {
      for (;;) {
        const next = this.state.messages.find((m) => m.state === 'queued');
        if (!next || !this.state.session) break;
        this.set({ waiting: this.state.waiting === 'slow' ? 'slow' : 'yes' }, false);
        const reply = await this.api.sendMessage(this.state.session.id, next.text, next.id);
        if (epoch !== this.epoch) return;
        this.serverErrors = 0;
        this.mark(next.id, 'sent');
        this.receive(reply);
      }
    } catch (e) {
      if (epoch !== this.epoch) return;
      this.onSendFailure(e as ApiFailure);
    } finally {
      clearTimeout(slow);
      this.pumping = false;
      if (epoch === this.epoch) this.set({ waiting: 'no' }, false);
    }
  }

  private onSendFailure(e: ApiFailure) {
    if (e.kind === 'network') return; // linkDown has already scheduled the next attempt
    if (e.sessionGone) return this.forget({ kind: 'expired' });
    const temporary = e.status >= 500 || e.status === 429;
    if (temporary && this.serverErrors++ < 2) return this.retryLater();
    const next = this.state.messages.find((m) => m.state === 'queued');
    if (next) this.mark(next.id, 'failed');
    // A rejected message must not hold up the ones behind it. If the server itself is down, wait for the applicant.
    if (!temporary && this.state.messages.some((m) => m.state === 'queued')) this.retryLater();
  }

  private mark(id: string, state: Message['state']) {
    this.set({ messages: this.state.messages.map((m) => (m.id === id ? { ...m, state } : m)) });
  }

  private receive(r: AgentReply) {
    const { answer, sources, followUp } = splitReply(r.reply, r.sources);
    const out: Omit<Message, 'id' | 'at'>[] = [];
    if (answer) out.push(sources.length ? { kind: 'policy', text: answer, sources } : { kind: 'agent', text: answer });
    if (followUp) out.push({ kind: 'agent', text: followUp });
    if (r.actions.includes('show_stations')) out.push({ kind: 'stations', text: '' });
    if (r.actions.includes('booking_confirmed')) out.push({ kind: 'booking', text: '' });
    if (r.actions.includes('handoff')) out.push({ kind: 'handoff', text: '' });
    this.set({
      messages: this.add(...out),
      progress: r.progress,
      quickReplies: r.quick_replies,
      handoff: this.state.handoff || r.actions.includes('handoff'),
      minor: this.state.minor || r.actions.includes('end_minor'),
    });
    if (r.actions.includes('show_stations')) void this.loadStations();
    if (r.actions.includes('booking_confirmed')) this.refresh().catch(() => {});
  }

  // ---- human help ---------------------------------------------------------------------

  /** The contract's only trigger for `handoff` is a message, so asking for a person sends one. */
  requestHuman() {
    const pending = this.state.messages.some((m) => m.state === 'queued' && ['转人工', 'Talk to staff'].includes(m.text));
    if (!this.state.handoff && !pending) this.send(t('转人工', 'Talk to staff'));
  }

  async leavePhone(phone: string) {
    if (!isPhone(phone)) throw new Error(t('手机号要 11 位数字，请检查', 'Enter an 11-digit mobile number.'));
    await this.withKey(`phone:${phone}`, async (key) => {
      const { token } = await this.api.tokenize('phone', phone, `${key}-token`);
      await this.api.correct({ phone_token: token }, `${key}-save`);
    });
    this.set({ callbackPhone: maskPhone(phone) });
    this.requestHuman();
  }

  // ---- stations and booking -------------------------------------------------------------

  loadStations = async () => {
    const epoch = this.epoch;
    this.set({ stations: { ...this.state.stations, status: 'loading' } }, false);
    try {
      const data = await this.api.stations();
      if (epoch === this.epoch) this.set({ stations: { status: 'ready', data } }, false);
    } catch (e) {
      if (epoch !== this.epoch) return;
      if ((e as ApiFailure).sessionGone) return this.forget({ kind: 'expired' });
      this.set({ stations: { ...this.state.stations, status: 'error' } }, false);
    }
  };

  /** Books, or moves the current booking when there is one. */
  async reserve(stationId: string, slotStart: string): Promise<void> {
    const current = this.state.booking?.status === 'booked' ? this.state.booking : null;
    const body = { station_id: stationId, slot_start: slotStart };
    try {
      const booking = await this.withKey(`reserve:${current?.id ?? 'new'}:${stationId}:${slotStart}`, (key) =>
        current ? this.api.reschedule(current.id, body, key) : this.api.book(body, key),
      );
      const what = `${booking.station.name} ${fullSlot(booking.slot_start, this.now())}`;
      this.set({ booking, messages: this.add({ kind: 'note', text: `${current ? t('面试已改到', 'Interview moved to') : t('面试已约好', 'Interview booked')}${t('：', ' · ')}${what}` }) });
      this.recountStations();
    } catch (e) {
      const { code } = e as ApiFailure;
      if (code === 'slot_full' || code === 'station_full' || code === 'slot_unavailable') void this.loadStations();
      if (code === 'booking_exists' || code === 'booking_not_active') await this.refresh().catch(() => {});
      throw e;
    }
  }

  async cancelBooking() {
    const current = this.state.booking;
    if (current?.status !== 'booked') return;
    const booking = await this.withKey(`cancel:${current.id}`, (key) => this.api.cancelBooking(current.id, key));
    this.set({
      booking: { ...booking, status: 'cancelled' },
      messages: this.add({ kind: 'note', text: t('面试已取消', 'Interview cancelled') }),
      quickReplies: [t('选站点约面试', 'Choose a station'), t('转人工', 'Talk to staff')],
    });
    this.recountStations();
  }

  /** Free places have changed. Keep showing the list, and load it again the next time it is opened. */
  private recountStations() {
    this.set({ stations: { ...this.state.stations, status: 'idle' } }, false);
  }

  // ---- my information ----------------------------------------------------------------------

  /** Brings local progress and booking in line with the server. */
  async refresh(): Promise<MyRecord> {
    const epoch = this.epoch;
    try {
      const record = await this.api.me();
      if (epoch === this.epoch) this.adopt(record);
      return record;
    } catch (e) {
      if (epoch === this.epoch && (e as ApiFailure).sessionGone) this.forget({ kind: 'expired' });
      throw e;
    }
  }

  private adopt(record: MyRecord) {
    const local = this.state.booking;
    const cancelledElsewhere = local?.status === 'booked' && !record.booking;
    this.set({
      progress: normalizeProgress(record.progress),
      booking: record.booking ?? (cancelledElsewhere ? { ...local, status: 'cancelled' } : local),
      callbackPhone: record.masked.phone,
      handoff: this.state.handoff || record.candidate.status === 'handoff',
    });
  }

  async correct(patch: CandidatePatch & { name?: string }): Promise<void> {
    const { name, ...rest } = patch;
    try {
      const record = await this.withKey(`correct:${JSON.stringify(patch)}`, async (key) => {
        if (name === undefined) return this.api.correct(rest, key);
        const { token } = await this.api.tokenize('name', name, `${key}-token`);
        return this.api.correct({ name_token: token }, `${key}-save`);
      });
      this.adopt(record);
      if (rest.area_text) this.set({ stations: { status: 'idle', data: null } }, false); // the old list is for the old area
    } catch (e) {
      if ((e as ApiFailure).code === 'minor_not_eligible') this.set({ minor: true, booking: null });
      throw e;
    }
  }

  /** Local data goes only after the server confirms deletion; otherwise the applicant could not retry. */
  async withdraw(): Promise<void> {
    let receipt = '';
    try {
      receipt = (await this.api.withdraw(this.env.uuid())).receipt_id;
    } catch (e) {
      if (!(e as ApiFailure).sessionGone) throw e;
    }
    this.forget({ kind: 'withdrawn', receipt });
    await this.env.purge();
  }

  dismissEnded = () => this.set({ ended: null }, false);

  /** Called once on load: resume anything interrupted and check the session is still valid. */
  resume() {
    if (this.state.session) this.reconnect();
  }
}
