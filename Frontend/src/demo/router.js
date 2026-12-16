/** Tiny Express-style router for the demo server: route('GET', '/courses/:id', handler). */
const routes = [];

function compile(path) {
  const keys = [];
  const pattern = path.replace(/\//g, '\\/').replace(/:(\w+)/g, (_, k) => {
    keys.push(k);
    return '([^\\/]+)';
  });
  return { regex: new RegExp(`^${pattern}\\/?$`), keys };
}

export function route(method, path, handler) {
  routes.push({ method, path, handler, ...compile(path) });
}

export function match(method, pathname) {
  let methodMismatch = false;
  for (const r of routes) {
    const m = r.regex.exec(pathname);
    if (!m) continue;
    if (r.method !== method) {
      methodMismatch = true;
      continue;
    }
    const params = {};
    r.keys.forEach((k, i) => {
      params[k] = decodeURIComponent(m[i + 1]);
    });
    return { handler: r.handler, params };
  }
  return { handler: null, methodMismatch };
}
