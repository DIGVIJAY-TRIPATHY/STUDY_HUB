import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { env } from '@/config/env';
import { http } from '@/lib/http';
import '@/styles/global.css';

async function bootstrap() {
  if (env.demoMode) {
    // Demo mode: answer every API call in the browser. Loaded lazily so it never
    // ships in the main bundle of a production build.
    const { installDemoServer } = await import('@/demo/server');
    installDemoServer(http, { latencyMs: env.demoLatencyMs });
  }
  const { default: App } = await import('./App');
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap().catch((err) => {
  console.error('[bootstrap]', err);
  document.getElementById('root').textContent = 'StudyHub failed to start. Please reload the page.';
});
