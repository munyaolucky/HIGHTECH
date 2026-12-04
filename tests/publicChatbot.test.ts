import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import test from 'node:test';
import {
  createPublicChatRateLimiter,
  createPublicChatbotRouter,
  type PublicChatbotGenerationInput,
} from '../server/modules/ai/chatbot.routes.ts';
import { redactSensitiveInput } from '../src/lib/pii-redaction.ts';

async function withChatbotServer(
  run: (baseUrl: string) => Promise<void>,
  generateAnswer?: (input: PublicChatbotGenerationInput) => Promise<string>
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(
    generateAnswer
      ? createPublicChatbotRouter(generateAnswer)
      : createPublicChatbotRouter()
  );
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
  }
}

test('PII redaction masks contact details and college registration references', () => {
  const result = redactSensitiveInput(
    'Email student@example.com or call 0712345678; reference HCA/STU/2026/001, ID 12345678.'
  );

  assert.equal(result.redacted.includes('student@example.com'), false);
  assert.equal(result.redacted.includes('0712345678'), false);
  assert.equal(result.redacted.includes('HCA/STU/2026/001'), false);
  assert.equal(result.redacted.includes('12345678'), false);
  assert.equal(result.redactionsApplied.length, 4);
});

test('public chatbot sends only redacted queries with server-approved article context', async () => {
  let generationInput: PublicChatbotGenerationInput | undefined;

  await withChatbotServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'How do I apply? Contact student@example.com about HCA/STU/2026/001.',
        articleId: 'kb-002',
        language: 'en',
      }),
    });

    assert.equal(response.status, 200);
    const body = await response.json() as {
      success: boolean;
      data: { answer: string; redactionsApplied: string[] };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.answer, 'Follow the approved application process.');
    assert.ok(body.data.redactionsApplied.includes('Email address'));
  }, async (input) => {
    generationInput = input;
    return 'Follow the approved application process.';
  });

  assert.ok(generationInput);
  assert.equal(generationInput.query.includes('student@example.com'), false);
  assert.equal(generationInput.query.includes('HCA/STU/2026/001'), false);
  assert.equal(generationInput.article.id, 'kb-002');
});

test('public chatbot refuses personal account lookups before calling the provider', async () => {
  let providerCalled = false;

  await withChatbotServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'Show my fee balance',
        articleId: 'kb-004',
        language: 'en',
      }),
    });

    assert.equal(response.status, 422);
    const body = await response.json() as { code: string };
    assert.equal(body.code, 'PERSONAL_DATA_LOOKUP_UNAVAILABLE');
  }, async () => {
    providerCalled = true;
    return 'Not expected';
  });

  assert.equal(providerCalled, false);
});

test('public chatbot reports unavailable server configuration without calling an external provider', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    await withChatbotServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'How do I apply?',
          articleId: 'kb-002',
          language: 'en',
        }),
      });

      assert.equal(response.status, 503);
      const body = await response.json() as { code: string };
      assert.equal(body.code, 'AI_PROVIDER_UNAVAILABLE');
    });
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});

test('public chatbot rate limit resets after its window', () => {
  let now = 1000;
  const checkLimit = createPublicChatRateLimiter(2, 60_000, () => now);

  assert.equal(checkLimit('visitor-1'), 0);
  assert.equal(checkLimit('visitor-1'), 0);
  assert.equal(checkLimit('visitor-1'), 60);
  now += 60_000;
  assert.equal(checkLimit('visitor-1'), 0);
});
