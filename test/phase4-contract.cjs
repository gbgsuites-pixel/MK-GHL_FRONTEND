const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

const quickActions = read('src/components/dashboard/QuickActions.jsx');
assert.match(quickActions, /function QuickActions\(\{[^}]*onSyncAll[^}]*\}\)/s);
assert.match(quickActions, /onClick=\{onSyncAll\}/);
assert.doesNotMatch(quickActions, /onClick=\{onTabChange\}/);

const dashboard = read('src/components/dashboard/DashboardTab.jsx');
assert.match(dashboard, /setScheduleForm,?/);
assert.match(dashboard, /setScheduleForm=\{setScheduleForm\}/);
assert.match(dashboard, /onSyncAll=\{onSyncAll\}/);
assert.doesNotMatch(dashboard, /updater\) => \{/);

const app = read('src/App.jsx');
assert.match(app, /setScheduleForm=\{schedule\.setScheduleForm\}/);
assert.match(app, /onSyncAll=\{handleSyncAll\}/);
assert.match(app, /onCreate=\{handleCreateClient\}/);
assert.match(app, /onRemove=\{handleRemoveClient\}/);

const api = read('src/services/api.js');
assert.match(api, /ENDPOINTS\.syncAll/);
assert.match(api, /x-api-key/);
assert.match(api, /fetchLogEvents/);
assert.match(api, /createManagedClient/);
assert.match(api, /removeManagedClient/);

const clientsTab = read('src/components/clients/ClientsTab.jsx');
assert.match(clientsTab, /AddClientPanel/);
assert.match(clientsTab, /onCreate/);
assert.match(clientsTab, /onRemove/);

const addClient = read('src/components/clients/AddClientPanel.jsx');
assert.match(addClient, /clientName/);
assert.match(addClient, /consultantNum/);
assert.match(addClient, /ghlApiToken/);
assert.match(addClient, /ghlLocationId/);

const row = read('src/components/clients/ClientRow.jsx');
assert.match(row, /Disable sync/);
assert.match(row, /Remove/);
assert.match(row, /client\.validationStatus === 'unknown'/);

const syncResult = read('src/utils/syncResult.js');
assert.match(syncResult, /Math\.max\(/);

const errorPanel = read('src/components/clients/ErrorPanel.jsx');
assert.match(errorPanel, /new Map\(\)/);

const detail = read('src/components/clients/ClientDetailPanel.jsx');
assert.match(detail, /GHL custom fields/);
assert.match(detail, /Contacts last sync/);
assert.match(detail, /Revalidate GHL fields/);
assert.match(detail, /protectedFieldWarnings/);

assert.match(detail, /Update Mary Kay password \/ GHL token/);
assert.match(detail, /onUpdateCredentials/);
assert.match(api, /updateManagedClientCredentials/);
assert.match(app, /onUpdateCredentials={handleUpdateCredentials}/);
assert.match(clientsTab, /onUpdateCredentials={onUpdateCredentials}/);

console.log('frontend_contract_tests=PASS');

// Validation feedback is visible on the Clients tab, not only in Logs.
const appForNotice = read('src/App.jsx');
assert.match(appForNotice, /setClientNotice/);
assert.match(appForNotice, /SYNC_IN_PROGRESS/);
const clientsTabForNotice = read('src/components/clients/ClientsTab.jsx');
assert.match(clientsTabForNotice, /clientNotice\.message/);
const clientRowForStats = read('src/components/clients/ClientRow.jsx');
assert.match(clientRowForStats, /client\.lastSyncStats/);
assert.match(clientRowForStats, /disabled=\{isBusy \|\| isSyncing\}/);

// Failed Mary Kay logins are visible on the row, which offers Update login.
const clientRowLogin = read('src/components/clients/ClientRow.jsx');
assert.match(clientRowLogin, /lastSyncProblem\(client\)/);
assert.match(clientRowLogin, /Update login/);
const clientHealth = read('src/utils/clientHealth.js');
assert.match(clientHealth, /MK_LOGIN_REJECTED/);
const detailPanelLogin = read('src/components/clients/ClientDetailPanel.jsx');
assert.match(detailPanelLogin, /credentialsRequest/);

// GHL app: /app opens the Mary Kay Sync page, signed in through GHL.
const mainEntry = read('src/main.jsx');
assert.match(mainEntry, /GhlAppRoot/);
const ghlApi = read('src/ghl/appApi.js');
assert.match(ghlApi, /REQUEST_USER_DATA/);
assert.match(ghlApi, /\/api\/app\/session/);
const clientPage = read('src/ghl/ClientSyncPage.jsx');
assert.match(clientPage, /Sync Now/);
assert.match(clientPage, /Connect your Mary Kay InTouch account/);
assert.match(read('src/services/api.js'), /export function authHeaders/);
assert.match(read('vercel.json'), /\/app/);
console.log('ghl_app_contract_tests=PASS');

// Live progress of the client's own sync on the GHL page.
const livePage = read('src/ghl/ClientSyncPage.jsx');
assert.match(livePage, /export function LiveSyncCard/);
assert.match(livePage, /Remaining/);
assert.match(livePage, /status\.live/);
console.log('ghl_live_progress_contract_tests=PASS');
