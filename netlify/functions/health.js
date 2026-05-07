const { json, getApiKey } = require('./_birdeye');

exports.handler = async function(event) {
  if (event.httpMethod === 'OPTIONS') return json(204, {});
  return json(200, {
    ok: true,
    app: 'RugPulse AI',
    mode: getApiKey() ? 'server-live-ready' : 'missing-key',
    chain: process.env.BIRDEYE_CHAIN || 'solana',
    time: new Date().toISOString(),
  });
};
