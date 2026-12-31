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
    <Page title="我的信息" back="/chat">
      {error && (
        <div className="block" role="alert">
          <p>没连上网，下面是上次的内容。</p>
          <button type="button" className="btn plain" aria-disabled={busy} onClick={() => void go()}>
            重新加载
          </button>
        </div>
      )}
      <dl className="rows">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <dt>{f.label}</dt>
            <dd>{value.get(f.key) ?? '还没填'}</dd>
            {value.has(f.key) ? (
              <button type="button" aria-label={`更正${f.label}`} onClick={() => navigate(`/me/edit/${f.key}`)}>
                更正
              </button>
            ) : (
              <button type="button" aria-label={`去填${f.label}`} onClick={() => navigate('/chat')}>
                去填
              </button>
            )}
          </div>
        ))}
        <div>
          <dt>回电号码</dt>
          <dd>{state.callbackPhone ?? '没留（选填）'}</dd>
          <button type="button" aria-label="填写或更正回电号码" onClick={() => navigate('/human')}>
            {state.callbackPhone ? '更正' : '去填'}
          </button>
        </div>
        <div>
          <dt>面试</dt>
          <dd>{booked ? `${booked.station.name}，${fullSlot(booked.slot_start, Date.now())}` : '还没约'}</dd>
          <button
            type="button"
            aria-label={booked ? '查看面试安排' : '去约面试'}
            onClick={() => navigate(booked ? '/booking' : '/chat')}
          >
            {booked ? '查看' : '去约'}
          </button>
        </div>
      </dl>
      {state.session && (
        <p className="small">
          你在 {dateTimeText(state.session.consentAt)} 同意了告知内容（版本 {state.session.consentVersion}）。
          {record && `信息保存到 ${dateTimeText(record.candidate.retention_until)}。`}
        </p>
      )}
      <div className="stack">
        <button type="button" className="btn plain" onClick={() => navigate('/me/copy')}>
          下载信息副本
        </button>
        <button type="button" className="btn plain" onClick={() => navigate('/human')}>
          联系人工
        </button>
        <button type="button" className="btn danger" onClick={() => navigate('/me/delete')}>
          撤回同意并删除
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
      <Page title="没有这一项" back="/me">
        <p>请返回重新选择。</p>
      </Page>
    );
  }
  return (
    <Page title={`更正${field.label}`} back="/me">
      <p>
        现在填的是：<b>{current ?? '还没填'}</b>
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
          submitLabel="保存"
          busy={busy}
          onPick={(y, m) => void save({ birth_ym: `${y}-${m.padStart(2, '0')}` })}
        />
      )}
      {(!field.options || field.key === 'start_text' || field.key === 'experience_text') && field.key !== 'birth_ym' && (
        <TextEdit
          field={field}
          busy={busy}
          onEmpty={() => setError('还没写内容。')}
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
        {props.field.options ? '或者自己写' : `新的${props.field.label}`}
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={30} autoComplete="off" enterKeyHint="done" />
      </label>
      <button type="submit" className="btn go" aria-disabled={props.busy || !text.trim()}>
        {props.busy ? '正在保存…' : '保存'}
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
    void copyText(text).then((ok) => setStatus(ok ? '已复制，可以粘贴到聊天或备忘录里。' : '没复制上，请长按文字复制。'));
  const download = () => {
    downloadText('我的报名信息.txt', text);
    setStatus('手机问要不要下载，就点「下载」。文件里有完整姓名和对话，请保管好。');
  };

  return (
    <Page
      title="我的信息副本"
      back="/me"
      foot={
        text ? (
          <>
            {status && <p role="status">{status}</p>}
            {wechat && <p className="small">微信里存不了文件。可以复制文字，或点右上角用浏览器打开再下载。</p>}
            {!wechat && (
              <button type="button" className="btn go" onClick={download}>
                下载文件
              </button>
            )}
            <button type="button" className={`btn ${wechat ? 'go' : 'plain'}`} onClick={copy}>
              复制全部文字
            </button>
          </>
        ) : undefined
      }
    >
      {busy && (
        <p className="waiting" role="status">
          正在准备副本…
        </p>
      )}
      {error && (
        <div className="block" role="alert">
          <p>{error}</p>
          <button type="button" className="btn go" onClick={() => void go()}>
            重新加载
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
      title="撤回同意并删除"
      back="/me"
      foot={
        <>
          <ErrorText>{error && `${error}。信息还没有删除。`}</ErrorText>
          <button type="button" className="btn stop" aria-disabled={busy} onClick={() => void go()}>
            {busy ? '正在删除…' : '确定删除，不能恢复'}
          </button>
          <button type="button" className="btn plain" onClick={() => goBack('/me')}>
            先不删
          </button>
        </>
      }
    >
      <p className="big">马上删除：报名信息、对话记录、面试预约，还有这部手机上的记录。</p>
      {booked && (
        <p>
          <b>
            {booked.station.name} {fullSlot(booked.slot_start, Date.now())} 的面试也会取消。
          </b>
        </p>
      )}
      <button type="button" className="link" onClick={() => navigate('/me/copy')}>
        想留底？先下载信息副本
      </button>
      {error && <CallButton phone={config.hotline} label="删不掉？打电话" />}
    </Page>
  );
}

export function HumanPage() {
  const { app, state, config } = useApp();
  const [phone, setPhone] = useState('');
  const { go, busy, error } = useAction((value: string) => app.leavePhone(value));
  const home = state.session ? '/chat' : '/';
  const pending = state.messages.some((m) => m.state === 'queued' && m.text === '转人工');

  return (
    <Page
      title="找人工"
      back={home}
      foot={
        <>
          <CallButton phone={config.hotline} label="打电话" kind="go" />
          <button type="button" className="btn plain" onClick={() => goBack(home)}>
            {state.session && !state.minor ? '回去接着填' : '返回'}
          </button>
        </>
      }
    >
      <p>接听时间：{config.hotlineHours}</p>
      {state.session && !state.minor && (
        <>
          {state.handoff ? (
            <p className="big" role="status">
              {state.callbackPhone ? `已通知专员，会打给 ${state.callbackPhone}。` : '已通知专员。想接到回电，在下面留个手机号。'}
            </p>
          ) : pending ? (
            <p className="big" role="status">
              {state.link === 'down' ? '还没连上网，连上后自动通知专员。急的话直接打电话。' : '正在通知专员…'}
            </p>
          ) : (
            <button type="button" className="btn plain" onClick={() => app.requestHuman()}>
              通知专员跟进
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
              {state.callbackPhone ? '换个回电号码' : '手机号（选填，只用来给你回电）'}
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
              {busy ? '正在提交…' : '让专员打给我'}
            </button>
          </form>
        </>
      )}
    </Page>
  );
}
