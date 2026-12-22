import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The Mary Kay Sync page a client sees inside their GHL account:
 * connection status, Mary Kay login form, last sync, Sync Now, problems and
 * sync history. Written for non-technical users: no error codes.
 */

const C = {
  ink: '#0f172a',
  text: '#334155',
  quiet: '#64748b',
  line: '#e2e8f0',
  bg: '#f8fafc',
  card: '#ffffff',
  brand: '#4f46e5',
  brandSoft: '#eef2ff',
  good: '#15803d',
  goodSoft: '#f0fdf4',
  warn: '#b45309',
  warnSoft: '#fffbeb',
  bad: '#b91c1c',
  badSoft: '#fef2f2',
};

const page = {
  fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  background: C.bg,
  minHeight: '100vh',
  padding: '24px 16px 48px',
  boxSizing: 'border-box',
  color: C.text,
};
const wrap = { maxWidth: 880, margin: '0 auto', display: 'grid', gap: 16 };
const card = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 20 };
const h2 = { fontSize: 15, fontWeight: 600, color: C.ink, margin: '0 0 12px' };
const button = (enabled) => ({
  background: enabled ? C.brand : '#c7d2fe',
  color: '#fff',
  border: 'none',
  borderRadius: 8,
  padding: '10px 18px',
  fontSize: 14,
  fontWeight: 600,
  cursor: enabled ? 'pointer' : 'default',
});
const input = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '10px 12px',
  border: `1px solid ${C.line}`,
  borderRadius: 8,
  fontSize: 14,
  color: C.ink,
};

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const TIMEZONE_NAMES = {
  'America/Chicago': 'Central time',
  'America/New_York': 'Eastern time',
  'America/Denver': 'Mountain time',
  'America/Los_Angeles': 'Pacific time',
};

export function nightlyText(schedule) {
  if (!schedule?.enabled) return 'Nightly sync is turned off.';
  const [minute, hour] = String(schedule.cron || '30 0 * * *').split(' ').map(Number);
  if (!Number.isInteger(minute) || !Number.isInteger(hour)) return 'Syncs every night.';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const time = `${h12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  return `Syncs every night at ${time} ${TIMEZONE_NAMES[schedule.timezone] || schedule.timezone || ''}.`.replace(' .', '.');
}

function Notice({ tone = 'info', title, children }) {
  const colors = {
    info: [C.brandSoft, C.brand],
    good: [C.goodSoft, C.good],
    warn: [C.warnSoft, C.warn],
    bad: [C.badSoft, C.bad],
  }[tone];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} style={{ background: colors[0], borderLeft: `4px solid ${colors[1]}`, borderRadius: 8, padding: '12px 14px' }}>
      {title && <div style={{ fontWeight: 600, color: C.ink, marginBottom: children ? 4 : 0 }}>{title}</div>}
      {children && <div style={{ fontSize: 14 }}>{children}</div>}
    </div>
  );
}

function StatusPill({ connection }) {
  const map = {
    connected: ['Connected', C.goodSoft, C.good],
    login_failed: ['Login needs updating', C.badSoft, C.bad],
    not_connected: ['Not connected', C.warnSoft, C.warn],
    paused: ['Paused', C.warnSoft, C.warn],
    disconnected: ['Disconnected', C.warnSoft, C.warn],
    needs_attention: ['Needs attention', C.warnSoft, C.warn],
  };
  const [label, bg, fg] = map[connection] || map.needs_attention;
  return (
    <span style={{ background: bg, color: fg, borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 600 }}>
      {label}
    </span>
  );
}

function LoginForm({ api, mode, onSaved }) {
  const [consultantNum, setConsultantNum] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canSave = consultantNum.trim() && password && !saving;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      await api.saveLogin(consultantNum.trim(), password);
      setPassword('');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section style={card} aria-labelledby="login-title">
      <h2 id="login-title" style={h2}>
        {mode === 'update' ? 'Update your Mary Kay InTouch login' : 'Connect your Mary Kay InTouch account'}
      </h2>
      <p style={{ fontSize: 14, margin: '0 0 16px' }}>
        {mode === 'update'
          ? 'Mary Kay did not accept your saved password. Enter your current InTouch login to start syncing again.'
          : 'We need your InTouch login to bring your consultants and customers into your CRM. It is stored encrypted and never shown again.'}
      </p>
      <form onSubmit={submit} style={{ display: 'grid', gap: 12, maxWidth: 420 }}>
        <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 500, color: C.ink }}>
          Consultant number
          <input style={input} value={consultantNum} onChange={(e) => setConsultantNum(e.target.value)} autoComplete="username" />
        </label>
        <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 500, color: C.ink }}>
          InTouch password
          <input style={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <Notice tone="bad">{error}</Notice>}
        <div>
          <button type="submit" style={button(canSave)} disabled={!canSave}>
            {saving ? 'Checking with Mary Kay…' : mode === 'update' ? 'Save and reconnect' : 'Connect'}
          </button>
        </div>
        {saving && <p style={{ fontSize: 13, color: C.quiet, margin: 0 }}>This can take up to a minute.</p>}
      </form>
    </section>
  );
}

function ProgressBar({ percentage, indeterminate }) {
  return (
    <div style={{ height: 10, background: C.brandSoft, borderRadius: 999, overflow: 'hidden', position: 'relative' }}
      role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={indeterminate ? undefined : percentage}>
      <div style={{
        height: '100%',
        width: indeterminate ? '35%' : `${Math.max(2, percentage)}%`,
        background: C.brand,
        borderRadius: 999,
        transition: 'width 0.6s ease',
        animation: indeterminate ? 'mkSlide 1.4s ease-in-out infinite' : 'none',
      }} />
      <style>{'@keyframes mkSlide { 0% { margin-left: -35%; } 100% { margin-left: 100%; } }'}</style>
    </div>
  );
}

export function LiveSyncCard({ live }) {
  const n = (v) => Number(v || 0).toLocaleString();
  const steps = { waiting: 0, fetching: 1, preparing: 2, sending: 2 };
  const step = steps[live.stage] ?? 0;
  let title = 'Sync in progress';
  let line = '';
  if (live.stage === 'waiting') {
    title = 'Waiting for your turn';
    line = live.accountsTotal > 1
      ? `The sync is running for all accounts (${n(live.accountsDone)} of ${n(live.accountsTotal)} done). Yours starts automatically.`
      : 'Your sync starts in a moment.';
  } else if (live.stage === 'fetching') {
    line = 'Step 1 of 2: Reading your consultants and customers from Mary Kay InTouch. This takes a few minutes.';
  } else if (live.stage === 'preparing') {
    line = `Step 2 of 2: Found ${n(live.total)} contacts. Getting ready to add them to your CRM…`;
  } else {
    line = `Step 2 of 2: Adding your contacts to your CRM. ${n(live.done)} of ${n(live.total)} done.`;
  }
  const showCounts = live.stage === 'sending' || live.stage === 'preparing';
  return (
    <section style={{ ...card, borderColor: C.brand }} aria-labelledby="live-title" aria-live="polite">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
        <h2 id="live-title" style={{ ...h2, margin: 0 }}>{title}</h2>
        {live.stage === 'sending' && <span style={{ fontSize: 22, fontWeight: 700, color: C.brand }}>{live.percentage}%</span>}
      </div>
      <p style={{ fontSize: 14, margin: '0 0 12px' }}>{line}</p>
      <ProgressBar percentage={live.percentage || 0} indeterminate={live.stage !== 'sending'} />
      {step > 0 && (
        <ol style={{ display: 'flex', gap: 16, listStyle: 'none', padding: 0, margin: '12px 0 0', fontSize: 12, flexWrap: 'wrap' }}>
          <li style={{ color: step > 1 ? C.good : C.brand, fontWeight: 600 }}>{step > 1 ? '✓' : '●'} Read from Mary Kay</li>
          <li style={{ color: step === 2 ? C.brand : C.quiet, fontWeight: step === 2 ? 600 : 400 }}>{step === 2 ? '●' : '○'} Add to your CRM</li>
        </ol>
      )}
      {showCounts && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 12, marginTop: 16 }}>
          <Stat label="Total contacts" value={n(live.total)} />
          <Stat label="Done" value={n(live.done)} />
          <Stat label="Remaining" value={n(live.remaining)} />
          <Stat label="Added or updated" value={n(live.synced)} tone="good" />
          <Stat label="Skipped (no change)" value={n(live.skipped)} />
          <Stat label="Could not add" value={n(live.failed)} tone={live.failed ? 'bad' : undefined} />
        </div>
      )}
      {showCounts && live.found && (live.found.consultants || live.found.customers) ? (
        <p style={{ fontSize: 12, color: C.quiet, margin: '12px 0 0' }}>
          From InTouch: {n(live.found.consultants)} consultants and {n(live.found.customers)} customers.
        </p>
      ) : null}
      {live.startedAt && <p style={{ fontSize: 12, color: C.quiet, margin: '8px 0 0' }}>Started at {formatTime(live.startedAt)}. This page updates by itself.</p>}
    </section>
  );
}

function SyncNowCard({ status, onSyncNow, busy, error }) {
  const sync = status.syncNow || {};
  const canSync = status.connection === 'connected' && sync.state === 'idle' && !sync.availableAt && !busy;
  let line = 'Pull your latest Mary Kay contacts now instead of waiting for tonight.';
  if (sync.state === 'queued') {
    line = sync.position > 1 ? `You're #${sync.position} in line. Your sync starts soon.` : 'Your sync starts next.';
  } else if (sync.state === 'running') {
    line = status.live ? 'Syncing now. Follow the progress above.' : 'Syncing now… This usually takes a few minutes.';
  } else if (sync.availableAt) {
    line = `${sync.lastResult === 'completed' ? `Done at ${formatTime(sync.lastRequestedAt)}. ` : ''}Sync Now is available again at ${formatTime(sync.availableAt)}.`;
  }
  return (
    <section style={card} aria-labelledby="syncnow-title">
      <h2 id="syncnow-title" style={h2}>Sync Now</h2>
      <p style={{ fontSize: 14, margin: '0 0 14px' }} aria-live="polite">{line}</p>
      <button type="button" style={button(canSync)} disabled={!canSync} onClick={onSyncNow}>
        {sync.state === 'running' ? 'Syncing…' : sync.state === 'queued' ? 'In line…' : 'Sync Now'}
      </button>
      {error && <div style={{ marginTop: 12 }}><Notice tone="bad">{error}</Notice></div>}
      <p style={{ fontSize: 12, color: C.quiet, margin: '12px 0 0' }}>
        You can use Sync Now once every {sync.cooldownMinutes || 60} minutes.
      </p>
    </section>
  );
}

function LastSyncCard({ status }) {
  const last = status.lastSync;
  return (
    <section style={card} aria-labelledby="last-title">
      <h2 id="last-title" style={h2}>Last sync</h2>
      {!last ? (
        <p style={{ fontSize: 14, margin: 0 }}>No sync yet. Your first sync runs tonight, or click Sync Now.</p>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <Stat label="When" value={formatDateTime(last.at)} />
            <Stat label="Result" value={last.ok ? 'Completed' : 'Did not finish'} tone={last.ok ? 'good' : 'bad'} />
            <Stat label="Contacts synced" value={last.contactsSynced.toLocaleString()} />
            <Stat label="Contacts with problems" value={last.contactErrors.toLocaleString()} tone={last.contactErrors ? 'warn' : undefined} />
          </div>
          {last.problem && <Notice tone="warn" title={last.problem.title}>{last.problem.action}</Notice>}
        </div>
      )}
      <p style={{ fontSize: 13, color: C.quiet, margin: '14px 0 0' }}>{nightlyText(status.schedule)}</p>
    </section>
  );
}

function Stat({ label, value, tone }) {
  const color = tone === 'good' ? C.good : tone === 'bad' ? C.bad : tone === 'warn' ? C.warn : C.ink;
  return (
    <div>
      <div style={{ fontSize: 12, color: C.quiet, marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 600, color }}>{value}</div>
    </div>
  );
}

function ProblemsCard({ errors }) {
  const contacts = errors?.contacts || [];
  return (
    <section style={card} aria-labelledby="problems-title">
      <h2 id="problems-title" style={h2}>Contacts that did not sync</h2>
      {contacts.length === 0 ? (
        <p style={{ fontSize: 14, margin: 0 }}>No problems in the last sync.</p>
      ) : (
        <>
          <p style={{ fontSize: 14, margin: '0 0 12px' }}>
            {contacts.length} contact{contacts.length === 1 ? '' : 's'} could not be added to your CRM. Fix the details in InTouch and they sync next time.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: C.quiet }}>
                  <th style={th}>Contact</th>
                  <th style={th}>Problem</th>
                  <th style={th}>How to fix</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c, i) => (
                  <tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                    <td style={td}>
                      <div style={{ fontWeight: 500, color: C.ink }}>{c.name}</div>
                      <div style={{ color: C.quiet }}>{c.email || c.phone}</div>
                    </td>
                    <td style={td}>{c.reason}</td>
                    <td style={td}>{c.fix}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

const th = { padding: '8px 10px 8px 0', fontWeight: 500, fontSize: 12 };
const td = { padding: '10px 10px 10px 0', verticalAlign: 'top' };

function HistoryCard({ history }) {
  return (
    <section style={card} aria-labelledby="history-title">
      <h2 id="history-title" style={h2}>Sync history</h2>
      {history.length === 0 ? (
        <p style={{ fontSize: 14, margin: 0 }}>No syncs yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: C.quiet }}>
                <th style={th}>When</th>
                <th style={th}>Type</th>
                <th style={th}>Result</th>
                <th style={{ ...th, textAlign: 'right' }}>Contacts</th>
                <th style={{ ...th, textAlign: 'right' }}>Problems</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.id} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td style={td}>{formatDateTime(row.at)}</td>
                  <td style={td}>{row.trigger === 'nightly' ? 'Nightly' : 'Sync Now'}</td>
                  <td style={{ ...td, color: row.ok ? C.good : C.bad }} title={row.problem || ''}>
                    {row.ok ? 'Completed' : 'Did not finish'}
                  </td>
                  <td style={{ ...td, textAlign: 'right' }}>{row.contactsSynced.toLocaleString()}</td>
                  <td style={{ ...td, textAlign: 'right' }}>{row.contactErrors.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ClientSyncPage({ api, onSessionExpired }) {
  const [status, setStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [errors, setErrors] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [justConnected, setJustConnected] = useState(false);
  const renewing = useRef(false);

  // Retry once with a new session when the two-hour session has expired.
  const withSession = useCallback(async (fn) => {
    try {
      return await fn();
    } catch (error) {
      if (error.status === 401 && !renewing.current && onSessionExpired) {
        renewing.current = true;
        try {
          await onSessionExpired();
          return await fn();
        } finally {
          renewing.current = false;
        }
      }
      throw error;
    }
  }, [onSessionExpired]);

  const loadStatus = useCallback(async () => {
    try {
      const next = await withSession(() => api.status());
      setStatus(next);
      setLoadError('');
      return next;
    } catch (error) {
      setLoadError(error.message);
      return null;
    }
  }, [api, withSession]);

  const loadDetails = useCallback(async () => {
    const [h, e] = await Promise.allSettled([withSession(() => api.history()), withSession(() => api.errors())]);
    if (h.status === 'fulfilled') setHistory(h.value.history || []);
    if (e.status === 'fulfilled') setErrors(e.value);
  }, [api, withSession]);

  useEffect(() => {
    loadStatus().then((s) => { if (s && s.connection !== 'not_connected') loadDetails(); });
  }, [loadStatus, loadDetails]);

  // Refresh every few seconds while a sync is waiting or running (Sync Now or
  // nightly), otherwise every minute.
  const syncState = status?.syncNow?.state;
  const active = syncState === 'queued' || syncState === 'running' || Boolean(status?.live);
  const wasActive = useRef(active);
  useEffect(() => {
    const timer = setInterval(loadStatus, active ? 3000 : 60000);
    return () => clearInterval(timer);
  }, [active, loadStatus]);
  useEffect(() => {
    // A sync just finished: reload history and problems.
    if (wasActive.current && !active) loadDetails();
    wasActive.current = active;
  }, [active, loadDetails]);

  const handleSyncNow = async () => {
    setSyncBusy(true);
    setSyncError('');
    try {
      await withSession(() => api.syncNow());
    } catch (error) {
      setSyncError(error.code === 'SYNC_NOW_COOLDOWN' && error.payload?.availableAt
        ? `Sync Now is available again at ${formatTime(error.payload.availableAt)}.`
        : error.message);
    } finally {
      setSyncBusy(false);
      loadStatus();
    }
  };

  const handleLoginSaved = async () => {
    setJustConnected(true);
    const next = await loadStatus();
    if (next) loadDetails();
  };

  if (!status) {
    return (
      <div style={page}>
        <div style={wrap}>
          <Header />
          {loadError ? <Notice tone="bad" title="Mary Kay Sync could not load">{loadError}</Notice> : <p>Loading…</p>}
        </div>
      </div>
    );
  }

  const { connection } = status;
  const showLogin = connection === 'not_connected' || connection === 'login_failed';

  return (
    <div style={page}>
      <div style={wrap}>
        <Header connection={connection} account={status.account} />

        {loadError && <Notice tone="warn">{loadError}</Notice>}
        {justConnected && connection === 'connected' && (
          <Notice tone="good" title="Your Mary Kay account is connected">
            Your first sync has started. Your contacts will appear in your CRM in a few minutes.
          </Notice>
        )}
        {connection === 'not_connected' && !status.appInstalled && (
          <Notice tone="warn" title="Mary Kay Sync is not fully set up in your account">
            Please contact GBG support so we can finish the setup.
          </Notice>
        )}
        {connection === 'paused' && (
          <Notice tone="warn" title="Syncing is paused">Your contacts are not updating right now. Contact GBG support to turn it back on.</Notice>
        )}
        {connection === 'disconnected' && (
          <Notice tone="warn" title="Mary Kay Sync was disconnected">Contact GBG support to reconnect your account.</Notice>
        )}
        {connection === 'needs_attention' && (
          <Notice tone="warn" title="Your account needs attention">Our team has been notified. Contact GBG support if this does not clear up within a day.</Notice>
        )}

        {showLogin && (status.appInstalled || connection === 'login_failed') && (
          <LoginForm api={{ saveLogin: (n, p) => withSession(() => api.saveLogin(n, p)) }} mode={connection === 'login_failed' ? 'update' : 'connect'} onSaved={handleLoginSaved} />
        )}

        {status.live && <LiveSyncCard live={status.live} />}

        {connection !== 'not_connected' && (
          <>
            <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
              <LastSyncCard status={status} />
              <SyncNowCard status={status} onSyncNow={handleSyncNow} busy={syncBusy} error={syncError} />
            </div>
            <ProblemsCard errors={errors} />
            <HistoryCard history={history} />
          </>
        )}
      </div>
    </div>
  );
}

function Header({ connection, account }) {
  return (
    <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: C.ink, margin: 0 }}>Mary Kay Sync</h1>
        <p style={{ fontSize: 13, color: C.quiet, margin: '4px 0 0' }}>
          {account ? `Consultant ${account.consultantNum}` : 'Your Mary Kay InTouch contacts, in your CRM'}
        </p>
      </div>
      {connection && <StatusPill connection={connection} />}
    </header>
  );
}
