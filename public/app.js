const state = { tokens: [], filter: 'ALL', query: '' };
const $ = (id) => document.getElementById(id);
const fmt = (n) => {
  n = Number(n || 0);
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(n < 10 ? 3 : 0);
};
const pct = (n) => `${Number(n || 0) > 0 ? '+' : ''}${Number(n || 0).toFixed(1)}%`;
const short = (a = '') => a.length > 12 ? `${a.slice(0, 5)}…${a.slice(-5)}` : a;

function fallbackLogo(t) {
  const s = (t.symbol || '?').slice(0, 2).toUpperCase();
  const hue = [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return `<div class="logo" style="background:linear-gradient(135deg,hsl(${hue} 80% 35%),hsl(${(hue+70)%360} 80% 18%))">${s}</div>`;
}

function card(t) {
  const logo = t.logo ? `<div class="logo"><img src="${t.logo}" onerror="this.parentElement.outerHTML='${fallbackLogo(t).replaceAll("'", "\\'")}'" /></div>` : fallbackLogo(t);
  const reasons = (t.reasons || []).slice(0, 2).join(' · ');
  return `<article class="token-card" data-verdict="${t.verdict}">
    <div class="token-head">
      ${logo}
      <div class="name"><b>${t.symbol}</b><span>${t.name} · ${short(t.address)}</span></div>
      <div class="badge ${t.verdict}">${t.verdict}</div>
    </div>
    <div class="score-row">
      <div class="ring" style="--score:${t.score}"><b>${t.score}</b></div>
      <div class="bars">
        <small>Momentum ${t.momentum}/40</small><div class="bar"><i style="width:${Math.min(100, t.momentum*2.5)}%"></i></div>
        <small>Safety ${t.safety}/40</small><div class="bar"><i style="width:${Math.min(100, t.safety*2.5)}%"></i></div>
        <small>Freshness ${t.freshness}/20</small><div class="bar"><i style="width:${Math.min(100, t.freshness*5)}%"></i></div>
      </div>
    </div>
    <div class="stat-grid">
      <div class="stat"><small>Liquidity</small><b>${fmt(t.liquidity)}</b></div>
      <div class="stat"><small>24h Vol</small><b>${fmt(t.volume24h)}</b></div>
      <div class="stat"><small>24h</small><b>${pct(t.change24h)}</b></div>
    </div>
    <div class="why">${reasons || 'Fresh token with limited confirmation data.'}</div>
    <div class="address">${t.address}</div>
  </article>`;
}

function render() {
  let tokens = state.tokens;
  if (state.filter !== 'ALL') tokens = tokens.filter(t => t.verdict === state.filter);
  if (state.query) {
    const q = state.query.toLowerCase();
    tokens = tokens.filter(t => [t.symbol, t.name, t.address].join(' ').toLowerCase().includes(q));
  }
  $('cards').innerHTML = tokens.length ? tokens.map(card).join('') : '<div class="status-card"><b>No tokens match this filter.</b></div>';
  $('liveCount').textContent = state.tokens.length || '--';
  $('topScore').textContent = state.tokens[0]?.score ?? '--';
}

function setStatus(kind, title, text) {
  $('statusCard').className = `status-card ${kind}`;
  $('statusCard').innerHTML = `<div class="spinner"></div><div><b>${title}</b><p>${text}</p></div>`;
}

async function loadRadar() {
  setStatus('', 'Calling live server radar…', 'This uses Netlify Functions, not browser-side Birdeye calls.');
  $('refreshBtn').disabled = true;
  try {
    const res = await fetch('/.netlify/functions/radar?ts=' + Date.now(), { cache: 'no-store' });
    const data = await res.json();
    state.tokens = data.tokens || [];
    $('modeLabel').textContent = data.mode === 'live' ? 'LIVE' : 'DEMO';
    $('apiCalls').textContent = data.apiCalls ?? 0;
    if (data.mode === 'live') setStatus('live', 'Live Birdeye data connected.', `${state.tokens.length} tokens scored. Endpoints: ${(data.endpoints || []).join(', ')}`);
    else setStatus('demo', 'Demo fallback active.', data.reason || 'No live data returned. Check BIRDEYE_API_KEY in Netlify env vars.');
    render();
  } catch (err) {
    setStatus('error', 'Netlify function failed.', err.message || 'Unknown error');
  } finally {
    $('refreshBtn').disabled = false;
  }
}

$('refreshBtn').addEventListener('click', loadRadar);
$('search').addEventListener('input', e => { state.query = e.target.value.trim(); render(); });
document.querySelectorAll('.filter').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.filter').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.filter = btn.dataset.filter;
  render();
}));

loadRadar();
setInterval(loadRadar, 60000);
