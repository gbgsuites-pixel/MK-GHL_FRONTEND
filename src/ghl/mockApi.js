/**
 * Sample data for previewing the Mary Kay Sync page locally
 * (`npm run dev`, then /app?mock=connected | login_failed | not_connected | queued | syncing | waiting).
 * Only used in development builds.
 */

const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

export function createMockApi(view = 'connected') {
  let connection = ['login_failed', 'not_connected'].includes(view) ? view : 'connected';
  let syncState = view === 'queued' ? 'queued' : view === 'syncing' ? 'running' : 'idle';
  const started = Date.now();
  // A sample sync: 6 s reading InTouch, 2 s preparing, then 204 contacts in ~30 s.
  const live = () => {
    if (view === 'waiting') return { stage: 'waiting', accountsDone: 12, accountsTotal: 31, startedAt: new Date(started).toISOString() };
    if (syncState !== 'running') return null;
    const s = (Date.now() - started) / 1000;
    const base = { startedAt: new Date(started).toISOString(), accountsDone: 0, accountsTotal: 1, found: { consultants: 58, customers: 146 } };
    if (s < 6) return { ...base, stage: 'fetching' };
    const total = 204;
    if (s < 8) return { ...base, stage: 'preparing', total, done: 0, remaining: total, synced: 0, skipped: 0, failed: 0, percentage: 0 };
    const done = Math.min(total, Math.floor((s - 8) * 7));
    if (done >= total) { syncState = 'idle'; return null; }
    const failed = Math.floor(done / 70);
    const skipped = Math.floor(done / 9);
    return { ...base, stage: 'sending', total, done, remaining: total - done, synced: done - failed - skipped, skipped, failed, percentage: Math.round((done / total) * 100) };
  };
  const delay = (value, ms = 300) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

  return {
    status: () => delay({
      view: 'client',
      locationId: 'mock-location',
      appInstalled: true,
      connection,
      account: connection === 'not_connected' ? null : { clientName: 'Sample Consultant', consultantNum: '•••4AL', status: 'active' },
      lastSync: connection === 'not_connected' ? null : {
        at: minutesAgo(600),
        status: connection === 'login_failed' ? 'blocked' : 'completed',
        ok: connection !== 'login_failed',
        contactsSynced: connection === 'login_failed' ? 0 : 204,
        contactErrors: connection === 'login_failed' ? 0 : 3,
        problem: connection === 'login_failed'
          ? { kind: 'login', title: 'Mary Kay did not accept your saved password', action: 'Update your InTouch password below. Syncing starts again as soon as it is saved.' }
          : null,
      },
      live: live(),
      schedule: { enabled: true, cron: '30 0 * * *', timezone: 'America/Chicago' },
      syncNow: { state: syncState, position: syncState === 'queued' ? 2 : 0, availableAt: null, lastRequestedAt: null, lastResult: null, cooldownMinutes: 60 },
    }),
    history: () => delay({
      history: Array.from({ length: 6 }, (_, i) => ({
        id: i,
        at: minutesAgo(600 + i * 1440),
        trigger: i === 2 ? 'manual' : 'nightly',
        status: i === 4 ? 'blocked' : 'completed',
        ok: i !== 4,
        contactsSynced: i === 4 ? 0 : 204 - i,
        contactErrors: i === 4 ? 0 : 3,
        problem: i === 4 ? 'Mary Kay InTouch was down during the last sync' : null,
      })),
    }),
    errors: () => delay({
      syncProblem: null,
      contacts: [
        { name: 'Ann Lee', email: 'ann.lee@@mail', phone: '', reason: 'The email address is not valid.', fix: 'Correct the email in InTouch and it will sync next time.' },
        { name: 'Rosa Diaz', email: '', phone: '555-01', reason: 'The phone number is not valid.', fix: 'Correct the phone number in InTouch and it will sync next time.' },
        { name: 'Kim Park', email: 'kim@example.com', phone: '', reason: 'Another contact already uses this email or phone.', fix: 'Check for a duplicate contact in your CRM.' },
      ],
    }),
    saveLogin: async (consultantNum, password) => {
      await delay(null, 900);
      if (password === 'wrong') {
        const error = new Error('Mary Kay did not accept this consultant number and password. Check them and try again.');
        error.status = 422;
        throw error;
      }
      connection = 'connected';
      syncState = 'queued';
      return { connected: true, firstSyncQueued: true };
    },
    syncNow: async () => {
      syncState = 'queued';
      return delay({ state: 'queued', position: 1 });
    },
  };
}
