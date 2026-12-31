import { t } from '../core/locale.ts';
import { useEffect, useState, type FormEvent } from 'react';
import { copyText, downloadText, isWeChat } from '../browser.ts';
import { buildCopy } from '../core/copy.ts';
import { fieldByKey, FIELDS, type Field } from '../core/fields.ts';
import { dateTimeText, fullSlot } from '../core/time.ts';
import type { CandidatePatch, MyRecord } from '../core/types.ts';
import { navigate, goBack } from '../router.ts';
import { CallButton, ErrorText, Page, useAction, useApp } from '../ui.tsx';
import { BirthPicker } from './chat.tsx';

export function MePage() {
  const { app, state } = useApp();
  const [record, setRecord] = useState<MyRecord | null>(null);
  const { go, busy, error } = useAction(async () => setRecord(await app.refresh()));
  useEffect(() => void go(), []);
  const value = new Map(state.progress.fields.map((f) => [f.key, f.value]));
  const booked = state.booking?.status === 'booked' ? state.booking : null;

  return (
    <Page title={t('我的信息', 'My info')} back="/chat">
      {error && (
        <div className="block" role="alert">
          <p>{t('没连上网，下面是上次的内容。', 'Offline. Showing your last saved details.')}</p>
          <button type="button" className="btn plain" aria-disabled={busy} onClick={() => void go()}>
            {t('重新加载', 'Retry')}
          </button>
        </div>
      )}
      <dl className="rows">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <dt>{f.label}</dt>
            <dd>{value.get(f.key) ?? t('还没填', 'Not filled in')}</dd>
            {value.has(f.key) ? (
              <button type="button" aria-label={`${t('更正', 'Edit ')}${f.label}`} onClick={() => navigate(`/me/edit/${f.key}`)}>
                {t('更正', 'Edit')}
              </button>
            ) : (
              <button type="button" aria-label={`${t('去填', 'Add ')}${f.label}`} onClick={() => navigate('/chat')}>
                {t('去填', 'Add')}
              </button>
            )}
          </div>
        ))}
        <div>
          <dt>{t('回电号码', 'Phone')}</dt>
          <dd>{state.callbackPhone ?? t('没留（选填）', 'Optional')}</dd>
          <button type="button" aria-label={t('填写或更正回电号码', 'Add or edit callback number')} onClick={() => navigate('/human')}>
            {state.callbackPhone ? t('更正', 'Edit') : t('去填', 'Add')}
          </button>
        </div>
        <div>
          <dt>{t('面试', 'Interview')}</dt>
          <dd>{booked ? `${booked.station.name}${t('，', ', ')}${fullSlot(booked.slot_start, Date.now())}` : t('还没约', 'Not booked')}</dd>
          <button
            type="button"
            aria-label={booked ? t('查看面试安排', 'View interview') : t('去约面试', 'Book an interview')}
            onClick={() => navigate(booked ? '/booking' : '/chat')}
          >
            {booked ? t('查看', 'View') : t('去约', 'Book')}
          </button>
        </div>
      </dl>
      {state.session && (
        <p className="small">
          {t('你在 ', 'You agreed on ')}{dateTimeText(state.session.consentAt)}{t(' 同意了告知内容（版本 ', ' to notice version ')}{state.session.consentVersion}{t('）。', '. ')}
          {record && `${t('信息保存到 ', 'Retained until ')}${dateTimeText(record.candidate.retention_until)}${t('。', '.')}`}
        </p>
      )}
      <div className="stack">
        <button type="button" className="btn plain" onClick={() => navigate('/me/copy')}>
          {t('下载信息副本', 'Get a copy of my data')}
        </button>
        <button type="button" className="btn plain" onClick={() => navigate('/human')}>
          {t('联系人工', 'Talk to a person')}
        </button>
        <button type="button" className="btn danger" onClick={() => navigate('/me/delete')}>
          {t('撤回同意并删除', 'Withdraw and delete')}
        </button>
      </div>
    </Page>
  );
}

export function EditPage({ fieldKey }: { fieldKey: string }) {
  const { app, state } = useApp();
  const field = fieldByKey(fieldKey);
  const { go, busy, error, setError } = useAction((patch: Parameters<typeof app.correct>[0]) => app.correct(patch));
  const current = state.progress.fields.find((f) => f.key === fieldKey)?.value;
  const save = async (patch: CandidatePatch & { name?: string }) => {
    if (await go(patch)) goBack('/me');
  };
  if (!field) {
    return (
      <Page title={t('没有这一项', 'Field not found')} back="/me">
        <p>{t('请返回重新选择。', 'Go back and choose another field.')}</p>
      </Page>
    );
  }
  return (
    <Page title={`${t('更正', 'Edit ')}${field.label}`} back="/me">
      <p>
        {t('现在填的是：', 'Current answer · ')}<b>{current ?? t('还没填', 'Not filled in')}</b>
      </p>
      {field.options && (
        <div className="quick slots" role="group" aria-label={field.label}>
          {field.options.map((o) => (
            <button
              type="button"
              key={o.text}
              aria-pressed={o.text === current}
              aria-disabled={busy}
              onClick={() => void save({ [field.key]: o.value })}
            >
              {o.text}
            </button>
          ))}
        </div>
      )}
      {field.key === 'birth_ym' && (
        <BirthPicker
          submitLabel={t('保存', 'Save')}
          busy={busy}
          onPick={(y, m) => void save({ birth_ym: `${y}-${m.padStart(2, '0')}` })}
        />
      )}
      {(!field.options || field.key === 'start_text' || field.key === 'experience_text') && field.key !== 'birth_ym' && (
        <TextEdit
          field={field}
          busy={busy}
          onEmpty={() => setError(t('还没写内容。', 'Enter an answer first.'))}
          onSave={(text) => void save(field.key === 'name_token' ? { name: text } : { [field.key]: text })}
        />
      )}
      <ErrorText>{error}</ErrorText>
    </Page>
  );
}

function TextEdit(props: { field: Field; busy: boolean; onEmpty: () => void; onSave: (text: string) => void }) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) props.onSave(text.trim());
    else props.onEmpty();
  };
  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        {props.field.options ? t('或者自己写', 'Or type your answer') : `${t('新的', 'New ')}${props.field.label}`}
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={30} autoComplete="off" enterKeyHint="done" />
      </label>
      <button type="submit" className="btn go" aria-disabled={props.busy || !text.trim()}>
        {props.busy ? t('正在保存…', 'Saving…') : t('保存', 'Save')}
      </button>
    </form>
  );
}

export function CopyPage() {
  const { app } = useApp();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const { go, busy, error } = useAction(async () => setText(buildCopy(await app.api.exportCopy())));
  useEffect(() => void go(), []);
  const wechat = isWeChat();

  const copy = () =>
    void copyText(text).then((ok) => setStatus(ok ? t('已复制，可以粘贴到聊天或备忘录里。', 'Copied. Paste it into a chat or a note.') : t('没复制上，请长按文字复制。', 'Press and hold the text to copy it.')));
  const download = () => {
    downloadText(t('我的报名信息.txt', 'rider-application.txt'), text);
    setStatus(t('手机问要不要下载，就点「下载」。文件里有完整姓名和对话，请保管好。', 'Choose Download if asked. Keep the file private. It contains your full name and chat.'));
  };

  return (
    <Page
      title={t('我的信息副本', 'My data')}
      back="/me"
      foot={
        text ? (
          <>
            {status && <p role="status">{status}</p>}
            {wechat && <p className="small">{t('微信里存不了文件。可以复制文字，或点右上角用浏览器打开再下载。', 'In WeChat, copy the text or open this page in your browser to download.')}</p>}
            {!wechat && (
              <button type="button" className="btn go" onClick={download}>
                {t('下载文件', 'Download file')}
              </button>
            )}
            <button type="button" className={`btn ${wechat ? 'go' : 'plain'}`} onClick={copy}>
              {t('复制全部文字', 'Copy all text')}
            </button>
          </>
        ) : undefined
      }
    >
      {busy && (
        <p className="waiting" role="status">
          {t('正在准备副本…', 'Preparing your copy…')}
        </p>
      )}
      {error && (
        <div className="block" role="alert">
          <p>{error}</p>
          <button type="button" className="btn go" onClick={() => void go()}>
            {t('重新加载', 'Retry')}
          </button>
        </div>
      )}
      {text && <pre className="copy">{text}</pre>}
    </Page>
  );
}

export function DeletePage() {
  const { app, state, config } = useApp();
  const { go, busy, error } = useAction(() => app.withdraw());
  const booked = state.booking?.status === 'booked' ? state.booking : null;
  return (
    <Page
      title={t('撤回同意并删除', 'Withdraw and delete')}
      back="/me"
      foot={
        <>
          <ErrorText>{error && `${error}${t('。信息还没有删除。', ' Your data has not been deleted.')}`}</ErrorText>
          <button type="button" className="btn stop" aria-disabled={busy} onClick={() => void go()}>
            {busy ? t('正在删除…', 'Deleting…') : t('确定删除，不能恢复', 'Delete permanently')}
          </button>
          <button type="button" className="btn plain" disabled={busy} aria-disabled={busy} onClick={() => goBack('/me')}>
            {t('先不删', 'Keep my data')}
          </button>
        </>
      }
    >
      <p className="big">{t('马上删除：报名信息、对话记录、面试预约，还有这部手机上的记录。', 'This immediately deletes your application, chat, interview and records on this device.')}</p>
      {booked && (
        <p>
          <b>
            {t('', 'This will also cancel your interview at ')}{booked.station.name} {fullSlot(booked.slot_start, Date.now())}{t(' 的面试也会取消。', '.')}
          </b>
        </p>
      )}
      <button type="button" className="link" onClick={() => navigate('/me/copy')}>
        {t('想留底？先下载信息副本', 'Download a copy first')}
      </button>
      {error && <CallButton phone={config.hotline} label={t('删不掉？打电话', 'Need help? Call')} />}
    </Page>
  );
}

export function HumanPage() {
  const { app, state, config } = useApp();
  const [phone, setPhone] = useState('');
  const { go, busy, error } = useAction((value: string) => app.leavePhone(value));
  const home = state.session ? '/chat' : '/';
  const pending = state.messages.some((m) => m.state === 'queued' && ['转人工', 'Talk to staff'].includes(m.text));

  return (
    <Page
      title={t('找人工', 'Talk to a person')}
      back={home}
      foot={
        <>
          <CallButton phone={config.hotline} label={t('打电话', 'Call')} kind="go" />
          <button type="button" className="btn plain" onClick={() => goBack(home)}>
            {state.session && !state.minor ? t('回去接着填', 'Continue application') : t('返回', 'Back')}
          </button>
        </>
      }
    >
      <p>{t('接听时间：', 'Call hours · ')}{config.hotlineHours}</p>
      {state.session && !state.minor && (
        <>
          {state.handoff ? (
            <p className="big" role="status">
              {state.callbackPhone ? t(`已通知专员，会打给 ${state.callbackPhone}。`, `A recruiter will call ${state.callbackPhone}.`) : t('已通知专员。想接到回电，在下面留个手机号。', 'A recruiter has been notified. Leave a number below for a callback.')}
            </p>
          ) : pending ? (
            <p className="big" role="status">
              {state.link === 'down' ? t('还没连上网，连上后自动通知专员。急的话直接打电话。', 'Offline. We’ll notify a recruiter when you reconnect. Call if it’s urgent.') : t('正在通知专员…', 'Contacting a recruiter…')}
            </p>
          ) : (
            <button type="button" className="btn plain" onClick={() => app.requestHuman()}>
              {t('通知专员跟进', 'Notify a recruiter')}
            </button>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void go(phone.replace(/\D/g, '')).then((ok) => ok && setPhone(''));
            }}
          >
            <label className="field">
              {state.callbackPhone ? t('换个回电号码', 'Change callback number') : t('手机号（选填，只用来给你回电）', 'Mobile number (optional, callbacks only)')}
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={13}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <ErrorText>{error}</ErrorText>
            <button type="submit" className="btn plain" aria-disabled={busy || !phone}>
              {busy ? t('正在提交…', 'Submitting…') : t('让专员打给我', 'Request a callback')}
            </button>
          </form>
        </>
      )}
    </Page>
  );
}
