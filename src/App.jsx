import React, { useState, useCallback, useEffect, useRef } from 'react';

// ── Hooks ──
import { useConnection } from './hooks/useConnection';
import { useSync } from './hooks/useSync';
import { useSchedule } from './hooks/useSchedule';
import { useLogs } from './hooks/useLogs';
import { useProgress } from './hooks/useProgress';
import { useHealth } from './hooks/useHealth';
import { useMemory } from './hooks/useMemory';
import { useHistory } from './hooks/useHistory';

// ── Services ──
import {
  refreshSession,
  downloadCsv,
  createManagedClient,
  updateManagedClientStatus,
  disconnectManagedClient,
  removeManagedClient,
  validateManagedClient,
  updateManagedClientCredentials,
} from './services/api';

// ── Constants ──
import { DEFAULTS } from './constants/config';

// ── Styles ──
import { pageStyle, contentStyle, globalStyles } from './styles/theme';

// ── Layout Components ──
import Header from './components/layout/Header';
import TabNav from './components/layout/TabNav';
import ConnectionBar from './components/layout/ConnectionBar';

// ── Tab Components ──
import DashboardTab from './components/dashboard/DashboardTab';
import ClientsTab from './components/clients/ClientsTab';
import SyncTab from './components/sync/SyncTab';
import HistoryTab from './components/history/HistoryTab';
import LogsTab from './components/logs/LogsTab';

/**
 * Root application component.
 * Thin wiring layer that composes hooks and passes props to tab components.
 */
export default function App({ ghlAdminToken = '' }) {
  // Opened inside GHL (GBG Design Company): signed in through GHL, no key.
  const ghlMode = Boolean(ghlAdminToken);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [exportingClientNum, setExportingClientNum] = useState(null);
  const [clientActionId, setClientActionId] = useState(null);
  // Result of the last validate/credentials action, shown on the Clients tab
  // so the outcome is visible without opening the Logs tab.
  const [clientNotice, setClientNotice] = useState(null);

  const connection = useConnection({ initialApiKey: ghlMode ? `Bearer ${ghlAdminToken}` : '' });
  const sync = useSync(connection.backendUrl, connection.apiKey);
  const logs = useLogs(connection.backendUrl, connection.apiKey);

  // Local action logs must use the same store as the Logs tab. The previous
  // code appended these to connection.setLogs, which was never rendered.
  const appendLog = useCallback(
    (log) => {
      logs.setLogs((previous) => [...previous, log].slice(-DEFAULTS.logMaxEntries));
    },
    [logs.setLogs]
  );

  const schedule = useSchedule(
    connection.backendUrl,
    connection.apiKey,
    appendLog
  );

  // Keep the callback stable. Recreating it on every App render caused the
  // progress EventSource to tear down and reconnect repeatedly.
  const handleSyncComplete = useCallback(() => {
    sync.loadStatus();
    sync.setIsSyncing(false);
    sync.setActiveClientNum(null);
  }, [sync.loadStatus, sync.setIsSyncing, sync.setActiveClientNum]);

  const progress = useProgress(
    connection.backendUrl,
    connection.apiKey,
    handleSyncComplete
  );
  const uptime = useHealth(connection.backendUrl, connection.apiKey);
  const memoryInfo = useMemory(logs.logs);
  const history = useHistory(connection.backendUrl, connection.apiKey, sync.syncStatus);

  // ── Handlers ──
  const handleConnect = useCallback(() => {
    connection.loadClients().then((connected) => {
      if (!connected) return;
      schedule.loadSchedule();
      logs.loadLogs();
    });
  }, [connection, schedule, logs]);

  // Inside GHL there is no key to type: connect as soon as the page opens.
  const autoConnected = useRef(false);
  useEffect(() => {
    if (!ghlMode || autoConnected.current) return;
    autoConnected.current = true;
    handleConnect();
  }, [ghlMode, handleConnect]);

  const handleSyncAll = useCallback(async () => {
    try {
      await sync.triggerSync(null, appendLog);
    } catch (_) {
      // useSync records the visible error log and syncError state.
    }
  }, [sync, appendLog]);

  const handleSyncSingle = useCallback(
    async (consultantNum) => {
      try {
        await sync.triggerSync(consultantNum, appendLog);
      } catch (_) {
        // useSync records the visible error log and syncError state.
      }
    },
    [sync, appendLog]
  );

  const handleCsv = useCallback(
    async (num, name) => {
      setExportingClientNum(num);
      try {
        await downloadCsv(connection.backendUrl, connection.apiKey, num, name);
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Client CSV export completed for ${name || num}; no GHL upload was performed.`,
          consultantNum: num,
        });
      } catch (error) {
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Client CSV download failed for ${name || num}: ${error.message}`,
          consultantNum: num,
        });
      } finally {
        setExportingClientNum(null);
      }
    },
    [connection.backendUrl, connection.apiKey, appendLog]
  );

  const handleRefresh = useCallback(
    async (num) => {
      try {
        await refreshSession(connection.backendUrl, connection.apiKey, num);
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Session refresh completed for ${num}.`,
          consultantNum: num,
        });
      } catch (error) {
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Session refresh failed for ${num}: ${error.message}`,
          consultantNum: num,
        });
      }
    },
    [connection.backendUrl, connection.apiKey, appendLog]
  );

  const handleClientStatusChange = useCallback(
    async (client, nextStatus) => {
      if (!client?.id) return;
      setClientActionId(client.id);
      try {
        if (nextStatus === 'disconnected') {
          await disconnectManagedClient(connection.backendUrl, connection.apiKey, client.id);
        } else {
          await updateManagedClientStatus(
            connection.backendUrl,
            connection.apiKey,
            client.id,
            nextStatus
          );
        }
        await connection.loadClients();
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `${client.clientName} status changed to ${nextStatus}.`,
          consultantNum: client.consultantNum,
        });
      } catch (error) {
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Could not change ${client.clientName} status: ${error.message}`,
          consultantNum: client.consultantNum,
        });
      } finally {
        setClientActionId(null);
      }
    },
    [connection, appendLog]
  );

  const handleValidateClient = useCallback(
    async (client) => {
      if (!client?.id) return;
      setClientActionId(client.id);
      setClientNotice(null);
      try {
        await validateManagedClient(connection.backendUrl, connection.apiKey, client.id);
        await connection.loadClients();
        setClientNotice({
          level: 'success',
          message: `${client.clientName} validated and active. It will be included in the next sync.`,
        });
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Credential validation completed for ${client.clientName}.`,
          consultantNum: client.consultantNum,
        });
      } catch (error) {
        setClientNotice({
          level: isSyncInProgress(error) ? 'warn' : 'error',
          message: validationFailureMessage(client, error),
        });
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Credential validation failed for ${client.clientName}: ${error.message}`,
          consultantNum: client.consultantNum,
        });
      } finally {
        setClientActionId(null);
      }
    },
    [connection, appendLog]
  );

  // Save new credentials, then validate immediately so a correct password
  // returns the client to active without a second click.
  const handleUpdateCredentials = useCallback(
    async (client, credentials) => {
      if (!client?.id) return;
      setClientActionId(client.id);
      setClientNotice(null);
      try {
        await updateManagedClientCredentials(connection.backendUrl, connection.apiKey, client.id, credentials);
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Credentials updated for ${client.clientName}. Validating…`,
          consultantNum: client.consultantNum,
        });
        try {
          await validateManagedClient(connection.backendUrl, connection.apiKey, client.id);
          appendLog({
            timestamp: new Date().toISOString(),
            level: 'info',
            message: `${client.clientName} validated and active.`,
            consultantNum: client.consultantNum,
          });
          setClientNotice({
            level: 'success',
            message: `Credentials saved. ${client.clientName} validated and active.`,
          });
        } catch (validationError) {
          setClientNotice({
            level: isSyncInProgress(validationError) ? 'warn' : 'error',
            message: `Credentials saved. ${validationFailureMessage(client, validationError)}`,
          });
          appendLog({
            timestamp: new Date().toISOString(),
            level: 'error',
            message: `Credentials saved for ${client.clientName}, but validation failed: ${validationError.message}`,
            consultantNum: client.consultantNum,
          });
          throw new Error(`Saved, but validation failed: ${validationError.message}`);
        }
      } catch (error) {
        if (!/^Saved, but validation failed/.test(error.message)) {
          appendLog({
            timestamp: new Date().toISOString(),
            level: 'error',
            message: `Could not update credentials for ${client.clientName}: ${error.message}`,
            consultantNum: client.consultantNum,
          });
        }
        throw error;
      } finally {
        await connection.loadClients();
        setClientActionId(null);
      }
    },
    [connection, appendLog]
  );

  const handleCreateClient = useCallback(
    async (clientInput) => {
      setClientActionId('create');
      try {
        const result = await createManagedClient(
          connection.backendUrl,
          connection.apiKey,
          clientInput
        );
        await connection.loadClients();
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Client ${clientInput.clientName} added. ${result.customFieldCount || 0} GHL custom fields were stored.`,
          consultantNum: clientInput.consultantNum,
        });
        return result;
      } catch (error) {
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Could not add ${clientInput.clientName || clientInput.consultantNum}: ${error.message}`,
          consultantNum: clientInput.consultantNum,
        });
        throw error;
      } finally {
        setClientActionId(null);
      }
    },
    [connection, appendLog]
  );

  const handleRemoveClient = useCallback(
    async (client) => {
      if (!client?.id) return;
      if (!window.confirm(`Remove ${client.clientName} completely from this integration? Historical sync history will remain, but the client record and encrypted credentials will be deleted.`)) return;
      setClientActionId(client.id);
      try {
        await removeManagedClient(connection.backendUrl, connection.apiKey, client.id);
        await connection.loadClients();
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'warn',
          message: `${client.clientName} was permanently removed from the integration.`,
          consultantNum: client.consultantNum,
        });
      } catch (error) {
        appendLog({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: `Could not remove ${client.clientName}: ${error.message}`,
          consultantNum: client.consultantNum,
        });
      } finally {
        setClientActionId(null);
      }
    },
    [connection, appendLog]
  );

  return (
    <div style={pageStyle}>
      <style>{globalStyles}</style>

      <Header
        memoryInfo={memoryInfo}
        serverUptime={uptime}
        isSyncing={sync.isSyncing}
        schedule={schedule.schedule}
        scheduleForm={schedule.scheduleForm}
      />

      <TabNav activeTab={activeTab} onTabChange={setActiveTab} />

      <div style={contentStyle}>
        {ghlMode ? (
          connection.connectionError ? (
            <div role="alert" style={{ marginBottom: '16px', padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b', fontSize: '13px' }}>
              {connection.connectionError}
            </div>
          ) : null
        ) : (
        <ConnectionBar
          backendUrl={connection.backendUrl}
          setBackendUrl={connection.setBackendUrl}
          apiKey={connection.apiKey}
          setApiKey={connection.setApiKey}
          isConnecting={connection.isConnecting}
          connectionError={connection.connectionError}
          onConnect={handleConnect}
        />
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            clients={connection.clients}
            syncStatus={sync.syncStatus}
            isSyncing={sync.isSyncing}
            activeClientNum={sync.activeClientNum}
            syncError={sync.syncError}
            successCount={sync.successCount}
            failCount={sync.failCount}
            totalSynced={sync.totalSynced}
            totalContacts={sync.totalContacts}
            totalErrors={sync.totalErrors}
            schedule={schedule.schedule}
            scheduleForm={schedule.scheduleForm}
            setScheduleForm={schedule.setScheduleForm}
            isEditingSchedule={schedule.isEditingSchedule}
            setIsEditingSchedule={schedule.setIsEditingSchedule}
            scheduleSaving={schedule.scheduleSaving}
            onSyncAll={handleSyncAll}
            onSyncSingle={handleSyncSingle}
            onSaveSchedule={schedule.saveSchedule}
            onToggleCron={schedule.toggleCronEnabled}
            onTabChange={setActiveTab}
          />
        )}

        {activeTab === 'clients' && (
          <ClientsTab
            clients={connection.clients}
            syncStatus={sync.syncStatus}
            isSyncing={sync.isSyncing}
            activeClientNum={sync.activeClientNum}
            syncError={sync.syncError}
            totalErrors={sync.totalErrors}
            onSyncAll={handleSyncAll}
            onSyncSingle={handleSyncSingle}
            onCsv={handleCsv}
            exportingClientNum={exportingClientNum}
            onRefresh={handleRefresh}
            onStatusChange={handleClientStatusChange}
            onValidate={handleValidateClient}
            onCreate={handleCreateClient}
            onRemove={handleRemoveClient}
            onUpdateCredentials={handleUpdateCredentials}
            clientNotice={clientNotice}
            onDismissNotice={() => setClientNotice(null)}
            clientActionId={clientActionId}
            getClientErrors={sync.getClientErrors}
          />
        )}

        {activeTab === 'sync' && (
          <SyncTab
            liveProgress={progress.liveProgress}
            isSyncing={sync.isSyncing}
            clients={connection.clients}
            onSyncAll={handleSyncAll}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            historySyncs={history.historySyncs}
            historyError={history.historyError}
            onLoadDetail={history.loadExecutionDetail}
          />
        )}

        {activeTab === 'logs' && (
          <LogsTab
            filteredLogs={logs.filteredLogs}
            logSearch={logs.logSearch}
            setLogSearch={logs.setLogSearch}
            logFilter={logs.logFilter}
            setLogFilter={logs.setLogFilter}
            logCategory={logs.logCategory}
            setLogCategory={logs.setLogCategory}
            logStatus={logs.logStatus}
            setLogStatus={logs.setLogStatus}
            logRetryable={logs.logRetryable}
            setLogRetryable={logs.setLogRetryable}
            logClientId={logs.logClientId}
            setLogClientId={logs.setLogClientId}
            logExecutionId={logs.logExecutionId}
            setLogExecutionId={logs.setLogExecutionId}
            logSince={logs.logSince}
            setLogSince={logs.setLogSince}
            logUntil={logs.logUntil}
            setLogUntil={logs.setLogUntil}
            autoScroll={logs.autoScroll}
            setAutoScroll={logs.setAutoScroll}
            onLoadMore={logs.loadLogs}
            streamState={logs.streamState}
            logsError={logs.logsError}
            lastUpdatedAt={logs.lastUpdatedAt}
          />
        )}
      </div>
    </div>
  );
}

function isSyncInProgress(error) {
  return error?.status === 409 || error?.payload?.code === 'SYNC_IN_PROGRESS';
}

// The backend refuses validation while a sync runs because validating would
// close the browser the sync is using. Say so plainly instead of a raw error.
function validationFailureMessage(client, error) {
  if (isSyncInProgress(error)) {
    return `${client.clientName} was not validated because a sync is running right now. Nothing is wrong with the client. Click Validate again after the sync finishes.`;
  }
  return `Validation failed for ${client.clientName}: ${error.message}`;
}
