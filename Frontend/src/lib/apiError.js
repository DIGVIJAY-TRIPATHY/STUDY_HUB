/**
 * Normalised error thrown by the HTTP layer.
 * Mirrors the backend ApiError: { statusCode, message, errors[], success: false, data: null }.
 */
export class ApiError extends Error {
  constructor({ status = 0, message = 'Something went wrong. Please try again.', errors = [], requestId, cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = Array.isArray(errors) ? errors : [];
    this.requestId = requestId;
    if (cause) this.cause = cause;
  }

  /** Map of field -> message for form validation errors ({ field, message } items). */
  get fieldErrors() {
    return this.errors.reduce((acc, e) => {
      if (e && typeof e === 'object' && e.field) acc[e.field] = e.message;
      return acc;
    }, {});
  }

  get isNetworkError() {
    return this.status === 0;
  }
}

export function toApiError(err) {
  if (err instanceof ApiError) return err;
  const res = err?.response;
  if (!res) {
    const timeout = err?.code === 'ECONNABORTED';
    return new ApiError({
      status: 0,
      message: timeout
        ? 'The server took too long to respond. Please try again.'
        : 'Can’t reach the server. Check your connection and try again.',
      cause: err,
    });
  }
  const body = res.data && typeof res.data === 'object' ? res.data : {};
  return new ApiError({
    status: res.status,
    message: body.message || defaultMessage(res.status),
    errors: body.errors,
    requestId: res.headers?.['x-request-id'],
    cause: err,
  });
}

function defaultMessage(status) {
  if (status === 401) return 'Your session has ended. Please sign in again.';
  if (status === 403) return 'You don’t have permission to do that.';
  if (status === 404) return 'Not found.';
  if (status === 409) return 'This was changed by someone else. Refresh and try again.';
  if (status === 413) return 'The file is too large.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again.';
  return 'Request failed. Please try again.';
}
