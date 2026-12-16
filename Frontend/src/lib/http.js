import axios from 'axios';
import { env } from '@/config/env';
import { ApiError, toApiError } from './apiError';

/**
 * Single axios instance for the Express API.
 *
 * Contract (backend, Hitesh-style):
 *   success → { statusCode, data, message, success: true }
 *   failure → { statusCode, data: null, message, errors: [], success: false }
 *
 * Auth: accessToken / refreshToken are httpOnly cookies set by the server.
 * On 401 we call POST /auth/refresh-token once (single-flight) and replay the request.
 * In demo mode, src/demo installs an in-browser adapter on this same instance.
 */
export const http = axios.create({
  baseURL: env.apiBaseUrl,
  withCredentials: true,
  timeout: 30_000,
  headers: { Accept: 'application/json' },
});

const NO_REFRESH = ['/auth/google', '/auth/refresh-token', '/auth/logout'];
let refreshing = null;

function refreshSession() {
  if (!refreshing) {
    refreshing = http
      .post('/auth/refresh-token', null, { _skipRefresh: true })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const url = original?.url ?? '';

    if (
      status === 401 &&
      original &&
      !original._retry &&
      !original._skipRefresh &&
      !NO_REFRESH.some((p) => url.startsWith(p))
    ) {
      original._retry = true;
      try {
        await refreshSession();
        return http(original);
      } catch {
        window.dispatchEvent(new CustomEvent('studyhub:session-expired'));
      }
    }
    return Promise.reject(toApiError(error));
  },
);

/**
 * Unwraps ApiResponse.data and verifies the envelope. A non-JSON or non-envelope body
 * (e.g. an HTML page because VITE_API_BASE_URL points at the wrong server) becomes a clear error.
 */
function unwrap(response) {
  const body = response.data;
  if (!body || typeof body !== 'object' || !('data' in body)) {
    throw new ApiError({
      status: 502,
      message: 'Unexpected response from the server. Check that the API is running and VITE_API_BASE_URL is correct.',
      requestId: response.headers?.['x-request-id'],
    });
  }
  return body.data;
}

/** All feature API modules use these helpers. */
export const api = {
  get: (url, params, config) => http.get(url, { ...config, params }).then(unwrap),
  post: (url, body, config) => http.post(url, body, config).then(unwrap),
  put: (url, body, config) => http.put(url, body, config).then(unwrap),
  patch: (url, body, config) => http.patch(url, body, config).then(unwrap),
  delete: (url, config) => http.delete(url, config).then(unwrap),
  /** multipart/form-data upload with progress (0–100). */
  upload: (url, formData, onProgress) =>
    http
      .post(url, formData, {
        onUploadProgress: (e) => {
          if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
        },
      })
      .then(unwrap),
};
