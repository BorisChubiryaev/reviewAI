/**
 * GigaChat proxy — single serverless function.
 * Handles OAuth + Chat with SSL verification disabled (Sberbank uses non-standard certs).
 *
 * Deployed as Vercel Serverless Function — part of the same project.
 * Receives config from client (stored in localStorage).
 */

// Disable strict SSL for Sberbank API servers
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

import { randomUUID } from 'crypto';

interface GigaChatRequest {
  action: 'auth' | 'chat';
  token?: string;
  authUrl?: string;
  scope?: string;
  accessToken?: string;
  model?: string;
  messages?: Array<{ role: string; content: string }>;
}

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body: GigaChatRequest = req.body || {};

  try {
    if (body.action === 'auth') {
      return await handleAuth(body, res);
    }
    if (body.action === 'chat') {
      return await handleChat(body, res);
    }
    return res.status(400).json({ success: false, error: 'Unknown action. Use "auth" or "chat".' });
  } catch (err: any) {
    console.error('[giga-chat] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal error' });
  }
}

async function handleAuth(body: GigaChatRequest, res: any) {
  const token = body.token;
  const authUrl = body.authUrl || 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth';
  const scope = body.scope || 'GIGACHAT_API_PERS';

  if (!token) {
    return res.status(400).json({ success: false, error: 'Token is required' });
  }

  const rqUid = randomUUID();

  console.log(`[giga-chat] Auth request to ${authUrl}, scope=${scope}`);

  const response = await fetch(authUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      RqUID: rqUid,
      Authorization: `Basic ${token}`,
    },
    body: `scope=${scope}`,
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`[giga-chat] Auth failed (${response.status}):`, errText.slice(0, 300));
    return res.status(200).json({
      success: false,
      error: `Ошибка авторизации GigaChat (${response.status}): ${errText.slice(0, 200)}`,
    });
  }

  const data = await response.json();
  console.log('[giga-chat] Auth success');
  return res.status(200).json({ success: true, access_token: data.access_token });
}

async function handleChat(body: GigaChatRequest, res: any) {
  const accessToken = body.accessToken;
  const model = body.model || 'GigaChat-2-Max';
  const messages = body.messages;

  if (!accessToken) {
    return res.status(400).json({ success: false, error: 'accessToken is required' });
  }
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: 'messages array is required' });
  }

  console.log(`[giga-chat] Chat request, model=${model}, ${messages.length} messages`);

  const response = await fetch('https://gigachat.devices.sberbank.ru/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`[giga-chat] Chat failed (${response.status}):`, errText.slice(0, 300));
    return res.status(200).json({
      success: false,
      error: `Ошибка GigaChat Chat (${response.status}): ${errText.slice(0, 200)}`,
    });
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '';
  console.log(`[giga-chat] Chat response: ${content.length} chars`);
  return res.status(200).json({ success: true, content });
}
