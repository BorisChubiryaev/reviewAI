/**
 * API Route: /api/analyze
 * Proxies analysis requests to the Python AI server (ai_server/main.py).
 *
 * Environment variables:
 *   AI_SERVER_URL — base URL of the Python server (default: http://localhost:8000)
 */

const AI_SERVER_URL = process.env.AI_SERVER_URL || 'http://localhost:8000';

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { reviews } = req.body;

  if (!reviews || !Array.isArray(reviews) || reviews.length === 0) {
    return res.status(400).json({ success: false, error: 'Нет отзывов для анализа' });
  }

  try {
    console.log(`[analyze] Proxying ${reviews.length} reviews to Python AI server at ${AI_SERVER_URL}`);

    const response = await fetch(`${AI_SERVER_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviews }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[analyze] Python server error:', response.status, data);
      return res.status(response.status).json({
        success: false,
        error: data.error || `Ошибка Python AI сервера: ${response.status}`,
      });
    }

    console.log(`[analyze] Python server returned ${data.problems?.length || 0} problems`);
    return res.status(200).json(data);
  } catch (error: any) {
    console.error('[analyze] Error:', error);

    // Provide helpful error message if Python server is not running
    if (error.code === 'ECONNREFUSED') {
      return res.status(502).json({
        success: false,
        error: `Python AI сервер не запущен на ${AI_SERVER_URL}. Запустите: cd ai_server && python main.py`,
      });
    }

    return res.status(500).json({
      success: false,
      error: error.message || 'Ошибка при анализе отзывов',
    });
  }
}
