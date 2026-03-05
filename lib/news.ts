// ============================================================================
// News Context Fetcher
//
// Fetches recent headlines via GDELT DOC 2.0 API (completely free, no key).
// Used by Market Scout to give Claude current context before analysing markets.
// ============================================================================

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

export interface Headline {
  title: string;
  source: string;
  publishedAt: string;
  url: string;
}

type GdeltArticle = {
  title?: string;
  domain?: string;
  seendate?: string;
  url?: string;
};

/**
 * Fetches the top N recent headlines from GDELT covering world news.
 * Returns an empty array on failure — never throws.
 */
export async function fetchHeadlines(limit = 20): Promise<Headline[]> {
  try {
    // GDELT DOC 2.0 — top news in English, last 24 hours, sorted by tone
    const url =
      `https://api.gdeltproject.org/api/v2/doc/doc` +
      `?query=sourcelang:english` +
      `&mode=ArtList` +
      `&maxrecords=${limit}` +
      `&timespan=1440` +   // last 24 hours (minutes)
      `&sort=DateDesc` +
      `&format=json`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) return [];

    const data = (await res.json()) as { articles?: GdeltArticle[] };
    return (data.articles ?? [])
      .filter(a => a.title)
      .slice(0, limit)
      .map(a => ({
        title:       a.title!.trim(),
        source:      a.domain ?? 'unknown',
        publishedAt: a.seendate ?? '',
        url:         a.url ?? '',
      }));
  } catch {
    return [];
  }
}

/**
 * Formats headlines into a compact string for inclusion in a prompt.
 */
export function formatHeadlines(headlines: Headline[]): string {
  if (!headlines.length) return '';
  return (
    `Recent headlines (last 24h):\n` +
    headlines.map((h, i) => `${i + 1}. ${h.title} [${h.source}]`).join('\n')
  );
}

// ─── Market-matched headlines ─────────────────────────────────────────────

const STOP_WORDS = new Set([
  'will', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or',
  'be', 'by', 'is', 'it', 'its', 'this', 'that', 'with', 'from', 'before',
  'after', 'above', 'below', 'more', 'less', 'than', 'have', 'has', 'had',
  'not', 'end', 'close', 'reach', 'hit', 'go', 'up', 'down', 'over', 'under',
  'within', 'day', 'week', 'month', 'year', 'quarter', 'per', 'percent',
  'times', 'most', 'any',
]);

/**
 * Extracts meaningful search terms from a prediction market title.
 * "Will the Fed hold rates at the March FOMC meeting?" → ["Fed", "rates", "March", "FOMC"]
 */
export function extractKeyTerms(marketTitle: string): string[] {
  const cleaned = marketTitle.replace(/[^\w\s$]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned
    .split(' ')
    .filter(w => w.length >= 2)
    .filter(w => !STOP_WORDS.has(w.toLowerCase()))
    .filter(w => {
      const isAcronym    = w === w.toUpperCase() && /[A-Z]/.test(w);
      const isProperNoun = /^[A-Z]/.test(w);
      const isNumber     = /^\d/.test(w);
      const isDollarAmt  = w.startsWith('$');
      return isAcronym || isProperNoun || isNumber || isDollarAmt;
    })
    .slice(0, 5);
}

/**
 * Fetches headlines from GDELT matching key terms in a market title.
 * Returns up to 3 headlines from the last 24 hours. Returns [] on any error.
 */
export async function fetchMatchedHeadlines(marketTitle: string): Promise<Headline[]> {
  const terms = extractKeyTerms(marketTitle);
  if (terms.length === 0) return [];

  const url =
    `https://api.gdeltproject.org/api/v2/doc/doc` +
    `?query=${encodeURIComponent(terms.join(' '))}` +
    `&mode=artlist&maxrecords=5&format=json&timespan=24H&sourcelang=english`;

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { articles?: GdeltArticle[] };
    return (data.articles ?? []).slice(0, 3).map(a => ({
      title:       (a.title ?? '').trim(),
      source:      a.domain ?? 'unknown',
      publishedAt: a.seendate ?? '',
      url:         a.url ?? '',
    }));
  } catch {
    return [];
  }
}

/**
 * Format a GDELT seendate (YYYYMMDDHHMMSS) for display.
 * "20260304143000" → "Mar 4, 2026"
 */
export function formatGdeltDate(seendate: string): string {
  if (!seendate || seendate.length < 8) return seendate;
  try {
    return new Date(`${seendate.slice(0, 4)}-${seendate.slice(4, 6)}-${seendate.slice(6, 8)}`)
      .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return seendate;
  }
}
