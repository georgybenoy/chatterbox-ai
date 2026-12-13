import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '@google/genai';
import defaultApp, { buildGeminiHistory, createApp, formatApiError } from '../server.js';

async function startTestServer(options) {
  const app = createApp(options);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('buildGeminiHistory filters errors and converts assistant to model role', () => {
  const history = buildGeminiHistory([
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: 'Hi there!' },
    { role: 'user', content: 'Broken', skipHistory: true },
    { role: 'assistant', content: 'Err', isError: true },
    { role: 'user', content: '   ' },
  ]);

  assert.deepEqual(history, [
    { role: 'user', parts: [{ text: 'Hello' }] },
    { role: 'model', parts: [{ text: 'Hi there!' }] },
  ]);
});

test('formatApiError maps auth, missing model, rate limit, and network errors', () => {
  const authMsg = formatApiError(
    new ApiError({ message: 'Unauthorized', status: 401 }),
    'gemini-2.5-flash'
  );
  assert.match(authMsg, /Authentication failed/i);

  const notFoundMsg = formatApiError(
    new ApiError({ message: 'Not Found', status: 404 }),
    'bad-model'
  );
  assert.match(notFoundMsg, /bad-model/);

  const rateMsg = formatApiError(
    new ApiError({ message: 'Too Many Requests', status: 429 }),
    'gemini-2.5-flash'
  );
  assert.match(rateMsg, /Rate limit/i);

  const netMsg = formatApiError(new Error('fetch failed: ECONNREFUSED'), 'gemini-2.5-flash');
  assert.match(netMsg, /internet connection/i);
});

test('GET /api/health reports configuration status without exposing secrets', async () => {
  const { server, baseUrl } = await startTestServer({
    getRuntimeConfig: () => ({ apiKey: 'super-secret-value', model: 'gemini-2.5-flash', port: 3000 }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { ok: true, configured: true, model: 'gemini-2.5-flash' });
    assert.equal(JSON.stringify(body).includes('super-secret-value'), false);
  } finally {
    server.close();
  }
});

test('POST /api/chat validates empty messages and missing API keys', async () => {
  const { server, baseUrl } = await startTestServer({
    getRuntimeConfig: () => ({ apiKey: '', model: 'gemini-2.5-flash', port: 3000 }),
  });

  try {
    const emptyRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ', history: [] }),
    });
    assert.equal(emptyRes.status, 400);

    const missingKeyRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hi!', history: [] }),
    });
    assert.equal(missingKeyRes.status, 503);
    const errBody = await missingKeyRes.json();
    assert.match(errBody.error, /GEMINI_API_KEY/);
  } finally {
    server.close();
  }
});

test('POST /api/chat streams SSE chunks and forwards multi-turn history', async () => {
  let capturedParams = null;
  const { server, baseUrl } = await startTestServer({
    getRuntimeConfig: () => ({ apiKey: 'test-key', model: 'gemini-2.5-flash', port: 3000 }),
    createClient: () => ({
      chats: {
        create(params) {
          capturedParams = params;
          return {
            async sendMessageStream({ message }) {
              return (async function* () {
                yield { text: 'Hello ' };
                yield { text: `back: ${message}` };
              })();
            },
          };
        },
      },
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Second turn',
        history: [
          { role: 'user', content: 'First turn' },
          { role: 'assistant', content: 'First reply' },
        ],
      }),
    });
    assert.equal(res.status, 200);
    const rawSse = await res.text();
    assert.match(rawSse, /"type":"chunk","text":"Hello "/);
    assert.match(rawSse, /"type":"chunk","text":"back: Second turn"/);
    assert.match(rawSse, /"type":"done"/);
    assert.equal(capturedParams.model, 'gemini-2.5-flash');
    assert.equal(capturedParams.history.length, 2);
    assert.equal(capturedParams.history[1].role, 'model');
  } finally {
    server.close();
  }
});

test('POST /api/chat emits SSE error event when Gemini API fails', async () => {
  const { server, baseUrl } = await startTestServer({
    getRuntimeConfig: () => ({ apiKey: 'bad-key', model: 'gemini-2.5-flash', port: 3000 }),
    createClient: () => ({
      chats: {
        create() {
          return {
            async sendMessageStream() {
              throw new ApiError({ message: 'Invalid key', status: 401 });
            },
          };
        },
      },
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hi!', history: [] }),
    });
    assert.equal(res.status, 200);
    const rawSse = await res.text();
    assert.match(rawSse, /"type":"error"/);
    assert.match(rawSse, /Authentication failed/i);
  } finally {
    server.close();
  }
});

test('server.js exports a default Express app handler for serverless hosts like Vercel', () => {
  assert.equal(typeof defaultApp, 'function');
});
