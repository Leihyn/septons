/**
 * Check Polymarket resolution by searching for markets by keyword.
 * The conditionIds in Supabase are truncated, so we search gamma API by title.
 */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

interface MarketResult {
  question: string;
  conditionId: string;
  closed: boolean;
  outcomes: string[];
  outcomePrices: string[];
  endDate: string;
  winner?: string;
}

async function searchGamma(query: string): Promise<MarketResult[]> {
  const url = `https://gamma-api.polymarket.com/markets?_limit=5&title_contains=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return [];
  const data = await res.json() as any[];

  const results: MarketResult[] = [];
  for (const m of data) {
    let outcomes: string[];
    try { outcomes = typeof m.outcomes === 'string' ? JSON.parse(m.outcomes) : m.outcomes; }
    catch { outcomes = []; }

    let outcomePrices: string[];
    try { outcomePrices = typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices) : m.outcomePrices; }
    catch { outcomePrices = []; }

    results.push({
      question: m.question,
      conditionId: m.conditionId,
      closed: m.closed === true || m.closed === 'true',
      outcomes,
      outcomePrices,
      endDate: m.endDateIso || m.endDate || '',
    });
  }
  return results;
}

async function checkClobResolution(conditionId: string): Promise<string | null> {
  try {
    const res = await fetch(`https://clob.polymarket.com/markets/${conditionId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = await res.json() as any;
    const tokens = data.tokens ?? [];
    const winner = tokens.find((t: any) => t.winner === true);
    return winner ? (winner.outcome || null) : null;
  } catch {
    return null;
  }
}

const PREDICTIONS = [
  { direction: 'YES', title: 'Fed interest rates March', search: 'Fed interest rates' },
  { direction: 'NO',  title: 'Iranian regime fall by March 31', search: 'Iranian regime fall' },
  { direction: 'YES', title: 'Paradex launch token March 5', search: 'Paradex token' },
  { direction: 'NO',  title: 'Bitcoin $150,000 March', search: 'Bitcoin 150000 March' },
  { direction: 'YES', title: 'USD 1.6M Iranian rials March 31', search: 'Iranian rials' },
  { direction: 'YES', title: 'US Israel strike Iran March 6', search: 'strike Iran March' },
  { direction: 'YES', title: 'Crude Oil $80 March', search: 'Crude Oil 80 March' },
];

async function main() {
  console.log('Searching Polymarket for resolution status...\n');
  console.log(`Today: ${new Date().toISOString()}\n`);

  let resolved = 0;
  let correct = 0;

  for (const pred of PREDICTIONS) {
    console.log(`── ${pred.title} ──`);
    console.log(`  Our prediction: ${pred.direction}`);

    const markets = await searchGamma(pred.search);

    if (markets.length === 0) {
      console.log('  No matches on gamma API');
      console.log();
      continue;
    }

    for (const m of markets.slice(0, 2)) {
      console.log(`  Found: "${m.question}"`);
      console.log(`    conditionId: ${m.conditionId}`);
      console.log(`    closed: ${m.closed}`);
      console.log(`    endDate: ${m.endDate}`);
      console.log(`    outcomes: ${m.outcomes.join(' / ')}`);
      console.log(`    prices: ${m.outcomePrices.map(p => (parseFloat(p) * 100).toFixed(0) + '%').join(' / ')}`);

      if (m.conditionId) {
        const winner = await checkClobResolution(m.conditionId);
        if (winner) {
          const isCorrect = pred.direction.toUpperCase() === winner.toUpperCase();
          console.log(`    RESOLVED: winner=${winner}, ours=${pred.direction} => ${isCorrect ? 'CORRECT' : 'WRONG'}`);
          resolved++;
          if (isCorrect) correct++;
        } else {
          console.log(`    Not yet resolved on CLOB`);
        }
      }
    }
    console.log();
  }

  console.log('── Summary ──────────────────────────────────────────');
  console.log(`Checked: ${PREDICTIONS.length} predictions`);
  console.log(`Resolved: ${resolved}  Correct: ${correct}`);
  if (resolved > 0) {
    console.log(`Real accuracy so far: ${correct}/${resolved} = ${((correct / resolved) * 100).toFixed(1)}%`);
  } else {
    console.log('No markets resolved yet.');
  }
}

main().catch(e => { console.error(e); process.exit(1); });
