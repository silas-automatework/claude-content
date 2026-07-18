export interface TwitterSourcePost {
  url: string;
  author: string;
  engagement: string;
  summary: string;
}

interface XquikTweet {
  id?: unknown;
  text?: unknown;
  url?: unknown;
  likeCount?: unknown;
  replyCount?: unknown;
  retweetCount?: unknown;
  quoteCount?: unknown;
  author?: {
    username?: unknown;
    name?: unknown;
  } | null;
}

interface XquikResponse {
  tweets?: unknown;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : undefined;
}

function countValue(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : undefined;
}

interface CanonicalPost {
  url: string;
  username: string;
}

function canonicalPost(
  idValue: unknown,
  usernameValue: unknown,
  urlValue: unknown,
): CanonicalPost | undefined {
  const id = stringValue(idValue);
  const username = stringValue(usernameValue);
  if (
    id &&
    /^\d+$/.test(id) &&
    username &&
    /^[A-Za-z0-9_]{1,15}$/.test(username)
  ) {
    return { url: `https://x.com/${username}/status/${id}`, username };
  }

  const explicitUrl = stringValue(urlValue);
  const match = explicitUrl?.match(
    /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?(?:[?#].*)?$/i,
  );
  if (!match?.[1] || !match[2]) return undefined;
  return {
    url: `https://x.com/${match[1]}/status/${match[2]}`,
    username: match[1],
  };
}

function engagementSummary(tweet: XquikTweet): string {
  const metrics = [
    ['likes', countValue(tweet.likeCount)],
    ['replies', countValue(tweet.replyCount)],
    ['reposts', countValue(tweet.retweetCount)],
    ['quotes', countValue(tweet.quoteCount)],
  ]
    .filter((metric): metric is [string, number] => metric[1] !== undefined)
    .map(([label, count]) => `${count} ${label}`);

  return metrics.length > 0 ? metrics.join(', ') : 'unknown';
}

export function normalizeXquikTweet(
  value: unknown,
): TwitterSourcePost | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const tweet = value as XquikTweet;
  const post = canonicalPost(tweet.id, tweet.author?.username, tweet.url);
  if (!post) return undefined;

  const text = stringValue(tweet.text) ?? '';
  return {
    url: post.url,
    author: `@${post.username}`,
    engagement: engagementSummary(tweet),
    summary: text.replace(/\s+/g, ' '),
  };
}

export async function fetchXquikPosts(
  query: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TwitterSourcePost[]> {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) throw new Error('Xquik search query is empty');
  const normalizedApiKey = apiKey.trim();
  if (!normalizedApiKey) throw new Error('Xquik API key is empty');

  const url = new URL('https://xquik.com/api/v1/x/tweets/search');
  url.searchParams.set('q', normalizedQuery);
  url.searchParams.set('queryType', 'Latest');
  url.searchParams.set('limit', '100');

  const response = await fetchImpl(url, {
    headers: { 'x-api-key': normalizedApiKey },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Xquik API error ${response.status}`);
  }

  const data = (await response.json()) as XquikResponse;
  if (!Array.isArray(data.tweets)) {
    throw new Error('Xquik response did not include a tweets array');
  }

  return data.tweets
    .map((tweet) => normalizeXquikTweet(tweet))
    .filter((tweet): tweet is TwitterSourcePost => tweet !== undefined);
}
