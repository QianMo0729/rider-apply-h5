import { renderToString } from 'react-dom/server';
import { App } from './app.tsx';
import { createApi } from './core/api.ts';
import { RiderApp } from './core/app.ts';
import type { Config } from './core/types.ts';

/** Build-time only: puts the consent page into index.html so it paints before any script arrives. */
export function prerender(config: Config): string {
  const app = new RiderApp({ api: createApi, storage: null, uuid: () => '', purge: async () => {} });
  return renderToString(<App app={app} config={config} />);
}
