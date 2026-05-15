export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { url, storeType } = req.body;

  try {
    if (storeType === 'app_store') {
      return await handleAppStore(url, res);
    } else if (storeType === 'google_play') {
      return await handleGooglePlay(url, res);
    } else {
      return res.status(400).json({ success: false, error: 'Неизвестный тип магазина' });
    }
  } catch (error: any) {
    console.error('[fetch-reviews] Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Внутренняя ошибка сервера',
    });
  }
}

// ─── App Store ────────────────────────────────────────────────────────

async function handleAppStore(url: string, res: any) {
  // Extract app ID from URL: https://apps.apple.com/us/app/name/id123456789
  const idMatch = url.match(/\/id(\d+)/);
  if (!idMatch) {
    return res.status(400).json({ success: false, error: 'Не удалось извлечь ID приложения из ссылки App Store' });
  }
  const appId = idMatch[1];

  // Get app info
  let appName = 'Приложение';
  try {
    const lookupRes = await fetch(`https://itunes.apple.com/lookup?id=${appId}`);
    const lookupData: any = await lookupRes.json();
    if (lookupData.results && lookupData.results.length > 0) {
      appName = lookupData.results[0].trackName || appName;
    }
  } catch (_) {
    // ignore lookup errors
  }

  // Fetch reviews from iTunes RSS feed (up to 4 pages = 200 reviews)
  const allReviews: any[] = [];
  const maxPages = 4;

  for (let page = 1; page <= maxPages; page++) {
    try {
      const feedUrl = `https://itunes.apple.com/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
      const feedRes = await fetch(feedUrl);

      if (!feedRes.ok) break;

      const feedData: any = await feedRes.json();
      const entries = feedData?.feed?.entry;

      if (!entries || !Array.isArray(entries) || entries.length === 0) break;

      // First entry on page 1 might be the app itself, skip it
      const reviews = entries.filter(
        (e: any) => e['im:rating'] && e['im:rating'].label
      );

      if (reviews.length === 0) break;

      allReviews.push(...reviews);

      // If less than expected reviews, no more pages
      if (reviews.length < 25) break;
    } catch (e) {
      console.error(`[fetch-reviews] App Store page ${page} error:`, e);
      break;
    }
  }

  // Normalize
  const normalized = allReviews.map((entry: any, idx: number) => ({
    id: entry.id?.label || `as-${idx}`,
    author: entry.author?.name?.label || 'Аноним',
    rating: parseInt(entry['im:rating']?.label || '0', 10),
    text: entry.content?.label || entry.title?.label || '',
    date: entry.updated?.label || entry['im:voteCount']?.label || new Date().toISOString(),
    store: 'app_store',
    title: entry.title?.label || '',
    version: entry['im:version']?.label || '',
  }));

  return res.status(200).json({
    success: true,
    reviews: normalized,
    appName,
    totalCount: normalized.length,
  });
}

// ─── Google Play ──────────────────────────────────────────────────────

async function handleGooglePlay(url: string, res: any) {
  // Extract package name: https://play.google.com/store/apps/details?id=com.example.app
  const urlObj = new URL(url);
  const appId = urlObj.searchParams.get('id');
  if (!appId) {
    return res.status(400).json({ success: false, error: 'Не удалось извлечь ID приложения из ссылки Google Play' });
  }

  // Dynamic import to avoid ESM/CJS issues during build
  const gplayModule: any = await import('google-play-scraper');
  const gplay = gplayModule.default || gplayModule;

  // Get app info
  let appName = 'Приложение';
  try {
    const appInfo: any = await gplay.app({ appId });
    appName = appInfo.title || appName;
  } catch (_) {
    // ignore
  }

  // Fetch reviews with pagination
  const allReviews: any[] = [];
  let paginationToken: string | undefined = undefined;
  const maxPages = 5;
  const perPage = 40;

  for (let page = 0; page < maxPages; page++) {
    try {
      const result: any = await gplay.reviews({
        appId,
        sort: gplay.sort.NEWEST,
        num: perPage,
        pagtok: paginationToken,
      });

      const reviews = result.data || [];
      if (reviews.length === 0) break;

      allReviews.push(...reviews);

      paginationToken = result.nextPaginationToken;
      if (!paginationToken) break;
    } catch (e: any) {
      console.error(`[fetch-reviews] Google Play page ${page} error:`, e);
      break;
    }
  }

  // Normalize
  const normalized = allReviews.map((r: any, idx: number) => ({
    id: r.id || `gp-${idx}`,
    author: r.userName || 'Аноним',
    rating: r.score || 0,
    text: r.text || '',
    date: r.date || new Date().toISOString(),
    store: 'google_play',
    title: '',
    version: r.version || '',
  }));

  return res.status(200).json({
    success: true,
    reviews: normalized,
    appName,
    totalCount: normalized.length,
  });
}
