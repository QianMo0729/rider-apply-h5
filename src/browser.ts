import type { Config } from './core/types.ts';

/** Browser-only helpers. src/core never touches these APIs. */

export const isWeChat = () => /MicroMessenger/i.test(navigator.userAgent);

/** crypto.randomUUID is missing on plain-http LAN addresses, which is how phones usually reach a test server. */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function localStore(): Storage | null {
  try {
    localStorage.setItem('rider-apply-probe', '1');
    localStorage.removeItem('rider-apply-probe');
    return localStorage;
  } catch {
    return null;
  }
}

/** Saves the page itself, never any answers, so an interrupted application can be reopened without a connection. */
export async function keepOffline(): Promise<void> {
  try {
    await navigator.serviceWorker.register('/sw.js');
    (await navigator.serviceWorker.ready).active?.postMessage('save');
  } catch {
    // Not available over plain http or in some in-app browsers; everything else works without it.
  }
}

/** Runs after consent is withdrawn. localStorage is already cleared by then. */
export async function purgeBrowser(): Promise<void> {
  try {
    sessionStorage.clear();
    if ('caches' in window) await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
    const registrations = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(registrations.map((r) => r.unregister()));
  } catch {
    // Storage APIs can be blocked in private mode; there is nothing left to clear in that case.
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.className = 'offscreen';
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export function downloadText(name: string, text: string) {
  // The BOM keeps Chinese readable in phone text viewers that do not assume UTF-8.
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120_000); // iPhones ask first, and people take their time to answer
}

export const readConfig = (): Config => JSON.parse(document.getElementById('config')!.textContent!) as Config;

/**
 * Flags enlarged text. Phones do it in different ways and media queries see none of them. Either the letters grow
 * (one is 16px wide normally, 24px at 150%), or page zoom makes the page narrower (260px instead of 390px).
 */
export function trackTextSize() {
  const probe = document.createElement('span');
  probe.className = 'probe';
  probe.setAttribute('aria-hidden', 'true');
  probe.textContent = '字';
  document.body.append(probe);
  const root = document.documentElement;
  const update = () => root.classList.toggle('big-text', probe.offsetWidth >= 20 || root.clientWidth < 300);
  // Safari's page zoom narrows the page without a `resize` event, so watch the width itself.
  if (typeof ResizeObserver !== 'undefined') for (const el of [probe, root]) new ResizeObserver(update).observe(el);
  window.addEventListener('resize', update);
  update();
}

/**
 * Keeps the app frame inside the visible area. CSS fills the screen by itself; the keyboard is the exception.
 * On iOS it does not shrink the page but pushes it up, which would scroll the AI notice off screen.
 */
export function trackViewport() {
  const view = window.visualViewport;
  const root = document.documentElement;
  let full = 0;
  let width = 0;
  const update = () => {
    const height = view?.height ?? window.innerHeight;
    // Enlarged with two fingers: people see a part of the page, and it must stay put. `scale` cannot tell,
    // because Safari's page zoom sets it too, but then the whole page still fits the screen.
    if (view && view.width < root.clientWidth - 1) return;
    if (width !== root.clientWidth) {
      width = root.clientWidth;
      full = 0;
    }
    full = Math.max(full, height);
    const typing = document.activeElement?.matches('input:not([type=checkbox]), textarea') ?? false;
    root.classList.toggle('keyboard', typing && height < full * 0.8);
    const covered = height < root.clientHeight - 1;
    root.style.setProperty('--vh', covered ? `${height}px` : '100%');
    root.style.setProperty('--vt', covered ? `${view?.offsetTop ?? 0}px` : '0px');
  };
  view?.addEventListener('resize', update);
  view?.addEventListener('scroll', update);
  window.addEventListener('resize', update);
  // A tap on a button first moves the focus and then clicks. Nothing may move in between, or the click
  // misses the button and 发送 needs a second tap. Seen in both Chromium (focusin) and iOS Safari (focusout).
  document.addEventListener('focusin', () => setTimeout(update, 50));
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      window.scrollTo(0, 0); // some iOS WeChat versions leave the page shifted after the keyboard closes
      update();
    }, 50);
  });
  update();
}
