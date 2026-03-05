/**
 * Chainlink Functions: resolve-signal.js
 *
 * Runs in the Chainlink DON (decentralized oracle network).
 * Receives: args[0]=marketId, args[1]=platform, args[2]=direction
 * Returns:  0 (incorrect), 1 (correct), 2 (market not yet resolved)
 *
 * The result is passed to AccuracyLedger.fulfillRequest() by the FunctionsRouter.
 * Nobody can call fulfillRequest() directly — only the DON.
 *
 * Sources queried:
 *   - "mock"      → MockMarket contract on Tenderly (via RPC eth_call)
 *   - "kalshi"    → Kalshi trading API v2
 *   - "polymarket" → Polymarket CLOB API
 *
 * Return values:
 *   0 = signal was WRONG (direction ≠ market result)
 *   1 = signal was CORRECT (direction = market result)
 *   2 = market not yet resolved (Automation will retry)
 */

const [marketId, platform, direction] = args;

// ─── Helpers ──────────────────────────────────────────────────────────────

const UNRESOLVED = Functions.encodeUint256(2);
const CORRECT    = Functions.encodeUint256(1);
const WRONG      = Functions.encodeUint256(0);

function isCorrect(winner) {
  if (!winner) return null; // unresolved
  return winner.toUpperCase() === direction.toUpperCase() ? CORRECT : WRONG;
}

// ─── Mock platform (Tenderly Virtual TestNet) ─────────────────────────────

async function resolveMock() {
  // MockMarket.getResult(string) selector: keccak256("getResult(string)")[0:4] = 0x8d10b6b5
  // Encode the marketId as a string ABI argument
  const selector  = '0x8d10b6b5';
  const offset    = '0000000000000000000000000000000000000000000000000000000000000020';
  const len       = marketId.length.toString(16).padStart(64, '0');
  const encoded   = Buffer.from(marketId).toString('hex').padEnd(Math.ceil(marketId.length / 32) * 64, '0');
  const calldata  = selector + offset + len + encoded;

  const mockMarketAddress = secrets.MOCK_MARKET_ADDRESS;
  const tenderlyRpc       = secrets.TENDERLY_RPC_URL;

  const res = await Functions.makeHttpRequest({
    url: tenderlyRpc,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    data: JSON.stringify({
      jsonrpc: '2.0',
      method:  'eth_call',
      params:  [{ to: mockMarketAddress, data: calldata }, 'latest'],
      id:      1,
    }),
  });

  if (res.error || !res.data?.result) return null;

  // Decode ABI-encoded string from eth_call result
  const hex = res.data.result.slice(2); // strip 0x
  if (hex.length < 128) return null;    // empty string → unresolved

  // String starts at offset 0x20, length at 0x20, data after
  const strLen = parseInt(hex.slice(64, 128), 16);
  if (strLen === 0) return null;

  const strHex = hex.slice(128, 128 + strLen * 2);
  return Buffer.from(strHex, 'hex').toString('utf8').toUpperCase(); // "YES" or "NO"
}

// ─── Kalshi ───────────────────────────────────────────────────────────────

async function resolveKalshi() {
  const url = `https://trading-api.kalshi.com/trade-api/v2/markets/${marketId}`;
  const res = await Functions.makeHttpRequest({ url });

  if (res.error || !res.data?.market) return null;

  const market = res.data.market;
  if (market.status !== 'finalized' && market.status !== 'resolved') return null;

  // result is "yes" or "no"
  const result = market.result;
  if (!result) return null;

  return result.toUpperCase(); // "YES" or "NO"
}

// ─── Polymarket ───────────────────────────────────────────────────────────

async function resolvePolymarket() {
  const url = `https://clob.polymarket.com/markets/${marketId}`;
  const res = await Functions.makeHttpRequest({ url });

  if (res.error || !res.data) return null;

  // Polymarket tokens array — find the winner
  const tokens = res.data.tokens ?? [];
  const winner = tokens.find(t => t.winner === true);
  if (!winner) return null;

  return winner.outcome?.toUpperCase(); // "YES" or "NO"
}

// ─── Router ───────────────────────────────────────────────────────────────

let winner;

try {
  switch (platform) {
    case 'mock':
      winner = await resolveMock();
      break;
    case 'kalshi':
      winner = await resolveKalshi();
      break;
    case 'polymarket':
      winner = await resolvePolymarket();
      break;
    default:
      // Unknown platform — return unresolved, don't penalize
      return UNRESOLVED;
  }
} catch (e) {
  // Network error — return unresolved so Automation retries
  return UNRESOLVED;
}

if (!winner) return UNRESOLVED;

return isCorrect(winner);
