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
          <p>站点没加载出来。</p>
          <button type="button" className="btn plain" onClick={() => void retry()}>
            重新加载
          </button>
        </div>
      );
    }
    return (
      <p className="waiting" role="status">
        正在找附近的站点…
      </p>
    );
  }
  if (!data.stations.length) {
    return (
      <div className="block">
        <p>「{data.origin_text}」附近暂时没有招人的站点。</p>
        <button type="button" className="btn plain" onClick={() => navigate('/me/edit/area_text')}>
          换个区域
        </button>
        <button type="button" className="btn plain" onClick={() => navigate('/human')}>
          问问人工
        </button>
      </div>
    );
  }
  return (
    <section className="stations" aria-label="推荐站点">
      <p className="small">距离按你填的「{data.origin_text}」估算</p>
      {data.stations.slice(0, limit).map((s) => (
        <StationRow key={s.id} s={s} />
      ))}
      {limit && data.stations.length > limit && (
        <button type="button" className="btn plain" onClick={() => navigate('/stations')}>
          看全部 {data.stations.length} 个站点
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
        <b>{distanceText(s.distance_m)}</b>，在招 <b>{s.open_quota}</b> 人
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
            更多时间
          </button>
        ) : (
          <p>暂时约满了</p>
        )}
      </div>
    </article>
  );
}

export function StationsPage() {
  return (
    <Page title="选个站点" back="/chat">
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
    if (!slot) return setError('先选一个时间。');
    if (await go(slot)) goTo('/booking');
  };

  if (!station) {
    return (
      <Page title="选时间" back="/stations">
        {status === 'loading' || status === 'idle' ? (
          <p className="waiting" role="status">
            正在加载可约时间…
          </p>
        ) : (
          <div className="block" role="alert">
            <p>{status === 'error' ? '时间没加载出来。' : '没有找到这个站点。'}</p>
            <button type="button" className="btn go" onClick={() => void retry()}>
              重新加载
            </button>
            <button type="button" className="btn plain" onClick={() => navigate('/stations', { replace: true })}>
              看其他站点
            </button>
          </div>
        )}
      </Page>
    );
  }

  return (
    <Page
      title={moving ? '改时间' : '选时间'}
      back="/chat"
      stick
      foot={
        <>
          <ErrorText>{error}</ErrorText>
          <button type="button" className="btn go" aria-disabled={!slot || busy} onClick={() => void confirm()}>
            {busy ? '正在提交…' : slot ? `${moving ? '改到' : '约'} ${fullSlot(slot, now)}` : '先选一个时间'}
          </button>
        </>
      }
    >
      <h2>{station.name}</h2>
      <p>
        <b>{distanceText(station.distance_m)}</b>，在招 <b>{station.open_quota}</b> 人。{station.address}
      </p>
      {moving && (
        <p>
          现在约的是 {moving.station.name}，{fullSlot(moving.slot_start, now)}
        </p>
      )}
      {!station.slots.some((s) => s.remaining > 0) && <p className="big">这个站点暂时约满了，换一个站点看看。</p>}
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
                <span className="number">{clock(s.slot_start)}</span> <small>{s.remaining ? `剩 ${s.remaining} 位` : '已满'}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      <button type="button" className="link" onClick={() => navigate('/stations')}>
        换个站点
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
      <Page title="面试安排" up="/chat">
        <p className="big">还没有预约面试。</p>
        <button type="button" className="btn go" onClick={() => navigate('/chat')}>
          回去继续
        </button>
      </Page>
    );
  }

  if (b.status !== 'booked') {
    return (
      <Page
        title={b.status === 'cancelled' ? '面试已取消' : '面试已结束'}
        up="/chat"
        foot={
          <button type="button" className="btn go" onClick={() => navigate('/stations')}>
            重新约一个
          </button>
        }
      >
        <p className="big">
          {b.station.name}，{fullSlot(b.slot_start, Date.now())}
        </p>
        <p>{b.status === 'cancelled' ? '这次面试不用去了。报名信息还在，随时可以重新约。' : '想再约一次，可以重新选时间。'}</p>
      </Page>
    );
  }

  return (
    <Page
      title="面试约好了"
      up="/chat"
      foot={
        asking ? (
          <>
            <p className="big">取消 {fullSlot(b.slot_start, Date.now())} 的面试？</p>
            <ErrorText>{error}</ErrorText>
            <button
              type="button"
              className="btn stop"
              aria-disabled={busy}
              onClick={() => void go().then((ok) => ok && setAsking(false))}
            >
              {busy ? '正在取消…' : '确定取消'}
            </button>
            <button type="button" className="btn plain" onClick={() => setAsking(false)}>
              不取消
            </button>
          </>
        ) : (
          <>
            <a className="btn go" href={mapLink(config.mapUrl, b.station)} target="_blank" rel="noreferrer">
              <Icon name="map" />
              导航去站点
            </a>
            <div className="pair">
              <button type="button" className="btn plain" onClick={() => navigate(`/book/${b.station_id}`)}>
                改时间
              </button>
              <button type="button" className="btn plain" onClick={() => setAsking(true)}>
                取消面试
              </button>
            </div>
          </>
        )
      }
    >
      <section className="sign" aria-label="面试时间和地点">
        <p>{[relativeDay(b.slot_start, Date.now()), dateText(b.slot_start), weekText(b.slot_start)].filter(Boolean).join(' ')}</p>
        <p className="sign-time">{clock(b.slot_start)}</p>
        <p className="sign-to">
          {b.station.name} <small>{distanceText(b.distance_m)}</small>
        </p>
        <p>{b.address}</p>
      </section>
      <CallButton phone={b.manager_virtual_phone} label="打给站长" />
      <p className="small">这是虚拟号，双方都看不到对方的真实号码。</p>
      <h2>到站须知</h2>
      <ol className="steps">
        {b.arrival_notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ol>
      <button
        type="button"
        className="link"
        onClick={() =>
          void copyText(`${b.station.name} ${b.address}`).then((ok) => setCopied(ok ? '地址已复制' : '没复制上，请长按地址'))
        }
      >
        地图打不开？复制地址
      </button>
      {copied && <p role="status">{copied}</p>}
    </Page>
  );
}
