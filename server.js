import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { ApiError, GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

export const SYSTEM_INSTRUCTION =
  'You are ChatterBox AI, a friendly, intelligent, and helpful AI assistant. ' +
  'You communicate naturally, explain complicated topics simply, help users ' +
  'solve problems, and maintain context throughout conversations. ' +
  'Keep answers clear, useful, and conversational.';

/**
 * Read runtime configuration from environment variables without mutating or exposing secrets.
 */
export function getConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const parsedPort = Number.parseInt(process.env.PORT || '3000', 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
  return { apiKey, model, port };
}

/**
 * Convert client conversation messages into Gemini Content history entries,
 * skipping empty or failed turns to preserve valid alternating user/model context.
 */
export function buildGeminiHistory(messages = []) {
  if (!Array.isArray(messages)) {
    return [];
  }

  const history = [];
  for (const msg of messages) {
    if (!msg || msg.isError || msg.skipHistory) {
      continue;
    }
    const content = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (!content) {
      continue;
    }
    const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
    history.push({
      role,
      parts: [{ text: content }],
    });
  }
  return history;
}

/**
 * Map SDK or network errors into safe, actionable user-facing messages.
 */
export function formatApiError(error, modelName) {
  const status = error instanceof ApiError ? error.status : error?.status;
  if (status === 401 || status === 403) {
    return (
      'Authentication failed. Please check that your GEMINI_API_KEY ' +
      'is valid and has Gemini API access enabled.'
    );
  }
  if (status === 404) {
    return (
      `The configured model "${modelName}" was not found or is unavailable. ` +
      'Try setting GEMINI_MODEL=gemini-3.5-flash-lite in your .env file.'
    );
  }
  if (status === 429) {
    return (
      'Rate limit or quota reached for the Gemini API. ' +
      'Please wait a moment and try again.'
    );
  }
  if (typeof status === 'number' && status >= 500) {
    return 'The Gemini API is temporarily unavailable. Please try again in a moment.';
  }

  const msg = String(error?.message || '').toLowerCase();
  if (/(fetch|network|connect|timeout|enotfound|econnrefused|ssl)/.test(msg)) {
    return 'Could not reach the Gemini API. Please check your internet connection and try again.';
  }

  return 'Something went wrong while generating a response. Please try again.';
}

function sendSseEvent(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

/**
 * Create the Express application. Accepts an optional AI client factory for testing.
 */
export function createApp({
  getRuntimeConfig = getConfig,
  createClient = (apiKey) => new GoogleGenAI({ apiKey }),
} = {}) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (_req, res) => {
    const { apiKey, model } = getRuntimeConfig();
    res.json({
      ok: true,
      configured: Boolean(apiKey),
      model,
    });
  });

  app.post('/api/chat', async (req, res) => {
    const { apiKey, model } = getRuntimeConfig();
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message : '';
    const cleanedMessage = rawMessage.trim();

    if (!cleanedMessage) {
      return res.status(400).json({ error: 'Please enter a non-empty message.' });
    }

    if (!apiKey) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Copy .env.example to .env and add your Gemini API key.',
      });
    }

    const history = buildGeminiHistory(req.body?.history);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    try {
      const ai = createClient(apiKey);
      const chat = ai.chats.create({
        model,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        history,
      });

      const responseStream = await chat.sendMessageStream({
        message: cleanedMessage,
      });

      let receivedText = false;
      for await (const chunk of responseStream) {
        if (closed) {
          break;
        }
        const text = chunk?.text;
        if (text) {
          receivedText = true;
          sendSseEvent(res, { type: 'chunk', text });
        }
      }

      if (!closed) {
        if (!receivedText) {
          sendSseEvent(res, {
            type: 'chunk',
            text: "I didn't receive a text response for that request. Could you try rephrasing your question?",
          });
        }
        sendSseEvent(res, { type: 'done' });
        res.end();
      }
    } catch (error) {
      if (!closed) {
        sendSseEvent(res, {
          type: 'error',
          message: formatApiError(error, model),
        });
        res.end();
      }
    }
  });

  return app;
}

const app = createApp();

const isMainModule =
  !process.env.VERCEL &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const { port, model, apiKey } = getConfig();
  app.listen(port, () => {
    const statusLabel = apiKey ? 'configured' : 'missing GEMINI_API_KEY';
    console.log(`ChatterBox AI running at http://localhost:${port} (model: ${model}, API key: ${statusLabel})`);
  });
}

export default app;
