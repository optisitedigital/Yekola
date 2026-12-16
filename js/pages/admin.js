import { auth, db } from '../core/firebase-init.js';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  collection,
  getCountFromServer,
  getDocs,
  query,
  where,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const loginSection = document.getElementById('admin-login-section');
const dashboardSection = document.getElementById('admin-dashboard-section');
const loginForm = document.getElementById('admin-login-form');
const emailInput = document.getElementById('admin-email');
const passwordInput = document.getElementById('admin-password');
const loginError = document.getElementById('admin-login-error');
const loginBtn = document.getElementById('admin-login-btn');
const refreshBtn = document.getElementById('admin-refresh-btn');
const logoutBtn = document.getElementById('admin-logout-btn');

const kpiUsers = document.getElementById('kpi-users');
const kpiInstalls = document.getElementById('kpi-installs');
const kpiActive7d = document.getElementById('kpi-active-7d');
const kpiActiveToday = document.getElementById('kpi-active-today');
const chartSignups = document.getElementById('chart-signups');
const chartBlocks = document.getElementById('chart-blocks');

let failedAttempts = 0;
let lockedUntil = 0;

function showError(message) {
  if (!loginError) return;
  loginError.textContent = message;
  loginError.hidden = false;
}

function clearError() {
  if (!loginError) return;
  loginError.textContent = '';
  loginError.hidden = true;
}

function formatDayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDayLabel(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

function renderSignupsChart(dayBuckets) {
  if (!chartSignups) return;
  chartSignups.replaceChildren();

  const maxVal = Math.max(1, ...dayBuckets.map((b) => b.count));

  dayBuckets.forEach((bucket) => {
    const col = document.createElement('div');
    col.className = 'bar-col';

    const countEl = document.createElement('span');
    countEl.className = 'bar-count';
    countEl.textContent = String(bucket.count);

    const fillEl = document.createElement('div');
    fillEl.className = 'bar-fill';
    const pct = Math.max(6, Math.round((bucket.count / maxVal) * 100));
    fillEl.style.height = `${pct}%`;

    const labelEl = document.createElement('span');
    labelEl.className = 'bar-label';
    labelEl.textContent = bucket.label;

    col.appendChild(countEl);
    col.appendChild(fillEl);
    col.appendChild(labelEl);
    chartSignups.appendChild(col);
  });
}

function renderBlocksChart(blockStats) {
  if (!chartBlocks) return;
  chartBlocks.replaceChildren();

  const blocks = [
    { key: 'lire', label: 'Lire (10 niveaux)', totalLevels: 10 },
    { key: 'ecrire', label: 'Écrire (8 niveaux)', totalLevels: 8 },
    { key: 'calculer', label: 'Calculer (10 niveaux)', totalLevels: 10 }
  ];

  blocks.forEach((block) => {
    const avgPct = blockStats[block.key] || 0;

    const row = document.createElement('div');
    row.className = 'block-row';

    const head = document.createElement('div');
    head.className = 'block-row-head';

    const nameEl = document.createElement('span');
    nameEl.textContent = block.label;

    const pctEl = document.createElement('span');
    pctEl.textContent = `${avgPct}%`;

    head.appendChild(nameEl);
    head.appendChild(pctEl);

    const track = document.createElement('div');
    track.className = 'block-track';

    const fill = document.createElement('div');
    fill.className = 'block-fill';
    fill.style.width = `${avgPct}%`;

    track.appendChild(fill);
    row.appendChild(head);
    row.appendChild(track);
    chartBlocks.appendChild(row);
  });
}

async function loadDashboardStats() {
  const usersCol = collection(db, 'users');
  const installsCol = collection(db, 'installs');

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

  const [usersCountSnap, installsCountSnap, active7dSnap, activeTodaySnap, recentUsersSnap, allUsersSnap] = await Promise.all([
    getCountFromServer(usersCol),
    getCountFromServer(installsCol),
    getCountFromServer(query(usersCol, where('lastSeen', '>=', Timestamp.fromDate(sevenDaysAgo)))),
    getCountFromServer(query(usersCol, where('lastSeen', '>=', Timestamp.fromDate(startOfToday)))),
    getDocs(query(usersCol, where('createdAt', '>=', Timestamp.fromDate(sevenDaysAgo)))),
    getDocs(usersCol)
  ]);

  if (kpiUsers) kpiUsers.textContent = String(usersCountSnap.data().count || 0);
  if (kpiInstalls) kpiInstalls.textContent = String(installsCountSnap.data().count || 0);
  if (kpiActive7d) kpiActive7d.textContent = String(active7dSnap.data().count || 0);
  if (kpiActiveToday) kpiActiveToday.textContent = String(activeTodaySnap.data().count || 0);

  const buckets = [];
  const bucketMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(startOfToday.getTime() - i * 24 * 60 * 60 * 1000);
    const key = formatDayKey(d);
    const entry = { key, label: formatDayLabel(d), count: 0 };
    buckets.push(entry);
    bucketMap.set(key, entry);
  }

  recentUsersSnap.forEach((docSnap) => {
    const data = docSnap.data();
    if (data && data.createdAt && typeof data.createdAt.toDate === 'function') {
      const key = formatDayKey(data.createdAt.toDate());
      const bucket = bucketMap.get(key);
      if (bucket) bucket.count += 1;
    }
  });
  renderSignupsChart(buckets);

  const totals = { lire: 0, ecrire: 0, calculer: 0 };
  const maxLevels = { lire: 10, ecrire: 8, calculer: 10 };
  let userCount = 0;

  allUsersSnap.forEach((docSnap) => {
    userCount += 1;
    const data = docSnap.data();
    const prog = data && typeof data.progression === 'object' && data.progression !== null ? data.progression : {};
    ['lire', 'ecrire', 'calculer'].forEach((blockKey) => {
      const blockProg = prog[blockKey];
      if (blockProg && typeof blockProg === 'object') {
        const completed = Object.values(blockProg).filter((stars) => Number(stars) >= 1).length;
        totals[blockKey] += Math.min(completed, maxLevels[blockKey]) / maxLevels[blockKey];
      }
    });
  });

  const blockAverages = {
    lire: userCount ? Math.round((totals.lire / userCount) * 100) : 0,
    ecrire: userCount ? Math.round((totals.ecrire / userCount) * 100) : 0,
    calculer: userCount ? Math.round((totals.calculer / userCount) * 100) : 0
  };
  renderBlocksChart(blockAverages);
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (dashboardSection) dashboardSection.hidden = true;
    if (loginSection) loginSection.hidden = false;
    return;
  }

  try {
    const tokenResult = await user.getIdTokenResult(true);
    const isAdmin = Boolean(tokenResult && tokenResult.claims && tokenResult.claims.admin === true);

    if (!isAdmin) {
      window.location.replace('/app.html');
      return;
    }

    if (loginSection) loginSection.hidden = true;
    if (dashboardSection) dashboardSection.hidden = false;
    await loadDashboardStats();
  } catch {
    window.location.replace('/index.html');
  }
});

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();

    const now = Date.now();
    if (now < lockedUntil) {
      const seconds = Math.ceil((lockedUntil - now) / 1000);
      showError(`Trop de tentatives. Réessaie dans ${seconds} s.`);
      return;
    }

    const email = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';

    if (!email || !password) {
      showError('Email et mot de passe requis.');
      return;
    }

    if (loginBtn) loginBtn.disabled = true;

    try {
      await signInWithEmailAndPassword(auth, email, password);
      failedAttempts = 0;
    } catch {
      failedAttempts += 1;
      if (failedAttempts >= 5) {
        lockedUntil = Date.now() + 30000;
        failedAttempts = 0;
        showError('Accès temporairement bloqué (30 s).');
      } else {
        showError('Identifiants invalides.');
      }
    } finally {
      if (loginBtn) loginBtn.disabled = false;
    }
  });
}

if (refreshBtn) {
  refreshBtn.addEventListener('click', () => {
    loadDashboardStats().catch(() => {});
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    signOut(auth).catch(() => {});
  });
}
