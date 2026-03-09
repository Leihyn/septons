/**
 * Check resolution status using multiple approaches:
 * 1. Search gamma API for recently closed markets
 * 2. Try CLOB with partial conditionIds
 * 3. Manual status check for known markets
 */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

async function fetchRecentlyClosed(): Promise<any[]> {
  const url = 'https://gamma-api.polymarket.com/markets?closed=true&limit=50&order=volume24hr&ascending=false';
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) { console.log('gamma API error:', res.status); return []; }
  return await res.json() as any[];
}

async function fetchActiveHighVolume(): Promise<any[]> {
  const url = 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=50&order=volume24hr&ascending=false';
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) { console.log('gamma API error:', res.status); return []; }
  return await res.json() as any[];
}

async function checkClob(conditionId: string): Promise<any> {
  try {
    const res = await fetch(`https://clob.polymarket.com/markets/${conditionId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

// Our predictions (from Supabase)
const OUR_PREDICTIONS = [
  { direction: 'YES', keywords: ['fed', 'interest', 'rate', 'march'], partialId: '0x257b18205f908a' },
  { direction: 'NO',  keywords: ['iranian', 'regime', 'fall'], partialId: '0x61ce3773237a94' },
  { direction: 'YES', keywords: ['paradex', 'token'], partialId: '0x121234ff2a6055' },
  { direction: 'NO',  keywords: ['bitcoin', '150'], partialId: '0x561ffbf7de21ef' },
  { direction: 'YES', keywords: ['usd', 'iranian', 'rial'], partialId: '0x32fca4a4d56d25' },
  { direction: 'YES', keywords: ['strike', 'iran', 'march 6'], partialId: '0x3205072a9cd4b1' },
  { direction: 'YES', keywords: ['crude', 'oil', '80'], partialId: '0x004c15721e0d74' },
];

function matchesPrediction(question: string, pred: typeof OUR_PREDICTIONS[0]): boolean {
  const q = question.toLowerCase();
  return pred.keywords.every(k => q.includes(k));
}

function matchesPartialId(conditionId: string, partialId: string): boolean {
  if (!conditionId || !partialId) return false;
  // partialId is "0x{first14hex}" stored as poly-{partialId}
  return conditionId.toLowerCase().startsWith(partialId.toLowerCase());
}

async function main() {
  console.log('Checking Polymarket resolution status...');
  console.log(`Today: ${new Date().toISOString()}\n`);

  // Approach 1: Fetch recently closed markets, match by keyword
  console.log('── Fetching recently closed markets ──\n');
  const closed = await fetchRecentlyClosed();
  console.log(`Found ${closed.length} recently closed markets\n`);

  let matched = 0;
  let resolved = 0;
  let correct = 0;

  for (const pred of OUR_PREDICTIONS) {
    const match = closed.find(m => {
      if (matchesPrediction(m.question || '', pred)) return true;
      if (matchesPartialId(m.conditionId || '', pred.partialId)) return true;
      return false;
    });

    if (match) {
      matched++;
      console.log(`MATCHED: "${match.question}"`);
      console.log(`  conditionId: ${match.conditionId}`);
      console.log(`  closed: ${match.closed}`);
      console.log(`  our direction: ${pred.direction}`);

      // Check CLOB for winner
      const clobData = await checkClob(match.conditionId);
      if (clobData) {
        const tokens = clobData.tokens ?? [];
        const winner = tokens.find((t: any) => t.winner === true);
        if (winner) {
          const isCorrect = pred.direction.toUpperCase() === winner.outcome?.toUpperCase();
          console.log(`  WINNER: ${winner.outcome} => ${isCorrect ? 'CORRECT' : 'WRONG'}`);
          resolved++;
          if (isCorrect) correct++;
        } else {
          console.log(`  No winner declared yet`);
        }
      }
      console.log();
    }
  }

  // Approach 2: Check active markets for our predictions
  console.log('── Checking active markets ──\n');
  const active = await fetchActiveHighVolume();
  console.log(`Found ${active.length} active high-volume markets\n`);

  for (const pred of OUR_PREDICTIONS) {
    const match = active.find(m => {
      if (matchesPrediction(m.question || '', pred)) return true;
      if (matchesPartialId(m.conditionId || '', pred.partialId)) return true;
      return false;
    });

    if (match) {
      let outcomes: string[];
      try { outcomes = typeof match.outcomes === 'string' ? JSON.parse(match.outcomes) : match.outcomes; }
      catch { outcomes = []; }

      let prices: string[];
      try { prices = typeof match.outcomePrices === 'string' ? JSON.parse(match.outcomePrices) : match.outcomePrices; }
      catch { prices = []; }

      const endDate = match.endDateIso || match.endDate;
      const daysLeft = endDate ? Math.round((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : '?';

      console.log(`ACTIVE: "${match.question}"`);
      console.log(`  conditionId: ${match.conditionId}`);
      console.log(`  our direction: ${pred.direction}`);
      console.log(`  outcomes: ${outcomes.join(' / ')}`);
      console.log(`  prices: ${prices.map(p => (parseFloat(p) * 100).toFixed(0) + '%').join(' / ')}`);
      console.log(`  closes: ${endDate} (${daysLeft}d)`);
      console.log();
    }
  }

  // Approach 3: List all markets closing within 3 days (potential quick resolutions)
  console.log('── Markets closing within 3 days ──\n');
  const allMarkets = [...closed, ...active];
  const soonClosing = active.filter(m => {
    const endDate = m.endDateIso || m.endDate;
    if (!endDate) return false;
    const daysLeft = (new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return daysLeft >= 0 && daysLeft <= 3;
  });

  for (const m of soonClosing.slice(0, 15)) {
    let outcomes: string[];
    try { outcomes = typeof m.outcomes === 'string' ? JSON.parse(m.outcomes) : m.outcomes; }
    catch { outcomes = []; }

    let prices: string[];
    try { prices = typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices) : m.outcomePrices; }
    catch { prices = []; }

    const endDate = m.endDateIso || m.endDate;
    const hrs = Math.round((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60));

    console.log(`  [${hrs}h] ${m.question}`);
    console.log(`    ${outcomes.join(' / ')} — ${prices.map((p: string) => (parseFloat(p) * 100).toFixed(0) + '%').join(' / ')}`);
    console.log(`    conditionId: ${m.conditionId}`);
  }

  console.log('\n── Summary ──────────────────────────────────────────');
  console.log(`Matched in closed: ${matched}`);
  console.log(`Resolved with winner: ${resolved}  Correct: ${correct}`);
  console.log(`Soon-closing markets available: ${soonClosing.length}`);
  if (resolved > 0) {
    console.log(`\nReal accuracy: ${correct}/${resolved} = ${((correct / resolved) * 100).toFixed(1)}%`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
