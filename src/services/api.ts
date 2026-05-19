import type { Review, Problem, StoreType } from '@/types';

// ─── Config (localStorage) ────────────────────────────────────────────

export interface AppConfig {
  gigaChatToken: string;
  gigaChatAuthUrl: string;
  gigaChatScope: string;
  gigaChatModel: string;
}

const STORAGE_KEY = 'reviewai_config';

export const DEFAULT_CONFIG: AppConfig = {
  gigaChatToken: '',
  gigaChatAuthUrl: 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth',
  gigaChatScope: 'GIGACHAT_API_PERS',
  gigaChatModel: 'GigaChat-Lite',
};

export function getConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULT_CONFIG };
}

export function saveConfig(partial: Partial<AppConfig>): AppConfig {
  const updated = { ...getConfig(), ...partial };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

// ─── Store detection ──────────────────────────────────────────────────

export function detectStoreType(url: string): StoreType {
  if (url.includes('apps.apple.com') || url.includes('itunes.apple.com')) return 'app_store';
  if (url.includes('play.google.com')) return 'google_play';
  return 'unknown';
}

// ─── Fetch reviews (main) ─────────────────────────────────────────────

export async function fetchReviews(
  url: string,
  storeType: StoreType
): Promise<{ reviews: Review[]; appName: string }> {
  if (storeType === 'unknown') throw new Error('Неизвестный тип магазина');

  const response = await fetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, storeType }),
  });

  if (!response.ok) {
    throw new Error(`Не удалось загрузить отзывы: ${response.status}`);
  }

  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'Не удалось загрузить отзывы.');
  }

  return {
    reviews: Array.isArray(data.reviews) ? data.reviews : [],
    appName: data.appName || 'Приложение',
  };
}

// ─── GigaChat analysis (via serverless proxy) ─────────────────────────

const SYSTEM_PROMPT = `Ты — эксперт-аналитик мобильных приложений. Проанализируй отзывы пользователей и выяви основные проблемы.

Для каждой найденной проблемы укажи:
1. "title" — краткое название проблемы (до 10 слов)
2. "description" — подробное описание проблемы (2-3 предложения)
3. "criticality" — уровень критичности: "critical", "high", "medium" или "low"
4. "mention_count" — сколько отзывов упоминают эту проблему (целое число)
5. "example_reviews" — массив из 1-3 примеров отзывов (цитаты, каждое не длиннее 150 символов)

Критерии критичности:
- "critical": краш, потеря данных, невозможно пользоваться
- "high": ключевые функции не работают, серьёзные баги
- "medium": некритичные баги, неудобный UI, медленная работа
- "low": пожелания, косметика, предложения

Правила:
- Группируй похожие проблемы
- mention_count — реальное число упоминаний
- Анализируй только жалобы
- Найди ВСЕ значимые проблемы

Ответ строго JSON (без markdown):
{"problems": [{"title": "...", "description": "...", "criticality": "critical|high|medium|low", "mention_count": N, "example_reviews": ["..."]}]}`;

function formatReviews(reviews: Review[]): string {
  return reviews
    .slice(0, 150)
    .map((r, i) => {
      const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
      const text = r.text.length > 300 ? r.text.slice(0, 300) + '...' : r.text;
      const title = r.title ? ` | ${r.title}` : '';
      let date: string;
      try { date = new Date(r.date).toLocaleDateString('ru-RU'); } catch { date = r.date; }
      return `[${i + 1}] ${stars} | ${r.author}${title} | ${date}\n${text}`;
    })
    .join('\n\n');
}

function extractJSON(text: string): any {
  const codeBlock = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) { try { return JSON.parse(codeBlock[1].trim()); } catch { /* next */ } }
  const raw = text.match(/\{[\s\S]*\}/);
  if (raw) { try { return JSON.parse(raw[0]); } catch { /* next */ } }
  throw new Error('Не удалось распарсить JSON из ответа ИИ');
}

export async function analyzeReviews(reviews: Review[]): Promise<Problem[]> {
  const config = getConfig();

  if (!config.gigaChatToken) {
    throw new Error('Нажмите ⚙️ и настройте GigaChat API ключ');
  }

  // Step 1: Auth — get access token via serverless proxy
  const authResp = await fetch('/api/giga-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'auth',
      token: config.gigaChatToken,
      authUrl: config.gigaChatAuthUrl,
      scope: config.gigaChatScope,
    }),
  });

  const authData = await authResp.json();
  if (!authData.success) {
    throw new Error(authData.error || 'Ошибка авторизации GigaChat');
  }

  const accessToken: string = authData.access_token;
  if (!accessToken) throw new Error('GigaChat не вернул access_token');

  // Step 2: Chat — send reviews via serverless proxy
  const userPrompt =
    `Отзывы (${Math.min(reviews.length, 150)} шт.):\n\n` +
    formatReviews(reviews) +
    '\n\nНайди все проблемы. Ответ в JSON.';

  const chatResp = await fetch('/api/giga-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'chat',
      accessToken,
      model: config.gigaChatModel,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  const chatData = await chatResp.json();
  if (!chatData.success) {
    throw new Error(chatData.error || 'Ошибка GigaChat Chat API');
  }

  const content: string = chatData.content;
  if (!content) throw new Error('Пустой ответ от GigaChat');

  // Step 3: Parse
  const parsed = extractJSON(content);
  const validCrit = new Set(['critical', 'high', 'medium', 'low']);

  const problems: Problem[] = (parsed.problems || []).map((p: any, idx: number) => ({
    id: `problem-${idx + 1}`,
    title: p.title || 'Без названия',
    description: p.description || '',
    criticality: validCrit.has(p.criticality) ? p.criticality : 'medium',
    mentionCount: typeof p.mention_count === 'number' ? p.mention_count : 1,
    exampleReviews: Array.isArray(p.example_reviews) ? p.example_reviews.slice(0, 3) : [],
  }));

  problems.sort((a, b) => b.mentionCount - a.mentionCount);
  return problems;
}
