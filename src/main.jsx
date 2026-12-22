import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import GhlAppRoot from './ghl/GhlAppRoot';

// /app is the Mary Kay Sync page opened inside GHL (custom menu page).
// Every other path is the standalone admin dashboard with the access key.
const isGhlApp = /^\/app(\/|$)/.test(window.location.pathname);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isGhlApp ? <GhlAppRoot /> : <App />}
  </React.StrictMode>
);
