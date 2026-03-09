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
 * Fetches headlines from Google News RSS. Free, no key, reliable.
 * Returns empty array on failure — never throws.
 */
async function fetchGoogleNewsRss(query: string, limit: number): Promise<Headline[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const xml = await res.text();

    // Simple XML parse — extract <item> blocks
    const items: Headline[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null && items.length < limit) {
      const block = match[1];
      const title = block.match(/<title>(.*?)<\/title>/)?.[1]?.replace(/<!\[CDATA\[(.*?)\]\]>/, '$1').trim();
      const link = block.match(/<link>(.*?)<\/link>/)?.[1]?.trim();
      const source = block.match(/<source[^>]*>(.*?)<\/source>/)?.[1]?.trim();
      const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]?.trim();
      if (title) {
        items.push({
          title: title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"'),
          source: source ?? 'Google News',
          publishedAt: pubDate ?? '',
          url: link ?? '',
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * Fetches the top N recent headlines. Tries GDELT first, falls back to Google News RSS.
 * Returns an empty array on failure — never throws.
 */
export async function fetchHeadlines(limit = 20): Promise<Headline[]> {
  // Try GDELT first
  try {
    const url =
      `https://api.gdeltproject.org/api/v2/doc/doc` +
      `?query=sourcelang:english` +
      `&mode=ArtList` +
      `&maxrecords=${limit}` +
      `&timespan=1440` +
      `&sort=DateDesc` +
      `&format=json`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (res.ok) {
      const data = (await res.json()) as { articles?: GdeltArticle[] };
      const articles = (data.articles ?? [])
        .filter(a => a.title)
        .slice(0, limit)
        .map(a => ({
          title:       a.title!.trim(),
          source:      a.domain ?? 'unknown',
          publishedAt: a.seendate ?? '',
          url:         a.url ?? '',
        }));
      if (articles.length > 0) return articles;
    }
  } catch { /* fall through to Google News */ }

  // Fallback: Google News RSS
  return fetchGoogleNewsRss('prediction markets OR economy OR geopolitics', limit);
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

  const query = terms.join(' ');

  // Try GDELT first
  try {
    const url =
      `https://api.gdeltproject.org/api/v2/doc/doc` +
      `?query=${encodeURIComponent(query)} sourcelang:english` +
      `&mode=artlist&maxrecords=5&format=json&timespan=24H`;

    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36' },
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const data = (await res.json()) as { articles?: GdeltArticle[] };
      const articles = (data.articles ?? []).slice(0, 3).map(a => ({
        title:       (a.title ?? '').trim(),
        source:      a.domain ?? 'unknown',
        publishedAt: a.seendate ?? '',
        url:         a.url ?? '',
      }));
      if (articles.length > 0) return articles;
    }
  } catch { /* fall through */ }

  // Fallback: Google News RSS
  return fetchGoogleNewsRss(query, 3);
}

// ─── Trending topics extraction ──────────────────────────────────────────

const TRENDING_STOP = new Set([
  ...STOP_WORDS,
  'market', 'price', 'could', 'would', 'should', 'says', 'said',
  'new', 'may', 'march', 'april', 'june', 'january', 'february',
  'first', 'last', 'next', 'back', 'just', 'also', 'still', 'even',
  'world', 'news', 'report', 'reuters', 'bbc', 'cnn', 'company',
  'according', 'amid', 'against', 'between', 'during', 'into',
  'large', 'largest', 'high', 'low', 'change', 'fall', 'rise',
  'decrease', 'increase', 'cap', 'make', 'made', 'other', 'every',
  'take', 'taken', 'get', 'got', 'set', 'see', 'seen', 'two',
  'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'here', 'there', 'where', 'when', 'what', 'which', 'who', 'how',
  'about', 'been', 'being', 'these', 'those', 'each', 'some',
]);

// Merge related terms (e.g. "Iranian" → "Iran")
const TERM_ALIASES: Record<string, string> = {
  'Iranian': 'Iran',
  'Iranians': 'Iran',
  'Bitcoin': 'BTC',
  'Bitcoins': 'BTC',
  'Federal': 'Fed',
  'Reserve': 'Fed',
  'Oilers': 'Oilers',
  'Hurricanes': 'Hurricanes',
  'Amazon': 'AMZN',
  'Israeli': 'Israel',
  'Israelis': 'Israel',
  'Trump': 'Trump',
  'Trumps': 'Trump',
};

export interface TrendingTopic {
  term: string;
  count: number;
  signalCount: number;
}

/**
 * Extracts trending topics from headlines + signal titles.
 * Returns top N entities ranked by combined frequency.
 */
export function extractTrending(
  headlines: Headline[],
  signalTitles: string[],
  limit = 8
): TrendingTopic[] {
  const counts = new Map<string, { headlines: number; signals: number }>();

  function addTerms(text: string, source: 'headline' | 'signal') {
    const words = text
      .replace(/[^\w\s$]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(w => w.length >= 2)
      .filter(w => !TRENDING_STOP.has(w.toLowerCase()));

    // Extract proper nouns, acronyms, numbers
    for (const w of words) {
      const isAcronym = w === w.toUpperCase() && /^[A-Z]{2,}$/.test(w);
      const isProperNoun = /^[A-Z][a-z]+/.test(w) && w.length >= 3;
      const isDollarAmt = w.startsWith('$') && w.length >= 2;
      if (!isAcronym && !isProperNoun && !isDollarAmt) continue;

      const raw = isAcronym ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      const key = TERM_ALIASES[raw] ?? raw;
      const entry = counts.get(key) ?? { headlines: 0, signals: 0 };
      if (source === 'headline') entry.headlines++;
      else entry.signals++;
      counts.set(key, entry);
    }

    // Also extract 2-word proper noun pairs (e.g. "Crude Oil", "Federal Reserve")
    for (let i = 0; i < words.length - 1; i++) {
      const a = words[i], b = words[i + 1];
      if (/^[A-Z][a-z]+/.test(a) && /^[A-Z][a-z]+/.test(b)) {
        const pair = `${a} ${b}`;
        if (TRENDING_STOP.has(a.toLowerCase()) || TRENDING_STOP.has(b.toLowerCase())) continue;
        const entry = counts.get(pair) ?? { headlines: 0, signals: 0 };
        if (source === 'headline') entry.headlines++;
        else entry.signals++;
        counts.set(pair, entry);
      }
    }
  }

  for (const h of headlines) addTerms(h.title, 'headline');
  for (const t of signalTitles) addTerms(t, 'signal');

  // Score: signal mentions worth 3x headline mentions
  return [...counts.entries()]
    .map(([term, { headlines: h, signals: s }]) => ({
      term,
      count: h + s,
      signalCount: s,
      score: h + s * 3,
    }))
    .filter(t => t.count >= 2) // must appear at least twice
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ term, count, signalCount }) => ({ term, count, signalCount }));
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
