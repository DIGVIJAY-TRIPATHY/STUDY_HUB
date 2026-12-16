import { AxiosError, AxiosHeaders } from 'axios';
import { DemoApiError } from './core';
import { getDb, session } from './db';
import { match } from './router';
import './handlers';

/**
 * Installs the demo server as the axios adapter. Every request made through `http`
 * is answered here with the same envelope and status codes as the Express API,
 * so interceptors, error handling and refresh logic run exactly as in production.
 */
export function installDemoServer(http, { latencyMs = 300 } = {}) {
  getDb(); // seed on first run
  http.defaults.adapter = (config) => handle(config, latencyMs);
  if (typeof window !== 'undefined') {
    console.info('%c[StudyHub] Demo mode — API calls are served in the browser.', 'color:#8A4B00;font-weight:600');
  }
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function parseUrl(config) {
  const base = config.baseURL ?? '';
  const full = /^https?:\/\//.test(config.url) ? config.url : `${base}${config.url}`;
  const u = new URL(full, window.location.origin);
  const basePath = new URL(base || '/', window.location.origin).pathname.replace(/\/+$/, '');
  const pathname = u.pathname.startsWith(basePath) ? u.pathname.slice(basePath.length) || '/' : u.pathname;
  const query = Object.fromEntries(u.searchParams.entries());
  Object.entries(config.params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') query[k] = String(v);
  });
  return { pathname, query };
}

function parseBody(data) {
  if (!data) return { body: {}, files: [] };
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const body = {};
    const files = [];
    data.forEach((value, key) => {
      if (typeof File !== 'undefined' && value instanceof File) files.push({ field: key, file: value });
      else body[key] = value;
    });
    return { body, files };
  }
  if (typeof data === 'string') {
    try {
      return { body: JSON.parse(data), files: [] };
    } catch {
      return { body: {}, files: [] };
    }
  }
  return { body: data, files: [] };
}

async function handle(config, latencyMs) {
  const method = (config.method ?? 'get').toUpperCase();
  const { pathname, query } = parseUrl(config);
  const { body, files } = parseBody(config.data);

  // Simulated upload progress for multipart requests.
  if (files.length && config.onUploadProgress) {
    const total = files.reduce((n, f) => n + f.file.size, 0) || 1;
    for (let p = 1; p <= 4; p += 1) {
      await delay(Math.max(80, latencyMs / 2));
      config.onUploadProgress({ loaded: (total * p) / 4, total, progress: p / 4 });
    }
  } else {
    await delay(latencyMs * (0.6 + Math.random() * 0.8));
  }

  let status;
  let payload;
  try {
    const { handler, params, methodMismatch } = match(method, pathname);
    if (!handler) throw new DemoApiError(methodMismatch ? 405 : 404, methodMismatch ? 'Method not allowed' : `Route ${method} ${pathname} not found`);
    const db = getDb();
    const userId = session.get();
    const user = userId ? db.users.find((u) => u._id === userId) ?? null : null;
    const result = await handler({ db, user, params, query, body, files, method });
    status = result.statusCode;
    payload = { statusCode: status, data: result.data ?? null, message: result.message, success: status < 400 };
  } catch (err) {
    if (err instanceof DemoApiError) {
      status = err.statusCode;
      payload = { statusCode: status, data: null, message: err.message, errors: err.errors ?? [], success: false };
    } else {
      console.error('[demo-server]', err);
      status = 500;
      payload = { statusCode: 500, data: null, message: 'Internal server error', errors: [], success: false };
    }
  }

  const headers = new AxiosHeaders({ 'content-type': 'application/json', 'x-request-id': `demo-${Date.now().toString(36)}` });
  const response = { data: payload, status, statusText: String(status), headers, config, request: {} };
  const validateStatus = config.validateStatus ?? ((s) => s >= 200 && s < 300);
  if (validateStatus(status)) return response;
  throw new AxiosError(
    payload.message,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    response.request,
    response,
  );
}
