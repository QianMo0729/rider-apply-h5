import { t } from './core/locale.ts';
import { Component, useEffect, type ReactNode } from 'react';
import type { RiderApp } from './core/app.ts';
import type { Config } from './core/types.ts';
import { ChatPage } from './pages/chat.tsx';
import { CopyPage, DeletePage, EditPage, HumanPage, MePage } from './pages/me.tsx';
import { ConsentPage, DeclinedPage, EndedPage, MinorPage } from './pages/start.tsx';
import { BookingPage, BookPage, StationsPage } from './pages/stations.tsx';
import { navigate, useRoute } from './router.ts';
import { AppContext, useApp } from './ui.tsx';

export function App({ app, config }: { app: RiderApp; config: Config }) {
  return (
    <AppContext value={{ app, config }}>
      <CrashGuard>
        <Screens />
      </CrashGuard>
    </AppContext>
  );
}

function Screens() {
  const { state } = useApp();
  const { path, parts, query } = useRoute();
  const [section, second, third] = parts;
  const open = !state.session && (section === 'declined' || section === 'human');
  const home = state.session ? '/chat' : '/';
  const known = ['chat', 'stations', 'book', 'booking', 'me', 'human'].includes(section ?? '');
  const allowed = state.session ? known : open || path === '/';

  // Pages that need a session fall back to consent; the consent page gives way once a session exists.
  useEffect(() => {
    if (!allowed && !state.ended) navigate(home, { replace: true });
  }, [allowed, home, state.ended]);

  if (state.ended && section !== 'human') return <EndedPage />;
  if (!state.session) {
    if (section === 'declined') return <DeclinedPage />;
    if (section === 'human') return <HumanPage />;
    return <ConsentPage />;
  }
  if (state.minor && section !== 'human' && path !== '/me/delete') return <MinorPage />;
  switch (section) {
    case 'stations':
      return <StationsPage />;
    case 'book':
      return <BookPage key={second} stationId={second ?? ''} at={query.get('at')} />;
    case 'booking':
      return <BookingPage />;
    case 'human':
      return <HumanPage />;
    case 'me':
      if (second === 'edit') return <EditPage key={third} fieldKey={third ?? ''} />;
      if (second === 'copy') return <CopyPage />;
      if (second === 'delete') return <DeletePage />;
      return <MePage />;
    default:
      return <ChatPage />;
  }
}

/** The AI notice lives outside React in index.html, so it stays visible even if this is showing. */
class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page">
        <main className="body">
          <h1>{t('页面出错了', 'Something went wrong')}</h1>
          <p className="big">{t('已填的内容还在，刷新一下就能继续。', 'Your answers are saved. Refresh to continue.')}</p>
          <button type="button" className="btn go" onClick={() => window.location.reload()}>
            {t('刷新页面', 'Refresh')}
          </button>
        </main>
      </div>
    );
  }
}
