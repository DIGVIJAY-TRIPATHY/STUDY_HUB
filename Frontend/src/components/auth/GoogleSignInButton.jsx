import { useEffect, useRef, useState } from 'react';
import { env } from '@/config/env';
import { Banner, Spinner } from '@/components/ui';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisPromise = null;

function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GIS_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        gisPromise = null;
        reject(new Error('Could not load Google Sign-In'));
      };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

/**
 * Google Identity Services button. Google returns a signed ID token ("credential");
 * the backend verifies it and checks the email against registered users (RBAC).
 */
export function GoogleSignInButton({ onCredential, disabled }) {
  const ref = useRef(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const [state, setState] = useState('loading');

  useEffect(() => {
    if (!env.googleClientId) {
      setState('misconfigured');
      return undefined;
    }
    let cancelled = false;
    loadGis()
      .then(() => {
        if (cancelled || !ref.current) return;
        window.google.accounts.id.initialize({
          client_id: env.googleClientId,
          callback: (res) => cb.current(res.credential),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          context: 'signin',
        });
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: Math.min(ref.current.offsetWidth || 360, 400),
        });
        setState('ready');
      })
      .catch(() => !cancelled && setState('failed'));
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'misconfigured') {
    return (
      <Banner tone="danger" compact>
        Google Sign-In is not configured. Set <code>VITE_GOOGLE_CLIENT_ID</code>.
      </Banner>
    );
  }
  if (state === 'failed') {
    return (
      <Banner tone="danger" compact>
        Couldn’t load Google Sign-In. Check your connection or disable blockers for accounts.google.com.
      </Banner>
    );
  }
  return (
    <div style={{ position: 'relative', minHeight: 44, pointerEvents: disabled ? 'none' : 'auto', opacity: disabled ? 0.6 : 1 }}>
      {state === 'loading' && <Spinner label="Loading Google Sign-In" />}
      <div ref={ref} style={{ width: '100%', display: 'flex', justifyContent: 'center' }} />
    </div>
  );
}
