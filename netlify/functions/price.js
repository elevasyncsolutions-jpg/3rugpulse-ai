const { birdeye, json } = require('./_birdeye');

exports.handler = async function(event) {
  if (event.httpMethod === 'OPTIONS') return json(204, {});
  const address = event.queryStringParameters?.address;
  if (!address) return json(400, { ok: false, error: 'Missing address parameter' });

  try {
    const data = await birdeye('/defi/price', { address, include_liquidity: true, ui_amount_mode: 'raw' }, { timeoutMs: 5000 });
    return json(200, { ok: true, mode: 'live', address, data });
  } catch (error) {
    return json(502, { ok: false, mode: 'error', error: error.message, detail: error.payload || null });
  }
};
