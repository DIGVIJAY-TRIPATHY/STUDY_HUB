/**
 * Typed access to build-time environment variables.
 * Vite inlines import.meta.env.VITE_* at build time; nothing here is secret.
 */
const raw = import.meta.env;

const bool = (v, fallback = false) => (v === undefined || v === '' ? fallback : String(v).toLowerCase() === 'true');
const int = (v, fallback) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const env = Object.freeze({
  appName: raw.VITE_APP_NAME || 'StudyHub',
  institutionName: raw.VITE_INSTITUTION_NAME || 'Your institution',
  demoMode: bool(raw.VITE_DEMO_MODE),
  demoLatencyMs: int(raw.VITE_DEMO_LATENCY_MS, 300),
  apiBaseUrl: (raw.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, ''),
  googleClientId: raw.VITE_GOOGLE_CLIENT_ID || '',
  isDev: Boolean(raw.DEV),
});

if (!env.demoMode && !env.googleClientId && !env.isDev) {
  // Fail loudly in production builds that cannot sign anyone in.
  console.error('[env] VITE_GOOGLE_CLIENT_ID is required when VITE_DEMO_MODE=false');
}
