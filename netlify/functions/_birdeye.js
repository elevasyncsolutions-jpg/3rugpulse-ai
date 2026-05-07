const BASE = 'https://public-api.birdeye.so';
const CHAIN = process.env.BIRDEYE_CHAIN || 'solana';

// Server-side only. Preferred: set BIRDEYE_API_KEY in Netlify env vars.
// A fallback can be injected here for emergency private deploys, but never commit this file publicly with a real key.
const FALLBACK_API_KEY = '';

function getApiKey() {
  return process.env.BIRDEYE_API_KEY || FALLBACK_API_KEY;
}

function json(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  };
}

async function birdeye(path, params = {}, options = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    const err = new Error('Missing BIRDEYE_API_KEY');
    err.code = 'NO_KEY';
    throw err;
  }

  const url = new URL(BASE + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 6500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept: 'application/json',
        'x-chain': CHAIN,
        'X-API-KEY': apiKey,
        'x-api-key': apiKey,
      },
    });

    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }

    if (!res.ok) {
      const err = new Error(`Birdeye ${res.status}`);
      err.status = res.status;
      err.payload = data;
      throw err;
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function listFrom(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.data?.items)) return payload.data.items;
  if (Array.isArray(payload.data?.tokens)) return payload.data.tokens;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.tokens)) return payload.tokens;
  return [];
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function getAddress(t = {}) {
  return String(t.address || t.token_address || t.mint || t.id || '').trim();
}

function getLogo(t = {}) {
  return t.logoURI || t.logo_uri || t.logo || t.icon || t.image || t.tokenLogo || t.extensions?.image || t.extensions?.logoURI || '';
}

function normalizeToken(t = {}) {
  const address = getAddress(t);
  return {
    address,
    name: t.name || t.token_name || t.baseToken?.name || 'Unknown Token',
    symbol: (t.symbol || t.token_symbol || t.baseToken?.symbol || '???').toString().slice(0, 12),
    logo: getLogo(t),
    price: num(t.price || t.value || t.priceUsd || t.price_usd, 0),
    liquidity: num(t.liquidity || t.liquidity_usd || t.liquidityUsd || t.vLiquidity || t.liquidity24h, 0),
    volume24h: num(t.volume24hUSD || t.volume24h || t.v24hUSD || t.volume_24h_usd || t.trade24h, 0),
    change24h: num(t.priceChange24hPercent || t.price_change_24h_percent || t.priceChange24h || t.change24h || t.priceChangePercent24h, 0),
    rank: num(t.rank || t.trendingRank || t.sortRank, 999),
    listedAt: t.listedAt || t.listed_at || t.createdAt || t.created_at || t.blockUnixTime || null,
    raw: t,
  };
}

function securityRisk(security = {}) {
  const data = security.data || security || {};
  const flags = [];
  const bad = ['is_scam', 'isScam', 'freeze_authority', 'freezeAuthority', 'mint_authority', 'mintAuthority', 'has_mint_authority', 'has_freeze_authority'];
  for (const k of bad) if (data[k] === true || data[k] === 'true') flags.push(k.replaceAll('_', ' '));
  const ownerPct = num(data.ownerPercentage || data.owner_percentage || data.top10HolderPercent || data.top_10_holder_percent, 0);
  if (ownerPct > 40) flags.push('holder concentration');
  return { flags, raw: data };
}

function computeScore(token, securityInfo) {
  const liq = token.liquidity;
  const vol = token.volume24h;
  const chg = token.change24h;
  const rank = token.rank;
  const flags = securityInfo.flags || [];

  const liquidityPoints = Math.min(16, Math.log10(Math.max(liq, 1)) * 2.6);
  const volumePoints = Math.min(14, Math.log10(Math.max(vol, 1)) * 2.2);
  const trendPoints = Math.max(0, 10 - Math.min(10, rank / 10));
  const changePoints = Math.max(0, Math.min(8, (chg + 20) / 10));
  const momentum = Math.round(Math.min(40, liquidityPoints + volumePoints + trendPoints + changePoints));

  let safety = 38;
  safety -= flags.length * 10;
  if (liq < 5000) safety -= 12;
  if (vol > 0 && liq > 0 && vol / liq > 12) safety -= 5;
  safety = Math.max(0, Math.min(40, Math.round(safety)));

  const now = Date.now();
  let listedMs = typeof token.listedAt === 'number' ? token.listedAt * 1000 : Date.parse(token.listedAt || '');
  if (!Number.isFinite(listedMs)) listedMs = now - 2 * 3600 * 1000;
  const hours = Math.max(0, (now - listedMs) / 3600000);
  const freshness = Math.round(Math.max(4, Math.min(20, 20 - hours / 2)));

  const score = Math.max(0, Math.min(100, momentum + safety + freshness));
  let verdict = 'AVOID';
  if (score >= 78 && safety >= 25) verdict = 'WATCH';
  else if (score >= 58 && safety >= 20) verdict = 'SPECULATIVE';
  else if (flags.length || safety < 18) verdict = 'DANGER';

  const reasons = [];
  if (rank < 50) reasons.push('ranking in current Birdeye momentum feed');
  if (liq > 25000) reasons.push('usable early liquidity');
  if (vol > 50000) reasons.push('strong 24h attention');
  if (chg > 15) reasons.push('positive price acceleration');
  if (flags.length) reasons.push(`security flags: ${flags.slice(0, 2).join(', ')}`);
  if (!reasons.length) reasons.push('fresh listing with limited confirmation data');

  return { score, verdict, momentum, safety, freshness, flags, reasons };
}

module.exports = { birdeye, json, listFrom, normalizeToken, securityRisk, computeScore, getApiKey, num };
