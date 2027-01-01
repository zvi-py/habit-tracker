/* ==========================================================================
   Habit Tracker — Cross-Device Cloud Sync Client (Cloudflare Worker + D1)
   ========================================================================== */

window.OrbitSync = (() => {
  const API_BASE = 'https://habit-tracker-sync.zvii.workers.dev';
  const TOKEN_KEY = 'habit_tracker_sync_token_v1';
  const EMAIL_KEY = 'habit_tracker_sync_email_v1';

  let pushTimer = null;

  function getSession() {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const email = localStorage.getItem(EMAIL_KEY);
      if (token && email) return { token, email };
    } catch {
      // Ignore storage issues
    }
    return null;
  }

  function saveSession(token, email) {
    try {
      if (token && email) {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(EMAIL_KEY, email);
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(EMAIL_KEY);
      }
    } catch {
      // Ignore storage issues
    }
  }

  async function request(path, options = {}) {
    const sess = getSession();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (sess && sess.token) {
      headers.Authorization = `Bearer ${sess.token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  async function register(email, password, localState) {
    const res = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, state: localState }),
    });
    if (res.ok && res.data.token && res.data.user) {
      saveSession(res.data.token, res.data.user.email);
    }
    return res;
  }

  async function login(email, password, localState) {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, state: localState }),
    });
    if (res.ok && res.data.token && res.data.user) {
      saveSession(res.data.token, res.data.user.email);
    }
    return res;
  }

  async function logout() {
    const sess = getSession();
    if (sess) {
      await request('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    saveSession(null, null);
  }

  async function pullState() {
    const sess = getSession();
    if (!sess) return { ok: false, unauthenticated: true };
    const res = await request('/api/state', { method: 'GET' });
    if (res.status === 401) {
      saveSession(null, null);
    }
    return res;
  }

  async function pushState(state) {
    const sess = getSession();
    if (!sess) return { ok: false, unauthenticated: true };
    const res = await request('/api/state', {
      method: 'PUT',
      body: JSON.stringify({ state }),
    });
    if (res.status === 401) {
      saveSession(null, null);
    }
    return res;
  }

  function schedulePush(getStateFn, onStatus) {
    const sess = getSession();
    if (!sess) return;
    if (onStatus) onStatus('syncing');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      const res = await pushState(getStateFn());
      if (onStatus) {
        onStatus(res.ok ? 'synced' : res.status === 401 ? 'signed_out' : 'offline');
      }
    }, 350);
  }

  function bindUI({ triggerBtn, getState, onCloudState }) {
    const dialog = document.getElementById('syncDialog');
    const closeBtn = document.getElementById('closeSyncBtn');
    const authForm = document.getElementById('syncAuthForm');
    const emailInput = document.getElementById('syncEmailInput');
    const passInput = document.getElementById('syncPassInput');
    const registerBtn = document.getElementById('syncRegisterBtn');
    const errorMsg = document.getElementById('syncErrorMsg');
    const signedInBox = document.getElementById('syncSignedInBox');
    const accountEmailEl = document.getElementById('syncAccountEmail');
    const syncNowBtn = document.getElementById('syncNowBtn');
    const logoutBtn = document.getElementById('syncLogoutBtn');

    function setBadge(statusText) {
      if (!triggerBtn) return;
      const sess = getSession();
      if (!sess) {
        triggerBtn.textContent = 'Sync';
        triggerBtn.classList.remove('is-synced');
        return;
      }
      if (statusText === 'syncing') {
        triggerBtn.textContent = 'Syncing…';
      } else if (statusText === 'offline') {
        triggerBtn.textContent = 'Offline';
      } else {
        triggerBtn.textContent = 'Synced ✓';
        triggerBtn.classList.add('is-synced');
      }
    }

    function refreshDialog() {
      const sess = getSession();
      errorMsg.hidden = true;
      if (sess) {
        authForm.hidden = true;
        signedInBox.hidden = false;
        accountEmailEl.textContent = sess.email;
      } else {
        authForm.hidden = false;
        signedInBox.hidden = true;
      }
      setBadge('synced');
    }

    function showError(msg) {
      errorMsg.textContent = msg || 'Unable to sync. Try again.';
      errorMsg.hidden = false;
    }

    async function handleAuth(isRegister) {
      const email = emailInput.value.trim();
      const pass = passInput.value;
      if (!email || pass.length < 6) {
        showError('Enter a valid email and password (at least 6 characters).');
        return;
      }
      errorMsg.hidden = true;
      const res = isRegister
        ? await register(email, pass, getState())
        : await login(email, pass, getState());
      if (!res.ok) {
        showError(res.data && res.data.error ? res.data.error : 'Authentication failed.');
        return;
      }
      if (res.data && res.data.state && onCloudState) {
        onCloudState(res.data.state);
      }
      refreshDialog();
      dialog.close();
    }

    if (triggerBtn) {
      triggerBtn.addEventListener('click', () => {
        refreshDialog();
        dialog.showModal();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());

    if (authForm) {
      authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleAuth(false);
      });
    }
    if (registerBtn) {
      registerBtn.addEventListener('click', () => handleAuth(true));
    }

    if (syncNowBtn) {
      syncNowBtn.addEventListener('click', async () => {
        setBadge('syncing');
        const pull = await pullState();
        if (pull.ok && pull.data && pull.data.state && onCloudState) {
          onCloudState(pull.data.state);
          setBadge('synced');
        } else {
          const push = await pushState(getState());
          setBadge(push.ok ? 'synced' : 'offline');
        }
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await logout();
        refreshDialog();
      });
    }

    refreshDialog();

    // Auto-pull latest cloud state on page load if signed in
    if (getSession()) {
      pullState().then((res) => {
        if (res.ok && res.data && res.data.state && onCloudState) {
          const local = getState();
          const cloudTime = Date.parse(res.data.updatedAt || res.data.state.updatedAt || 0);
          const localTime = Date.parse(local.updatedAt || 0);
          const localHasLogs = Object.keys(local.logs || {}).length > 0;
          if (!localHasLogs || cloudTime >= localTime) {
            onCloudState(res.data.state);
          } else {
            pushState(local);
          }
          setBadge('synced');
        } else if (res.status === 401) {
          setBadge('signed_out');
        }
      }).catch(() => setBadge('offline'));
    }

    return {
      notifyChange: () => schedulePush(getState, setBadge),
    };
  }

  return {
    API_BASE,
    getSession,
    register,
    login,
    logout,
    pullState,
    pushState,
    schedulePush,
    bindUI,
  };
})();
