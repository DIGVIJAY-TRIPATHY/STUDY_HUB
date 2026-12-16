import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Banner, Icon } from '@/components/ui';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { DemoAccountPicker } from '@/components/auth/DemoAccountPicker';
import { Logo } from '@/components/layout/Logo';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { env } from '@/config/env';
import styles from './SignInPage.module.css';

const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
    <path fill="#FBBC05" d="M10.6 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.7 10.8l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

export default function SignInPage() {
  useDocumentTitle('Sign in');
  const { signIn } = useAuth();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const expired = location.state?.reason === 'expired';

  const handleCredential = async (credential) => {
    setError(null);
    setPending(true);
    try {
      await signIn(credential);
    } catch (err) {
      setError(err);
      setPending(false);
      setPickerOpen(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.left}>
        <Logo />
        <div className={styles.form}>
          <div className="row" style={{ marginBottom: 22 }}>
            <span style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--c-neutral-bg)', display: 'grid', placeItems: 'center' }}>
              <Icon name="building" size={22} />
            </span>
            <div>
              <div className="strong">{env.institutionName}</div>
              <div className="small muted">Students, faculty and staff</div>
            </div>
          </div>
          <h1 style={{ fontSize: 30, letterSpacing: '-0.02em' }}>Sign in</h1>
          <p className="muted" style={{ marginTop: 6, fontSize: 'var(--fs-md)' }}>
            Use the Google (Gmail) account registered with your institution.
          </p>

          <div className="stack" style={{ marginTop: 24 }}>
            {expired && !error && (
              <Banner tone="info" compact>
                Your session ended. Please sign in again.
              </Banner>
            )}
            {error && (
              <Banner tone="danger" compact>
                {error.status === 403
                  ? error.message
                  : error.status === 0
                    ? 'Can’t reach the server. Check your connection and try again.'
                    : (error.message ?? 'Sign-in failed. Please try again.')}
              </Banner>
            )}

            {env.demoMode ? (
              <>
                <button type="button" className={styles.googleFake} onClick={() => setPickerOpen(true)} disabled={pending}>
                  <GoogleG /> Continue with Google
                </button>
                <Banner tone="warning" compact icon="sparkle">
                  <strong>Demo mode.</strong> No backend is connected; pick a sample account to explore each role.
                </Banner>
              </>
            ) : (
              <GoogleSignInButton onCredential={handleCredential} disabled={pending} />
            )}
          </div>

          <p className="small muted" style={{ marginTop: 22, lineHeight: 1.6 }}>
            Can’t sign in? Your account must be added by your institution’s admin first. Contact your department office or IT
            helpdesk.
          </p>
        </div>
        <p className="small muted">© {new Date().getFullYear()} {env.appName}</p>
      </div>

      <aside className={styles.aside} aria-hidden="true">
        <div className={styles.card}>
          <div className="row-between">
            <span className={styles.tag}>Up next</span>
            <span className={styles.tag}>in 20 min</span>
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, marginTop: 6 }}>Full-Stack Lab</div>
          <div className={styles.tag}>11:00–13:00 · CL-3</div>
        </div>
        <div className={styles.card} style={{ marginLeft: 70 }}>
          <span className={styles.tag}>REST API mini project</span>
          <div className="row-between" style={{ marginTop: 4 }}>
            <strong>Submitted · on time</strong>
            <Icon name="check" size={20} />
          </div>
        </div>
        <div className={styles.big}>Classes, coursework and grades — in one place.</div>
      </aside>

      {env.demoMode && (
        <DemoAccountPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={handleCredential} pending={pending} />
      )}
    </div>
  );
}
