import assert from 'node:assert/strict';
import test from 'node:test';

import { fetchXquikPosts, normalizeXquikTweet } from './xquik';

test('normalizes an Xquik tweet into the existing CSV shape', () => {
  assert.deepEqual(
    normalizeXquikTweet({
      id: '123',
      text: 'A useful\npost',
      author: { username: 'builder' },
      likeCount: 7,
      replyCount: 2,
    }),
    {
      url: 'https://x.com/builder/status/123',
      author: '@builder',
      engagement: '7 likes, 2 replies',
      summary: 'A useful post',
    },
  );
});

test('drops tweets without a direct or reconstructable URL', () => {
  assert.equal(normalizeXquikTweet({ text: 'missing provenance' }), undefined);
  assert.equal(
    normalizeXquikTweet({
      id: '../admin',
      text: 'invalid identity',
      author: { username: 'bad/name' },
      url: 'https://example.com/not-x',
    }),
    undefined,
  );
  assert.equal(normalizeXquikTweet(null), undefined);
});

test('canonicalizes explicit X URLs and engagement counts', () => {
  assert.deepEqual(
    normalizeXquikTweet({
      text: 'Question',
      url: 'https://twitter.com/builder/status/456?ref=feed',
      author: { name: 'Builder' },
      likeCount: -3,
      replyCount: 2.9,
    }),
    {
      url: 'https://x.com/builder/status/456',
      author: '@builder',
      engagement: '0 likes, 2 replies',
      summary: 'Question',
    },
  );
});

test('fetches latest Xquik results with the API key', async () => {
  let requestedUrl = '';
  let requestedKey = '';
  const fetchImpl: typeof fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedKey = new Headers(init?.headers).get('x-api-key') ?? '';
    return new Response(
      JSON.stringify({
        tweets: [
          {
            id: '1',
            text: 'result',
            url: 'https://x.com/a/status/1',
            author: { username: 'a' },
          },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const posts = await fetchXquikPosts('AI agents', 'secret', fetchImpl);

  assert.equal(requestedKey, 'secret');
  assert.match(requestedUrl, /q=AI\+agents/);
  assert.match(requestedUrl, /queryType=Latest/);
  assert.equal(posts.length, 1);
});

test('rejects empty configuration before making a request', async () => {
  let requestCount = 0;
  const fetchImpl: typeof fetch = async () => {
    requestCount++;
    return new Response('{}');
  };

  await assert.rejects(() => fetchXquikPosts('  ', 'key', fetchImpl), {
    message: 'Xquik search query is empty',
  });
  await assert.rejects(() => fetchXquikPosts('AI', '  ', fetchImpl), {
    message: 'Xquik API key is empty',
  });
  assert.equal(requestCount, 0);
});

test('reports HTTP failures without echoing response content', async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response('private details', { status: 401 });

  await assert.rejects(() => fetchXquikPosts('AI', 'bad-key', fetchImpl), {
    message: 'Xquik API error 401',
  });
});
