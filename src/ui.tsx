import { t } from './core/locale.ts';
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { RiderApp } from './core/app.ts';
import { telLink } from './core/text.ts';
import type { Config } from './core/types.ts';
import { goBack, goTo } from './router.ts';

export const AppContext = createContext<{ app: RiderApp; config: Config } | null>(null);

export function useApp() {
  const { app, config } = useContext(AppContext)!;
  const state = useSyncExternalStore(app.subscribe, app.getState, app.getState);
  return { app, config, state };
}

/** Runs one async action at a time. Taps made while it is running are ignored. */
export function useAction<A extends unknown[]>(run: (...args: A) => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const go = async (...args: A): Promise<boolean> => {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await run(...args);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return { go, busy, error, setError };
}

const textWidth = (text: string) => [...text].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e7f ? 1 : 0.58), 0);

/**
 * Answer buttons in equal columns wide enough for the longest label.
 * Even counts never use three columns, which would leave one button alone on the last row.
 */
export function Choices(props: { label: string; items: string[]; onPick: (text: string) => void }) {
  const longest = Math.max(...props.items.map(textWidth));
  const style = { '--w': `${(longest * 1.1875 + 2).toFixed(2)}rem`, '--half': props.items.length % 2 ? '0%' : '34%' };
  return (
    <div className="quick" role="group" aria-label={props.label} style={style as CSSProperties}>
      {props.items.map((text) => (
        <button type="button" key={text} onClick={() => props.onPick(text)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/**
 * `back` returns to the previous page, or to this one if there is none. `up` always goes to this one.
 * `stick` keeps the footer in place even with very large text; otherwise it then scrolls with the page.
 */
export function Page(props: {
  title?: string;
  back?: string;
  up?: string;
  className?: string;
  stick?: boolean;
  foot?: ReactNode;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const hasFoot = Boolean(props.foot);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <div ref={page} className={['page', hasFoot && 'has-foot', props.stick && 'stick', props.className].filter(Boolean).join(' ')}>
        <LinkBanner />
        {props.title && (
          <header className="head">
            {(props.back || props.up) && (
              <button type="button" className="back" onClick={() => (props.up ? goTo(props.up) : goBack(props.back!))}>
                <Icon name="back" />
                {t('返回', 'Back')}
              </button>
            )}
            <h1 ref={heading} tabIndex={-1}>
              {props.title}
            </h1>
          </header>
        )}
        <main className="body">{props.children}</main>
        {hasFoot && (
          <footer className="foot">
            {props.foot}
            <span className="end" ref={end} />
          </footer>
        )}
      </div>
      {hasFoot && <MoreBelow box={page} end={end} fullPage />}
    </>
  );
}

/** A full-page scroll control keeps its row when the end comes into view.
 * Removing it at the bottom changes scrollTop and can move Cancel under a tap on Keep.
 * The chat has a separate scroll region and keeps the original one-way cue.
 */
export function MoreBelow(props: { box: RefObject<HTMLElement | null>; end: RefObject<HTMLElement | null>; fullPage?: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const [cue, setCue] = useState<{ up: boolean; height?: number } | null>(null);
  useEffect(() => {
    const box = props.box.current!;
    const watch = new IntersectionObserver((seen) => {
      if (!seen[seen.length - 1]!.isIntersecting) {
        setCue({ up: false });
      } else if (props.fullPage && box.scrollTop > 0 && button.current) {
        setCue({ up: true, height: button.current.getBoundingClientRect().height });
      } else {
        setCue(null);
      }
    }, { root: box });
    // On rotation or a text-size change the whole page may fit again.
    const atTop = () => {
      if (box.scrollTop <= 0) setCue((old) => old?.up ? null : old);
    };
    watch.observe(props.end.current!);
    if (props.fullPage) box.addEventListener('scroll', atTop, { passive: true });
    return () => {
      watch.disconnect();
      box.removeEventListener('scroll', atTop);
    };
  }, [props.fullPage]);
  if (!cue) return null;
  const move = () => {
    const box = props.box.current!;
    if (cue.up) box.scrollTo({ top: 0, behavior: 'smooth' });
    else box.scrollBy({ top: box.clientHeight * 0.8, behavior: 'smooth' });
  };
  return (
    <button ref={button} type="button" className="below" style={{ minHeight: cue.height }} aria-hidden="true" tabIndex={-1} onClick={move}>
      {cue.up ? t('回到顶部', 'Back to top') : t('下面还有，往下滑', 'Scroll for more')}
      <Icon name={cue.up ? 'up' : 'down'} />
    </button>
  );
}

export function LinkBanner() {
  const { state } = useApp();
  if (state.link === 'ok' && state.canStore) return null;
  const text =
    state.link === 'down'
      ? state.session
        ? t('网络断了，已填的都在。连上后自动继续。', 'Offline. Progress saved. Reconnecting…')
        : t('网络断了，连上后再点开始。', 'Offline. Reconnect to start.')
      : state.link === 'back'
        ? t('网络恢复了，已继续。', 'Back online. You can continue.')
        : t('这个浏览器存不了进度，中途请别关页面。', 'Your browser can’t save progress. Keep this page open.');
  return (
    <p className={`banner ${state.link === 'back' ? 'good' : ''}`} role="status">
      {text}
    </p>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? (
    <p className="error" role="alert">
      {children}
    </p>
  ) : null;
}

export function CallButton({ phone, label, kind = 'plain' }: { phone: string; label: string; kind?: 'go' | 'plain' }) {
  const { config } = useApp();
  return (
    <>
      <a className={`btn ${kind}`} href={telLink(phone)}>
        <Icon name="phone" />
        <span>
          {label} <span className="number">{phone}</span>
        </span>
      </a>
      {config.demo && <p className="small">{t('演示号码，打不通。上线时换成真实号码。', 'Demo number only. Calls are disabled.')}</p>}
    </>
  );
}

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  phone: 'M6 3h4l2 5-3 2a12 12 0 005 5l2-3 5 2v4a2 2 0 01-2 2A17 17 0 014 5a2 2 0 012-2z',
  mic: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3',
  map: 'M12 21V9m0 0l-5 5m5-5l5 5M5 4h14',
  check: 'M5 12.5l4.5 4.5L19 7',
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
