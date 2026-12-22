/**
 * GHL app: sign-in through GHL and calls to the Mary Kay Sync page API.
 */

/**
 * Ask GHL (the parent window) for the signed-in user's data. GHL answers with
 * an encrypted string that only the backend can read, so the origin of the
 * reply does not need to be trusted here: the backend rejects anything not
 * encrypted with the app's secret. (GBG's white-label domain also varies.)
 */
export function requestGhlUserData(timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || window.parent === window) {
      const error = new Error('Open Mary Kay Sync from the menu inside your account.');
      error.code = 'NOT_IN_GHL';
      reject(error);
      return;
    }
    const timer = setTimeout(() => {
      window.removeEventListener('message', onMessage);
      const error = new Error('Your account did not respond. Reload the page.');
      error.code = 'GHL_TIMEOUT';
      reject(error);
    }, timeoutMs);
    function onMessage(event) {
      const data = event.data;
      if (data && data.message === 'REQUEST_USER_DATA_RESPONSE' && data.payload) {
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(data.payload);
      }
    }
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ message: 'REQUEST_USER_DATA' }, '*');
  });
}

async function request(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${String(baseUrl || '').replace(/\/+$/, '')}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (cause) {
    const error = new Error('We could not reach Mary Kay Sync. Check your internet connection and reload.');
    error.code = 'NETWORK';
    error.cause = cause;
    throw error;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status}).`);
    error.status = res.status;
    error.code = data.code;
    error.payload = data;
    throw error;
  }
  return data;
}

export function exchangeGhlSession(baseUrl, encryptedData) {
  return request(baseUrl, '/api/app/session', { method: 'POST', body: { encryptedData } });
}

export function createAppApi(baseUrl, getToken) {
  const call = (path, options = {}) => request(baseUrl, path, { ...options, token: getToken() });
  return {
    status: () => call('/api/app/status'),
    history: () => call('/api/app/history'),
    errors: () => call('/api/app/errors'),
    saveLogin: (consultantNum, password) =>
      call('/api/app/credentials', { method: 'POST', body: { consultantNum, password } }),
    syncNow: () => call('/api/app/sync', { method: 'POST', body: {} }),
  };
}
