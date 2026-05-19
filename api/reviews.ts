import gplay from 'google-play-scraper';

type StoreType = 'google_play' | 'app_store';

interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  store: StoreType;
  version?: string;
  title?: string;
}

interface ReviewsRequest {
  url?: string;
  storeType?: StoreType;
}

const DEFAULT_LANGUAGE = 'ru';
const DEFAULT_COUNTRY = 'ru';

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const body: ReviewsRequest = req.body || {};
  if (!body.url || !body.storeType) {
    return res.status(400).json({ success: false, error: 'url and storeType are required' });
  }

  try {
    const result =
      body.storeType === 'app_store'
        ? await fetchAppStoreReviews(body.url)
        : await fetchGooglePlayReviews(body.url);

    return res.status(200).json({ success: true, ...result });
  } catch (err: any) {
    console.error('[reviews] Error:', err);
    return res.status(200).json({
      success: false,
      error: err.message || 'Не удалось загрузить отзывы.',
    });
  }
}

function parseUrl(input: string): URL {
  try {
    return new URL(input);
  } catch {
    throw new Error('Некорректная ссылка на приложение.');
  }
}

function extractAppStoreId(url: string): string {
  const match = url.match(/\/id(\d+)/);
  if (!match) throw new Error('Не удалось извлечь ID из ссылки App Store.');
  return match[1];
}

function extractAppStoreCountry(url: string): string {
  const parsed = parseUrl(url);
  const segment = parsed.pathname.split('/').filter(Boolean)[0];
  return /^[a-z]{2}$/i.test(segment || '') ? segment.toLowerCase() : DEFAULT_COUNTRY;
}

async function fetchAppStoreReviews(url: string): Promise<{ reviews: Review[]; appName: string }> {
  const appId = extractAppStoreId(url);
  const country = extractAppStoreCountry(url);
  const countries = Array.from(new Set([country, 'us']));

  let appName = 'Приложение';
  const lookup = await fetch(`https://itunes.apple.com/lookup?id=${appId}&country=${country}`);
  if (lookup.ok) {
    const data: any = await lookup.json();
    appName = data.results?.[0]?.trackName || appName;
  }

  let rawReviews: any[] = [];
  for (const reviewCountry of countries) {
    rawReviews = await fetchAppStoreReviewPages(appId, reviewCountry);
    if (rawReviews.length > 0) break;
  }

  const reviews = rawReviews.map((entry: any, index: number): Review => ({
    id: entry.id?.label || `as-${index}`,
    author: entry.author?.name?.label || 'Аноним',
    rating: Number.parseInt(entry['im:rating']?.label || '0', 10),
    text: entry.content?.label || '',
    date: entry.updated?.label || new Date().toISOString(),
    store: 'app_store',
    title: entry.title?.label || '',
    version: entry['im:version']?.label || '',
  }));

  return { reviews, appName };
}

async function fetchAppStoreReviewPages(appId: string, country: string): Promise<any[]> {
  const rawReviews: any[] = [];

  for (let page = 1; page <= 10; page += 1) {
    try {
      const rss = await fetch(
        `https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`
      );

      if (!rss.ok) break;

      const data: any = await rss.json();
      const entries = data?.feed?.entry;
      if (!Array.isArray(entries)) break;

      const pageReviews = entries.filter((entry: any) => entry?.['im:rating']?.label);
      if (pageReviews.length === 0) break;

      rawReviews.push(...pageReviews);
      if (pageReviews.length < 25 || rawReviews.length >= 200) break;
    } catch {
      break;
    }
  }

  return rawReviews;
}

function extractGooglePlayParams(url: string): { appId: string; lang: string; country: string } {
  const parsed = parseUrl(url);
  const appId = parsed.searchParams.get('id');
  if (!appId) throw new Error('Не удалось извлечь ID из ссылки Google Play (параметр ?id=).');

  return {
    appId,
    lang: parsed.searchParams.get('hl') || DEFAULT_LANGUAGE,
    country: (parsed.searchParams.get('gl') || DEFAULT_COUNTRY).toLowerCase(),
  };
}

async function fetchGooglePlayReviews(url: string): Promise<{ reviews: Review[]; appName: string }> {
  const { appId, lang, country } = extractGooglePlayParams(url);

  const [appInfo, reviewsResult] = await Promise.all([
    gplay.app({ appId, lang, country }),
    gplay.reviews({
      appId,
      lang,
      country,
      sort: gplay.sort.NEWEST,
      num: 200,
    }),
  ]);

  const reviews = reviewsResult.data.map((review, index): Review => ({
    id: review.id || `gp-${index}`,
    author: review.userName || 'Пользователь',
    rating: review.score || 0,
    text: review.text || '',
    date: review.date || new Date().toISOString(),
    store: 'google_play',
    title: review.title || '',
    version: review.version || '',
  }));

  return { reviews, appName: appInfo.title || 'Приложение' };
}
