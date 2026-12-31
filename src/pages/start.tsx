import { useState } from 'react';
import { CONSENT_ITEMS, CONSENT_VERSION } from '../core/consent.ts';
import { readChannel } from '../core/text.ts';
import { navigate } from '../router.ts';
import { CallButton, ErrorText, Icon, Page, useAction, useApp } from '../ui.tsx';

export function ConsentPage() {
  const { app, config } = useApp();
  const [agreed, setAgreed] = useState(false);
  const { go, busy, error, setError } = useAction(() => app.start(readChannel(window.location.search)));

  const start = () => {
    if (!agreed) return setError('先勾选上面的「同意」，才能开始。');
    void go();
  };

  return (
    <Page
      className="consent"
      title="填 7 项，约面试"
      foot={
        <>
          <label className={`agree ${error && !agreed ? 'missing' : ''}`}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                setError('');
              }}
            />
            <span className="box">
              <Icon name="check" />
            </span>
            <span>我看完了，同意以上内容</span>
          </label>
          <ErrorText>{error}</ErrorText>
          <button type="button" className="btn go" aria-disabled={!agreed || busy} onClick={start}>
            {busy ? '正在开始…' : '开始报名'}
          </button>
          <button type="button" className="link" onClick={() => navigate('/declined')}>
            不同意，打电话咨询
          </button>
        </>
      }
    >
      <p className="lead">大约 3 分钟。开始前先看这 5 条：</p>
      <dl className="terms">
        {CONSENT_ITEMS.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.text}</dd>
          </div>
        ))}
      </dl>
      <p className="small">
        处理方：{config.company}。说明版本 {CONSENT_VERSION}
      </p>
    </Page>
  );
}

export function DeclinedPage() {
  const { config } = useApp();
  return (
    <Page
      title="不同意也没关系"
      back="/"
      foot={
        <>
          <CallButton phone={config.hotline} label="打电话咨询" kind="go" />
          <button type="button" className="btn plain" onClick={() => navigate('/', { replace: true })}>
            回去再看一遍
          </button>
        </>
      }
    >
      <p className="big">我们没有收集你的任何信息。</p>
      <p>想了解岗位，可以直接打电话问招聘专员。</p>
      <p>接听时间：{config.hotlineHours}</p>
    </Page>
  );
}

/** Shown after the data is gone: consent withdrawn here, or the session ended elsewhere. */
export function EndedPage() {
  const { app, state, config } = useApp();
  const withdrawn = state.ended?.kind === 'withdrawn' ? state.ended : null;
  const restart = () => {
    app.dismissEnded();
    navigate('/', { replace: true });
  };
  return (
    <Page
      title={withdrawn ? '已撤回，信息已删除' : '登记已失效'}
      foot={
        <>
          <button type="button" className="btn go" onClick={restart}>
            重新报名
          </button>
          <CallButton phone={config.hotline} label="联系人工" />
        </>
      }
    >
      {withdrawn ? (
        <>
          <p className="big">报名信息、对话、面试预约都已删除，这部手机上的记录也清掉了。</p>
          {withdrawn.receipt && (
            <p>
              删除回执：<strong className="number">{withdrawn.receipt}</strong>
              <br />
              想留底可以截个图。
            </p>
          )}
        </>
      ) : (
        <p className="big">可能是太久没用，或者在别处撤回了同意。这部手机上的记录已经清掉，重新报名就行。</p>
      )}
    </Page>
  );
}

export function MinorPage() {
  const { config } = useApp();
  return (
    <Page
      title="要满 18 周岁才能报名"
      foot={
        <>
          <button type="button" className="btn go" onClick={() => navigate('/me/delete')}>
            现在就删除我的信息
          </button>
          <CallButton phone={config.hotline} label="打电话" />
        </>
      }
    >
      <p className="big">这次不能继续了，谢谢你来了解。</p>
      <p>你填的信息会在 24 小时内自动删除，也可以现在就删。</p>
      <p>出生年月填错了？删除后重新报名就行。</p>
    </Page>
  );
}
