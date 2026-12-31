import { t } from '../core/locale.ts';
import { useEffect, useState } from 'react';
import { distanceText, mapLink } from '../core/text.ts';
import { clock, dateText, fullSlot, groupByDay, relativeDay, shortSlot, weekText } from '../core/time.ts';
import type { StationOption } from '../core/types.ts';
import { copyText } from '../browser.ts';
import { goTo, navigate } from '../router.ts';
import { CallButton, ErrorText, Icon, Page, useAction, useApp } from '../ui.tsx';

function useStations() {
  const { app, state } = useApp();
  useEffect(() => {
    if (state.stations.status === 'idle') void app.loadStations();
  }, [state.stations.status]);
  return { ...state.stations, retry: app.loadStations };
}

export function StationList({ limit }: { limit?: number }) {
  const { status, data, retry } = useStations();
  if (!data) {
    if (status === 'error') {
      return (
        <div className="block" role="alert">
          <p>{t('站点没加载出来。', 'Stations couldn’t load.')}</p>
          <button type="button" className="btn plain" onClick={() => void retry()}>
            {t('重新加载', 'Retry')}
          </button>
        </div>
      );
    }
    return (
      <p className="waiting" role="status">
        {t('正在找附近的站点…', 'Finding nearby stations…')}
      </p>
    );
  }
  if (!data.stations.length) {
    return (
      <div className="block">
        <p>{t(`「${data.origin_text}」附近暂时没有招人的站点。`, `No stations near ${data.origin_text} are hiring right now.`)}</p>
        <button type="button" className="btn plain" onClick={() => navigate('/me/edit/area_text')}>
          {t('换个区域', 'Change area')}
        </button>
        <button type="button" className="btn plain" onClick={() => navigate('/human')}>
          {t('问问人工', 'Ask a recruiter')}
        </button>
      </div>
    );
  }
  return (
    <section className="stations" aria-label={t('推荐站点', 'Recommended stations')}>
      <p className="small">{t(`距离按你填的「${data.origin_text}」估算`, `Estimated distances from ${data.origin_text}`)}</p>
      {data.stations.slice(0, limit).map((s) => (
        <StationRow key={s.id} s={s} />
      ))}
      {limit && data.stations.length > limit && (
        <button type="button" className="btn plain" onClick={() => navigate('/stations')}>
          {t(`看全部 ${data.stations.length} 个站点`, `View all ${data.stations.length} stations`)}
        </button>
      )}
    </section>
  );
}

function StationRow({ s }: { s: StationOption }) {
  const open = s.slots.filter((x) => x.remaining > 0);
  return (
    <article className="station">
      <h2>{s.name}</h2>
      <p>
        <b>{distanceText(s.distance_m)}</b>{t('，在招 ', ' · ')}<b>{s.open_quota}</b>{t(' 人', ' openings')}
      </p>
      <div className="quick times">
        {open.slice(0, 2).map((x) => (
          <button
            type="button"
            key={x.slot_start}
            onClick={() => navigate(`/book/${s.id}?at=${encodeURIComponent(x.slot_start)}`)}
          >
            {shortSlot(x.slot_start, Date.now())}
          </button>
        ))}
        {open.length ? (
          <button type="button" onClick={() => navigate(`/book/${s.id}`)}>
            {t('更多时间', 'More times')}
          </button>
        ) : (
          <p>{t('暂时约满了', 'Fully booked')}</p>
        )}
      </div>
    </article>
  );
}

export function StationsPage() {
  return (
    <Page title={t('选个站点', 'Choose a station')} back="/chat">
      <StationList />
    </Page>
  );
}

export function BookPage({ stationId, at }: { stationId: string; at: string | null }) {
  const { app, state } = useApp();
  const { status, data, retry } = useStations();
  const [picked, setPicked] = useState(at);
  const { go, busy, error, setError } = useAction((slot: string) => app.reserve(stationId, slot));
  const moving = state.booking?.status === 'booked' ? state.booking : null;
  const station = data?.stations.find((s) => s.id === stationId);
  const now = Date.now();
  const slot = station?.slots.find((s) => s.slot_start === picked && s.remaining > 0)?.slot_start;

  const confirm = async () => {
    if (!slot) return setError(t('先选一个时间。', 'Choose a time first.'));
    if (await go(slot)) goTo('/booking');
  };

  if (!station) {
    return (
      <Page title={t('选时间', 'Choose a time')} back="/stations">
        {status === 'loading' || status === 'idle' ? (
          <p className="waiting" role="status">
            {t('正在加载可约时间…', 'Finding available times…')}
          </p>
        ) : (
          <div className="block" role="alert">
            <p>{status === 'error' ? t('时间没加载出来。', 'Times couldn’t load.') : t('没有找到这个站点。', 'Station not found.')}</p>
            <button type="button" className="btn go" onClick={() => void retry()}>
              {t('重新加载', 'Retry')}
            </button>
            <button type="button" className="btn plain" onClick={() => navigate('/stations', { replace: true })}>
              {t('看其他站点', 'Other stations')}
            </button>
          </div>
        )}
      </Page>
    );
  }

  return (
    <Page
      title={moving ? t('改时间', 'Reschedule') : t('选时间', 'Choose a time')}
      back="/chat"
      stick
      foot={
        <>
          <ErrorText>{error}</ErrorText>
          <button type="button" className="btn go" aria-disabled={!slot || busy} onClick={() => void confirm()}>
            {busy ? t('正在提交…', 'Submitting…') : slot ? `${moving ? t('改到', 'Move to') : t('约', 'Book')} ${fullSlot(slot, now)}` : t('先选一个时间', 'Choose a time first')}
          </button>
        </>
      }
    >
      <h2>{station.name}</h2>
      <p>
        <b>{distanceText(station.distance_m)}</b>{t('，在招 ', ' · ')}<b>{station.open_quota}</b>{t(' 人。', ' openings · ')}{station.address}
      </p>
      {moving && (
        <p>
          {t('现在约的是 ', 'Current interview · ')}{moving.station.name}{t('，', ', ')}{fullSlot(moving.slot_start, now)}
        </p>
      )}
      {!station.slots.some((s) => s.remaining > 0) && <p className="big">{t('这个站点暂时约满了，换一个站点看看。', 'This station is full. Try another station.')}</p>}
      {groupByDay(station.slots).map(({ day, slots }) => (
        <section className="day" key={day}>
          <h3>
            {[relativeDay(day, now), dateText(day), weekText(day)].filter(Boolean).join(' ')}
          </h3>
          <div className="quick slots">
            {slots.map((s) => (
              <button
                type="button"
                key={s.slot_start}
                aria-pressed={s.slot_start === slot}
                disabled={!s.remaining}
                onClick={() => {
                  setPicked(s.slot_start);
                  setError('');
                }}
              >
                <span className="number">{clock(s.slot_start)}</span> <small>{s.remaining ? t(`剩 ${s.remaining} 位`, `${s.remaining} left`) : t('已满', 'Full')}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      <button type="button" className="link" onClick={() => navigate('/stations')}>
        {t('换个站点', 'Change station')}
      </button>
    </Page>
  );
}

export function BookingPage() {
  const { app, state, config } = useApp();
  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState('');
  const { go, busy, error } = useAction(() => app.cancelBooking());
  const b = state.booking;
  useEffect(() => void app.refresh().catch(() => {}), []);

  if (!b) {
    return (
      <Page title={t('面试安排', 'Interview details')} up="/chat">
        <p className="big">{t('还没有预约面试。', 'You haven’t booked an interview yet.')}</p>
        <button type="button" className="btn go" onClick={() => navigate('/chat')}>
          {t('回去继续', 'Continue')}
        </button>
      </Page>
    );
  }

  if (b.status !== 'booked') {
    return (
      <Page
        title={b.status === 'cancelled' ? t('面试已取消', 'Interview cancelled') : t('面试已结束', 'Interview ended')}
        up="/chat"
        foot={
          <button type="button" className="btn go" onClick={() => navigate('/stations')}>
            {t('重新约一个', 'Book again')}
          </button>
        }
      >
        <p className="big">
          {b.station.name}{t('，', ', ')}{fullSlot(b.slot_start, Date.now())}
        </p>
        <p>{b.status === 'cancelled' ? t('这次面试不用去了。报名信息还在，随时可以重新约。', 'You don’t need to attend. Your application is saved. Book again at any time.') : t('想再约一次，可以重新选时间。', 'Choose another time to book again.')}</p>
      </Page>
    );
  }

  return (
    <Page
      title={t('面试约好了', 'Interview booked')}
      up="/chat"
      foot={
        asking ? (
          <>
            <p className="big">{t('取消 ', 'Cancel the interview on ')}{fullSlot(b.slot_start, Date.now())}{t(' 的面试？', '?')}</p>
            <ErrorText>{error}</ErrorText>
            <button
              type="button"
              className="btn stop"
              aria-disabled={busy}
              onClick={() => void go().then((ok) => ok && setAsking(false))}
            >
              {busy ? t('正在取消…', 'Cancelling…') : t('确定取消', 'Yes, cancel')}
            </button>
            <button type="button" className="btn plain" disabled={busy} aria-disabled={busy} onClick={() => setAsking(false)}>
              {t('不取消', 'Keep interview')}
            </button>
          </>
        ) : (
          <>
            <a className="btn go" href={mapLink(config.mapUrl, b.station)} target="_blank" rel="noreferrer">
              <Icon name="map" />
              {t('导航去站点', 'Get directions')}
            </a>
            <div className="pair">
              <button type="button" className="btn plain" onClick={() => navigate(`/book/${b.station_id}`)}>
                {t('改时间', 'Reschedule')}
              </button>
              <button type="button" className="btn plain" onClick={() => setAsking(true)}>
                {t('取消面试', 'Cancel interview')}
              </button>
            </div>
          </>
        )
      }
    >
      <section className="sign" aria-label={t('面试时间和地点', 'Interview time and place')}>
        <p>{[relativeDay(b.slot_start, Date.now()), dateText(b.slot_start), weekText(b.slot_start)].filter(Boolean).join(' ')}</p>
        <p className="sign-time">{clock(b.slot_start)}</p>
        <p className="sign-to">
          {b.station.name} <small>{distanceText(b.distance_m)}</small>
        </p>
        <p>{b.address}</p>
      </section>
      <CallButton phone={b.manager_virtual_phone} label={t('打给站长', 'Call station manager')} />
      <p className="small">{t('这是虚拟号，双方都看不到对方的真实号码。', 'This relay number keeps both phone numbers private.')}</p>
      <h2>{t('到站须知', 'Before you arrive')}</h2>
      <ol className="steps">
        {b.arrival_notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ol>
      <button
        type="button"
        className="link"
        onClick={() =>
          void copyText(`${b.station.name} ${b.address}`).then((ok) => setCopied(ok ? t('地址已复制', 'Address copied') : t('没复制上，请长按地址', 'Press and hold the address to copy it.')))
        }
      >
        {t('地图打不开？复制地址', 'Copy address')}
      </button>
      {copied && <p role="status">{copied}</p>}
    </Page>
  );
}
