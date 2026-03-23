/* ══════════════════════════════════════════════════════════
   SMART ENERGY MONITOR  —  script.js
   All element IDs verified against index.html
   ══════════════════════════════════════════════════════════ */
'use strict';

/* ── CONFIG ────────────────────────────────────────────────── */
const CFG = {
  API:           'http://192.168.23.35',
  POLL_MS:       2000,
  MAX_PTS:       30,
  TEMP_ALERT:    35,
  CURRENT_ALERT: 2,
  TEMP_MAX:      50,
  CURRENT_MAX:   5,
};

/* ── STATE ─────────────────────────────────────────────────── */
const S = {
  prevTemp:    null,
  prevCurrent: null,
  polls:       0,
  errors:      0,
  startMs:     Date.now(),
};

/* ── DOM REFERENCES  (IDs must match index.html exactly) ───── */
const el = {
  loader:       document.getElementById('loader'),
  dashboard:    document.getElementById('dashboard'),
  clock:        document.getElementById('clock'),
  connBadge:    document.getElementById('connBadge'),
  connDot:      document.getElementById('connDot'),
  connLabel:    document.getElementById('connLabel'),
  alertBanner:  document.getElementById('alertBanner'),
  alertDetail:  document.getElementById('alertDetail'),
  statusPill:   document.getElementById('statusPill'),
  sDot:         document.getElementById('sDot'),
  sText:        document.getElementById('sText'),
  lastUpdate:   document.getElementById('lastUpdate'),
  tempVal:      document.getElementById('tempVal'),
  currentVal:   document.getElementById('currentVal'),
  tempBar:      document.getElementById('tempBar'),
  currentBar:   document.getElementById('currentBar'),
  tempTrend:    document.getElementById('tempTrend'),
  currentTrend: document.getElementById('currentTrend'),
  cardTemp:     document.getElementById('cardTemp'),
  cardCurrent:  document.getElementById('cardCurrent'),
  sysOrb:       document.getElementById('sysOrb'),
  sysText:      document.getElementById('sysText'),
  uptimeVal:    document.getElementById('uptimeVal'),
  pollsVal:     document.getElementById('pollsVal'),
  errorsVal:    document.getElementById('errorsVal'),
};

/* ── SPARKLINE FACTORY ─────────────────────────────────────── */
function makeSparkline(canvasId, color) {
  const ctx = document.getElementById(canvasId).getContext('2d');
  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        data: [],
        borderColor: color,
        borderWidth: 1.5,
        pointRadius: 0,
        tension: 0.4,
        fill: true,
        backgroundColor: hexAlpha(color, 0.1),
      }],
    },
    options: {
      responsive: false,
      animation: { duration: 350 },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales:  { x: { display: false }, y: { display: false } },
    },
  });
}

function hexAlpha(hex, a) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}

const sparkTemp    = makeSparkline('sparkTemp',    '#00e5ff');
const sparkCurrent = makeSparkline('sparkCurrent', '#9b59ff');

/* ── MAIN CHART ────────────────────────────────────────────── */
const mainCtx = document.getElementById('mainChart').getContext('2d');

function gradient(ctx, chart, r, g, b) {
  const gr = ctx.createLinearGradient(0, 0, 0, chart.height || 300);
  gr.addColorStop(0,   `rgba(${r},${g},${b},0.22)`);
  gr.addColorStop(0.5, `rgba(${r},${g},${b},0.05)`);
  gr.addColorStop(1,   `rgba(${r},${g},${b},0)`);
  return gr;
}

const mainChart = new Chart(mainCtx, {
  type: 'line',
  data: {
    labels: [],
    datasets: [
      {
        label: 'Temperature (°C)',
        data: [],
        borderColor: '#00e5ff',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: '#00e5ff',
        tension: 0.4,
        fill: true,
        backgroundColor: (ctx) => gradient(ctx.chart.ctx, ctx.chart, 0, 229, 255),
        yAxisID: 'yT',
      },
      {
        label: 'Current (A)',
        data: [],
        borderColor: '#9b59ff',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: '#9b59ff',
        tension: 0.4,
        fill: true,
        backgroundColor: (ctx) => gradient(ctx.chart.ctx, ctx.chart, 155, 89, 255),
        yAxisID: 'yC',
      },
    ],
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 550, easing: 'easeInOutQuart' },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(5,8,20,0.93)',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        titleColor: 'rgba(200,212,232,0.6)',
        bodyColor: '#e8edf5',
        titleFont: { family: "'DM Mono', monospace", size: 11 },
        bodyFont:  { family: "'DM Mono', monospace", size: 12 },
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (c) => ` ${c.dataset.label}: ${c.parsed.y != null ? c.parsed.y.toFixed(2) : '—'}`,
        },
      },
    },
    scales: {
      x: {
        grid:  { color: 'rgba(255,255,255,0.04)', drawTicks: false },
        ticks: {
          color: 'rgba(160,178,210,0.38)',
          font:  { family: "'DM Mono', monospace", size: 10 },
          maxRotation: 0, maxTicksLimit: 8,
        },
        border: { color: 'rgba(255,255,255,0.06)' },
      },
      yT: {
        type: 'linear', position: 'left',
        grid:  { color: 'rgba(255,255,255,0.04)', drawTicks: false },
        ticks: {
          color: 'rgba(0,229,255,0.5)',
          font:  { family: "'DM Mono', monospace", size: 10 },
          callback: (v) => v.toFixed(0) + '°',
        },
        border: { color: 'rgba(0,229,255,0.1)' },
      },
      yC: {
        type: 'linear', position: 'right',
        grid: { drawOnChartArea: false, drawTicks: false },
        ticks: {
          color: 'rgba(155,89,255,0.5)',
          font:  { family: "'DM Mono', monospace", size: 10 },
          callback: (v) => v.toFixed(1) + 'A',
        },
        border: { color: 'rgba(155,89,255,0.1)' },
      },
    },
  },
});

/* ── HELPERS ───────────────────────────────────────────────── */

// Animated counter
function animCount(elem, from, to, dec, ms) {
  if (from === null) { elem.textContent = to.toFixed(dec); return; }
  const t0   = performance.now();
  const diff = to - from;
  (function step(now) {
    const p = Math.min((now - t0) / ms, 1);
    const e = 1 - Math.pow(1 - p, 3); // ease-out-cubic
    elem.textContent = (from + diff * e).toFixed(dec);
    if (p < 1) requestAnimationFrame(step);
    else elem.textContent = to.toFixed(dec);
  })(t0);
}

// Trend HTML
function trendHTML(cur, prev, unit) {
  if (prev === null) return '&mdash;';
  const d = cur - prev;
  if (Math.abs(d) < 0.005) return '→ stable';
  const arrow = d > 0 ? '↑' : '↓';
  const color = d > 0 ? '#ff3b5c' : '#00ffa3';
  return `<span style="color:${color}">${arrow} ${Math.abs(d).toFixed(2)} ${unit}</span>`;
}

// Push to sparkline
function pushSpark(chart, val) {
  chart.data.datasets[0].data.push(val);
  chart.data.labels.push('');
  if (chart.data.datasets[0].data.length > 20) {
    chart.data.datasets[0].data.shift();
    chart.data.labels.shift();
  }
  chart.update('none');
}

// Push to main chart
function pushMain(label, temp, current) {
  const d = mainChart.data;
  d.labels.push(label);
  d.datasets[0].data.push(temp);
  d.datasets[1].data.push(current);
  if (d.labels.length > CFG.MAX_PTS) {
    d.labels.shift();
    d.datasets[0].data.shift();
    d.datasets[1].data.shift();
  }
  mainChart.update();
}

/* ── RENDER DATA ───────────────────────────────────────────── */
function render(data) {
  const temp    = parseFloat(data.temperature);
  const current = parseFloat(data.current);
  const status  = data.status || 'NORMAL';
  const isAlert = temp > CFG.TEMP_ALERT || current > CFG.CURRENT_ALERT;
  const timeStr = new Date().toLocaleTimeString('en-US', { hour12: false });

  /* Values */
  animCount(el.tempVal,    S.prevTemp,    temp,    2, 400);
  animCount(el.currentVal, S.prevCurrent, current, 2, 400);

  /* Bars */
  el.tempBar.style.width    = Math.min(temp    / CFG.TEMP_MAX    * 100, 100) + '%';
  el.currentBar.style.width = Math.min(current / CFG.CURRENT_MAX * 100, 100) + '%';
  el.tempBar.classList.toggle('overload',    temp    > CFG.TEMP_ALERT);
  el.currentBar.classList.toggle('overload', current > CFG.CURRENT_ALERT);

  /* Card alert highlight */
  el.cardTemp.classList.toggle('card-alert',    temp    > CFG.TEMP_ALERT);
  el.cardCurrent.classList.toggle('card-alert', current > CFG.CURRENT_ALERT);

  /* Trends */
  el.tempTrend.innerHTML    = trendHTML(temp,    S.prevTemp,    '°C');
  el.currentTrend.innerHTML = trendHTML(current, S.prevCurrent, 'A');

  /* Alert banner */
  if (isAlert) {
    const msgs = [];
    if (temp    > CFG.TEMP_ALERT)    msgs.push(`Temp: ${temp.toFixed(2)}°C  (limit ${CFG.TEMP_ALERT}°C)`);
    if (current > CFG.CURRENT_ALERT) msgs.push(`Current: ${current.toFixed(2)} A  (limit ${CFG.CURRENT_ALERT} A)`);
    el.alertDetail.textContent = msgs.join('   ·   ');
    el.alertBanner.classList.remove('hidden');
  } else {
    el.alertBanner.classList.add('hidden');
  }

  /* Status pill */
  el.statusPill.className = 'status-pill ' + (isAlert ? 'alert' : 'stable');
  el.sText.textContent    = isAlert ? 'ALERT' : status;

  /* System orb */
  el.sysOrb.className  = 'sys-orb'  + (isAlert ? ' orb-alert' : '');
  el.sysText.className = 'sys-text' + (isAlert ? ' alert' : '');
  el.sysText.textContent = isAlert ? 'ALERT' : status;

  /* Connection badge */
  el.connBadge.className  = 'conn-badge ok';
  el.connLabel.textContent = 'Connected';

  /* Sparklines */
  pushSpark(sparkTemp,    temp);
  pushSpark(sparkCurrent, current);

  /* Main chart */
  pushMain(timeStr, temp, current);

  /* Meta */
  el.lastUpdate.textContent = 'Last update: ' + timeStr;
  el.pollsVal.textContent   = String(S.polls);

  /* Save previous */
  S.prevTemp    = temp;
  S.prevCurrent = current;
}

/* ── ERROR HANDLING ────────────────────────────────────────── */
let toastEl = null;

function showError(msg) {
  el.connBadge.className   = 'conn-badge err';
  el.connLabel.textContent = 'API Error';
  el.statusPill.className  = 'status-pill offline';
  el.sText.textContent     = 'OFFLINE';
  el.sysOrb.className      = 'sys-orb orb-offline';
  el.sysText.className     = 'sys-text offline';
  el.sysText.textContent   = 'OFFLINE';
  el.errorsVal.textContent = String(S.errors);

  /* Toast */
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'error-toast';
    document.body.appendChild(toastEl);
  }
  const hint = msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('failed')
    ? ' — Add CORS headers to ESP32'
    : '';
  toastEl.textContent = '⚠  ' + msg + hint;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 5000);
}

/* ── FETCH ─────────────────────────────────────────────────── */
async function fetchData() {
  S.polls++;
  try {
    const res = await fetch(CFG.API, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (typeof data.temperature !== 'number' || typeof data.current !== 'number') {
      throw new Error('Unexpected response shape');
    }
    render(data);
  } catch (err) {
    S.errors++;
    showError(err.message || 'Could not reach ESP32');
  }
}

/* ── CLOCK + UPTIME ────────────────────────────────────────── */
function tick() {
  el.clock.textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
  const sec = Math.floor((Date.now() - S.startMs) / 1000);
  const h   = String(Math.floor(sec / 3600)).padStart(2, '0');
  const m   = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s   = String(sec % 60).padStart(2, '0');
  el.uptimeVal.textContent = `${h}:${m}:${s}`;
}

/* ── BOOT ──────────────────────────────────────────────────── */
(function boot() {
  /* Show dashboard after loader animation regardless of API state */
  setTimeout(function () {
    el.loader.classList.add('fade-out');
    setTimeout(function () {
      el.loader.style.display = 'none';
      el.dashboard.classList.remove('hidden');
    }, 650);

    /* Start clock immediately */
    tick();
    setInterval(tick, 1000);

    /* First fetch after dashboard reveal, then poll every 2 s */
    setTimeout(function () {
      fetchData();
      setInterval(fetchData, CFG.POLL_MS);
    }, 400);
  }, 1800);
})();