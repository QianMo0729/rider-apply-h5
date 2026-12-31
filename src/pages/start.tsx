import { t } from '../core/locale.ts';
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
    if (!agreed) return setError(t('先勾选上面的「同意」，才能开始。', 'Check the consent box to start.'));
    void go();
  };

  return (
    <Page
      className="consent"
      title={t('填 7 项，约面试', 'Apply in 7 steps')}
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
            <span>{t('我看完了，同意以上内容', 'I’ve read and agree to this notice')}</span>
          </label>
          <ErrorText>{error}</ErrorText>
          <button type="button" className="btn go" aria-disabled={!agreed || busy} onClick={start}>
            {busy ? t('正在开始…', 'Starting…') : t('开始报名', 'Start application')}
          </button>
          <button type="button" className="link" onClick={() => navigate('/declined')}>
            {t('不同意，打电话咨询', 'Decline and call us')}
          </button>
        </>
      }
    >
      <p className="lead">{t('大约 3 分钟。开始前先看这 5 条：', 'About 3 minutes. Read this first.')}</p>
      <dl className="terms">
        {CONSENT_ITEMS.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.text}</dd>
          </div>
        ))}
      </dl>
      <p className="small">
        {t('处理方：', 'By ')}{config.company}{t('。说明版本 ', ' · Notice ')}{CONSENT_VERSION}
      </p>
    </Page>
  );
}

export function DeclinedPage() {
  const { config } = useApp();
  return (
    <Page
      title={t('不同意也没关系', 'You can still call')}
      back="/"
      foot={
        <>
          <CallButton phone={config.hotline} label={t('打电话咨询', 'Call a recruiter')} kind="go" />
          <button type="button" className="btn plain" onClick={() => navigate('/', { replace: true })}>
            {t('回去再看一遍', 'Read the notice again')}
          </button>
        </>
      }
    >
      <p className="big">{t('我们没有收集你的任何信息。', 'We haven’t collected any of your information.')}</p>
      <p>{t('想了解岗位，可以直接打电话问招聘专员。', 'Call a recruiter to ask about the role.')}</p>
      <p>{t('接听时间：', 'Call hours · ')}{config.hotlineHours}</p>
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
      title={withdrawn ? t('已撤回，信息已删除', 'Your data was deleted') : t('登记已失效', 'Session expired')}
      foot={
        <>
          <button type="button" className="btn go" onClick={restart}>
            {t('重新报名', 'Apply again')}
          </button>
          <CallButton phone={config.hotline} label={t('联系人工', 'Talk to a person')} />
        </>
      }
    >
      {withdrawn ? (
        <>
          <p className="big">{t('报名信息、对话、面试预约都已删除，这部手机上的记录也清掉了。', 'Your application, chat and interview have been deleted. We also cleared your records from this device.')}</p>
          {withdrawn.receipt && (
            <p>
              {t('删除回执：', 'Deletion receipt · ')}<strong className="number">{withdrawn.receipt}</strong>
              <br />
              {t('想留底可以截个图。', 'Take a screenshot to keep your receipt.')}
            </p>
          )}
        </>
      ) : (
        <p className="big">{t('可能是太久没用，或者在别处撤回了同意。这部手机上的记录已经清掉，重新报名就行。', 'Your session expired or consent was withdrawn elsewhere. Records on this device have been cleared. You can apply again.')}</p>
      )}
    </Page>
  );
}

export function MinorPage() {
  const { config } = useApp();
  return (
    <Page
      title={t('要满 18 周岁才能报名', 'Applicants must be 18+')}
      foot={
        <>
          <button type="button" className="btn go" onClick={() => navigate('/me/delete')}>
            {t('现在就删除我的信息', 'Delete my data now')}
          </button>
          <CallButton phone={config.hotline} label={t('打电话', 'Call')} />
        </>
      }
    >
      <p className="big">{t('这次不能继续了，谢谢你来了解。', 'Thanks for your interest. You can’t continue this application.')}</p>
      <p>{t('你填的信息会在 24 小时内自动删除，也可以现在就删。', 'Your data will be deleted within 24 hours. You can also delete it now.')}</p>
      <p>{t('出生年月填错了？删除后重新报名就行。', 'Wrong birth date? Delete the application and start over.')}</p>
    </Page>
  );
}
