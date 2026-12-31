import { english, monthNames, quickText, t } from '../core/locale.ts';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { ApiFailure } from '../core/api.ts';
import type { Message } from '../core/app.ts';
import { FIELDS, nextField } from '../core/fields.ts';
import { fullSlot } from '../core/time.ts';
import { startRecording, VoiceError, type Recording } from '../recorder.ts';
import { navigate } from '../router.ts';
import { Choices, ErrorText, Icon, LinkBanner, MoreBelow, useApp } from '../ui.tsx';
import { StationList } from './stations.tsx';

const COMMON_QUESTIONS = [t('工资怎么算', 'How is pay calculated?'), t('要交押金吗', 'Is there a deposit?'), t('有没有保险', 'Am I insured?'), t('几点上下班', 'What are the hours?'), t('没有车行吗', 'Can I rent a bike?'), t('面试要带什么', 'What should I bring?')];
const MAX_SECONDS = 30;

export function ChatPage() {
  const { state } = useApp();
  const [asking, setAsking] = useState(false);
  const log = useRef<HTMLElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  return (
    <div className="page chat has-foot">
      <LinkBanner />
      <RouteLine />
      <Log box={log} end={end} asking={asking} onAnswer={() => setAsking(false)} />
      <MoreBelow box={log} end={end} />
      <Composer key={state.session?.id} asking={asking} setAsking={setAsking} />
    </div>
  );
}

/** Progress as a bus-route line: seven stops, filled once the answer is in. */
export function RouteLine() {
  const { state } = useApp();
  const { done, total, fields } = state.progress;
  const have = new Set(fields.map((f) => f.key));
  const next = nextField(state.progress);
  const names = FIELDS.filter((f) => have.has(f.key)).map((f) => f.label);
  return (
    <button
      type="button"
      className="route"
      onClick={() => navigate('/me')}
      aria-label={t(`已填 ${done}/${total}${names.length ? `：${names.join('、')}` : ''}。点开查看或更正`, `${done}/${total} complete. ${names.join(', ')}. View or edit answers`)}
    >
      <span className="count">
        {t('已填', 'Done')} <b className="number">{`${done}/${total}`}</b>
      </span>
      <span className="stops">
        {FIELDS.map((f) => (
          <span key={f.key} className={`point ${have.has(f.key) ? 'done' : f.key === next ? 'next' : ''}`}>
            <i>{have.has(f.key) && <Icon name="check" />}</i>
            {f.short}
          </span>
        ))}
      </span>
    </button>
  );
}

function Log(props: {
  box: RefObject<HTMLElement | null>;
  end: RefObject<HTMLSpanElement | null>;
  asking: boolean;
  onAnswer: () => void;
}) {
  const { app, state } = useApp();
  const { box, asking } = props;
  const shown = state.messages.filter((m) => !m.hidden);
  const lastAgent = shown.filter((m) => m.kind === 'agent').pop();
  const lastStations = shown.filter((m) => m.kind === 'stations').pop();

  // Keep the newest exchange in view: from the applicant's last message when it all fits, otherwise from the reply.
  const placed = useRef(0);
  const place = () => {
    const el = box.current;
    if (!el) return;
    const bottom = el.scrollHeight - el.clientHeight;
    const mine = [...el.querySelectorAll<HTMLElement>('.me')].pop();
    const topOf = (item: HTMLElement) => item.offsetTop - el.offsetTop - 12;
    if (asking || !mine) el.scrollTop = bottom;
    else if (topOf(mine) >= bottom) el.scrollTop = bottom;
    else el.scrollTop = Math.min(bottom, topOf((mine.nextElementSibling as HTMLElement | null) ?? mine));
    placed.current = el.scrollTop;
  };
  const latest = useRef(place);
  latest.current = place;
  useLayoutEffect(place, [shown.length, state.waiting, state.stations.status, state.quickReplies.length, asking]);
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const el = box.current!;
    let height = el.clientHeight;
    const watch = new ResizeObserver(() => {
      // The keyboard always calls for the last question. A banner or the strip below must not pull back someone who scrolled.
      const keyboard = Math.abs(el.clientHeight - height) > 100;
      height = el.clientHeight;
      if (keyboard || el.scrollTop === placed.current) latest.current();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return (
    <main className="body log" ref={box}>
      <h1 className="offscreen">{t('报名对话', 'Application chat')}</h1>
      <div role="log" aria-live="polite">
        {shown.map((m) => (
          <Bubble key={m.id} m={m} current={m === lastAgent} live={m === lastStations} />
        ))}
      </div>
      {state.waiting !== 'no' && (
        <p className="waiting" role="status">
          {state.waiting === 'slow' ? t('网络有点慢，还在等回复…', 'Slow connection. Waiting for a reply…') : t('正在回复…', 'Replying…')}
        </p>
      )}
      <Answers
        asking={asking}
        send={(text) => {
          props.onAnswer();
          app.send(text);
        }}
      />
      <span className="end" ref={props.end} />
    </main>
  );
}

/** What can be tapped instead of typed: common questions, quick replies, or the birth-month picker. */
function Answers({ asking, send }: { asking: boolean; send: (text: string) => void }) {
  const { state } = useApp();
  if (asking) return <Choices label={t('常见问题', 'Common questions')} items={COMMON_QUESTIONS} onPick={send} />;
  if (state.waiting !== 'no' || state.messages.some((m) => m.state === 'queued')) return null;
  if (state.booking?.status === 'booked') {
    return (
      <button type="button" className="btn go" onClick={() => navigate('/booking')}>
        {t('看面试安排', 'View interview')}
      </button>
    );
  }
  if (state.quickReplies.length) return <Choices label={t('快捷回答', 'Quick replies')} items={state.quickReplies.map(quickText)} onPick={send} />;
  if (nextField(state.progress) === 'birth_ym') {
    return <BirthPicker submitLabel={t('确定', 'Confirm')} onPick={(year, month) => send(t(`${year}年${month}月`, `${year}-${String(month).padStart(2, '0')}`))} />;
  }
  return null;
}

function Bubble({ m, current, live }: { m: Message; current: boolean; live: boolean }) {
  const { app, state, config } = useApp();
  switch (m.kind) {
    case 'user':
      return (
        <div className="me">
          <p>{m.text}</p>
          {m.state === 'queued' && state.link === 'down' && <span className="small">{t('还没发出，连上网自动发', 'Will send when online')}</span>}
          {m.state === 'failed' && (
            <button type="button" className="link stop" onClick={() => app.retryFailed()}>
              {t('没发出去，点这里重发', 'Failed to send. Tap to retry.')}
            </button>
          )}
        </div>
      );
    case 'policy':
      return (
        <article className="policy">
          <p>{m.text}</p>
          <footer>
            {m.sources?.map((s) => (
              <span className="source" key={s.doc}>
                {t('出处：', 'Source · ')}{s.doc} {s.version}
              </span>
            ))}
            <span className="small">{t('AI 整理，仅供参考，以签约文件为准。', 'AI summary for reference. Your signed agreement applies.')}</span>
          </footer>
        </article>
      );
    case 'note':
      return <p className="note">{m.text}</p>;
    case 'stations':
      return live ? <StationList limit={3} /> : null;
    case 'booking':
      return state.booking?.status === 'booked' ? (
        <div className="block">
          <p>
            <b>{state.booking.station.name}</b> {fullSlot(state.booking.slot_start, Date.now())}
          </p>
          <button type="button" className="btn go" onClick={() => navigate('/booking')}>
            {t('看面试安排', 'View interview')}
          </button>
        </div>
      ) : null;
    case 'handoff':
      return (
        <div className="block">
          <p>{t('专员工作时间：', 'Recruiter hours · ')}{config.hotlineHours}</p>
          <button type="button" className="btn plain" onClick={() => navigate('/human')}>
            {t('打电话，或留号码等回电', 'Call or request a callback')}
          </button>
        </div>
      );
    default:
      return <p className={`ai ${current ? 'now' : ''}`}>{m.text}</p>;
  }
}

function Composer({ asking, setAsking }: { asking: boolean; setAsking: (on: boolean) => void }) {
  const { app, config } = useApp();
  const [text, setText] = useState('');
  const [voice, setVoice] = useState(false);
  const [hint, setHint] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const wasVoice = useRef(false);
  useEffect(() => {
    if (wasVoice.current && !voice) input.current?.focus();
    wasVoice.current = voice;
  }, [voice]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return input.current?.focus();
    setAsking(false);
    setHint('');
    app.send(text);
    setText('');
    // Most next answers are buttons: make room for them. With a real keyboard, stay in the field.
    if (document.documentElement.classList.contains('keyboard')) input.current?.blur();
  };
  const onVoice = (result: { text?: string; hint: string }) => {
    setVoice(false);
    setHint(result.hint);
    if (result.text) setText(result.text);
  };

  if (voice) {
    return (
      <footer className="foot">
        <VoicePanel onDone={onVoice} />
      </footer>
    );
  }

  return (
    <footer className="foot composer">
      {hint && (
        <p className="hint" role="status">
          {hint}
        </p>
      )}
      <form className="type" onSubmit={submit}>
        {config.voice !== 'off' && (
          <button type="button" className="mic" aria-label={t('说话', 'Speak')} onClick={() => setVoice(true)}>
            <Icon name="mic" />
            <span>{t('说话', 'Speak')}</span>
          </button>
        )}
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          enterKeyHint="send"
          autoComplete="off"
          aria-label={t('输入回答或问题', 'Type an answer or question')}
          placeholder={t('打字', 'Type')}
        />
        <button type="submit" className="send" aria-disabled={!text.trim()}>
          {t('发送', 'Send')}
        </button>
      </form>
      <nav className="tools" aria-label={t('更多', 'More')}>
        <button type="button" aria-expanded={asking} onClick={() => setAsking(!asking)}>
          {asking ? t('收起', 'Close') : t('问政策', 'Policies')}
        </button>
        <button type="button" onClick={() => navigate('/me')}>
          {t('我的信息', 'My info')}
        </button>
        <button
          type="button"
          aria-label={t('转人工', 'Talk to staff')}
          onClick={() => {
            app.requestHuman();
            navigate('/human');
          }}
        >
          {t('转人工', 'Staff')}
        </button>
      </nav>
    </footer>
  );
}

/** Native selects: the system wheel is easier to hit with a thumb than anything drawn in the page. */
export function BirthPicker(props: {
  onPick: (year: string, month: string) => void;
  submitLabel: string;
  busy?: boolean;
}) {
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [error, setError] = useState('');
  const newest = new Date().getFullYear() - 16;
  return (
    <form
      className="birth"
      onSubmit={(e) => {
        e.preventDefault();
        if (!year || !month) return setError(t('年和月都要选。', 'Choose both a year and a month.'));
        props.onPick(year, month);
      }}
    >
      <div className="birth-row">
        <span className="select">
          <select aria-label={t('出生年份', 'Birth year')} value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">{t('哪一年', 'Year')}</option>
            {Array.from({ length: 50 }, (_, i) => String(newest - i)).map((y) => (
              <option key={y} value={y}>
                {y}{t(' 年', '')}
              </option>
            ))}
          </select>
        </span>
        <span className="select">
          <select aria-label={t('出生月份', 'Birth month')} value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">{t('几月', 'Month')}</option>
            {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
              <option key={m} value={m}>
                {english ? monthNames[Number(m) - 1] : `${m} 月`}
              </option>
            ))}
          </select>
        </span>
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="btn go" aria-disabled={props.busy || !year || !month}>
        {props.busy ? t('正在保存…', 'Saving…') : props.submitLabel}
      </button>
    </form>
  );
}

const VOICE_HINTS = {
  unsupported: t('这个浏览器不支持语音，请打字。', 'Voice input isn’t available in this browser. Please type.'),
  denied: t('没有麦克风权限，请打字。要用语音，请在系统设置里允许麦克风。', 'Microphone blocked. Type instead or allow microphone access in Settings.'),
  failed: t('录音没成功，请打字。', 'Recording failed. Please type instead.'),
};

function VoicePanel({ onDone }: { onDone: (r: { text?: string; hint: string }) => void }) {
  const { app } = useApp();
  const [phase, setPhase] = useState<'opening' | 'recording' | 'reading'>('opening');
  const [seconds, setSeconds] = useState(0);
  const recording = useRef<Recording | null>(null);
  const level = useRef<HTMLElement>(null);

  const finish = async () => {
    const active = recording.current;
    if (!active) return;
    recording.current = null;
    setPhase('reading');
    try {
      const result = await app.api.transcribe(await active.stop());
      if (!result.text) throw new Error();
      onDone({
        text: result.text,
        hint: result.simulated ? t('演示环境，这是模拟的识别结果。核对后再发。', 'Demo transcript. Speech recognition is simulated. Check the text before sending.') : t('看看对不对，再点发送。', 'Check the text before sending.'),
      });
    } catch (e) {
      const offline = e instanceof ApiFailure && e.kind === 'network';
      onDone({ hint: offline ? t('网络没连上，语音先用不了，请打字。', 'Voice input is unavailable offline. Please type.') : t('没听清，请打字，或者再说一次。', 'Couldn’t hear that. Try again or type.') });
    }
  };

  useEffect(() => {
    let left = false;
    startRecording((v) => level.current?.style.setProperty('transform', `scaleX(${v})`)).then(
      (r) => {
        if (left) return r.cancel();
        recording.current = r;
        setPhase('recording');
      },
      (e: unknown) => {
        if (!left) onDone({ hint: VOICE_HINTS[e instanceof VoiceError ? e.problem : 'failed'] });
      },
    );
    return () => {
      left = true;
      recording.current?.cancel();
      recording.current = null;
    };
    // The panel records once per mount.
  }, []);

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (seconds >= MAX_SECONDS) void finish();
  }, [seconds]);

  return (
    <div className="voice" role="group" aria-label={t('语音输入', 'Voice input')}>
      <p className="big" role="status">
        {phase === 'opening' ? t('正在打开麦克风…', 'Opening microphone…') : phase === 'reading' ? t('正在转成文字…', 'Transcribing…') : t(`在听，请说（${seconds} 秒）`, `Listening (${seconds}s)`)}
      </p>
      {phase === 'opening' ? (
        <p className="small">{t('手机问能不能用麦克风时，点「允许」。', 'Choose Allow when asked for microphone access.')}</p>
      ) : (
        <div className="meter">
          <i ref={level} />
        </div>
      )}
      <button type="button" className="btn go" aria-disabled={phase !== 'recording'} onClick={() => void finish()}>
        {t('说完了', 'Done speaking')}
      </button>
      <button type="button" className="btn plain" onClick={() => onDone({ hint: '' })}>
        {t('不说了，打字', 'Type instead')}
      </button>
    </div>
  );
}
