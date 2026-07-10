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
    ? value
    : undefined;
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
  const id = stringValue(tweet.id);
  const username = stringValue(tweet.author?.username);
  const explicitUrl = stringValue(tweet.url);
  const url =
    explicitUrl ??
    (id && username ? `https://x.com/${username}/status/${id}` : undefined);
  if (!url) return undefined;

  const authorName = stringValue(tweet.author?.name);
  const text = stringValue(tweet.text) ?? '';
  return {
    url,
    author: username
      ? username.startsWith('@')
        ? username
        : `@${username}`
      : (authorName ?? 'unknown'),
    engagement: engagementSummary(tweet),
    summary: text.replace(/\s+/g, ' '),
  };
}

export async function fetchXquikPosts(
  query: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TwitterSourcePost[]> {
  const url = new URL('https://xquik.com/api/v1/x/tweets/search');
  url.searchParams.set('q', query);
  url.searchParams.set('queryType', 'Latest');
  url.searchParams.set('limit', '100');

  const response = await fetchImpl(url, {
    headers: { 'x-api-key': apiKey },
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
