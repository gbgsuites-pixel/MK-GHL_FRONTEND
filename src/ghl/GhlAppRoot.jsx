import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import App from '../App';
import ClientSyncPage from './ClientSyncPage';
import { createAppApi, exchangeGhlSession, requestGhlUserData } from './appApi';
import { createMockApi } from './mockApi';
import { BACKEND_URL } from '../constants/config';

/**
 * Entry for /app, opened as a custom menu page inside GHL.
 * Signs in through GHL, then shows the admin dashboard (GBG Design Company)
 * or the client's Mary Kay Sync page.
 */
export default function GhlAppRoot() {
  const mockView = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('mock') : null;
  const [state, setState] = useState(mockView ? { phase: 'ready', view: 'client' } : { phase: 'signing_in' });
  const tokenRef = useRef('');

  const signIn = useCallback(async () => {
    const encryptedData = await requestGhlUserData();
    const session = await exchangeGhlSession(BACKEND_URL, encryptedData);
    tokenRef.current = session.token;
    return session;
  }, []);

  useEffect(() => {
    if (mockView) return;
    let cancelled = false;
    signIn()
      .then((session) => {
        if (!cancelled) setState({ phase: 'ready', view: session.view, token: session.token });
      })
      .catch((error) => {
        if (!cancelled) setState({ phase: 'error', message: error.message });
      });
    return () => { cancelled = true; };
  }, [signIn, mockView]);

  const api = useMemo(
    () => (mockView ? createMockApi(mockView) : createAppApi(BACKEND_URL, () => tokenRef.current)),
    [mockView]
  );

  // Sessions last two hours: sign in again quietly when one expires.
  const renewSession = useCallback(async () => {
    if (mockView) return;
    const session = await signIn();
    setState((current) => ({ ...current, token: session.token }));
  }, [signIn, mockView]);

  if (state.phase === 'signing_in') {
    return <CenteredMessage title="Mary Kay Sync" text="Loading your account…" />;
  }
  if (state.phase === 'error') {
    return <CenteredMessage title="Mary Kay Sync" text={state.message} />;
  }
  if (state.view === 'admin') {
    return <App key={state.token} ghlAdminToken={state.token} />;
  }
  return <ClientSyncPage api={api} onSessionExpired={renewSession} />;
}

function CenteredMessage({ title, text }) {
  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', maxWidth: 420, margin: '80px auto', padding: '0 16px', textAlign: 'center', color: '#334155' }}>
      <h1 style={{ fontSize: 20, margin: '0 0 8px', color: '#0f172a' }}>{title}</h1>
      <p style={{ fontSize: 14, margin: 0 }}>{text}</p>
    </div>
  );
}
