/**
 * Sample data for previewing the Mary Kay Sync page locally
 * (`npm run dev`, then /app?mock=connected | login_failed | not_connected | queued).
 * Only used in development builds.
 */

const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

export function createMockApi(view = 'connected') {
  let connection = ['login_failed', 'not_connected'].includes(view) ? view : 'connected';
  let syncState = view === 'queued' ? 'queued' : 'idle';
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
