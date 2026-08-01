import { describe, expect, it } from 'vitest';
import { getPublishedPosts, type PostLike } from '../src/lib/posts';

const post = (id: string, pubDate: string, draft = false): PostLike => ({
  id,
  data: { pubDate: new Date(pubDate), draft },
});

const entries = [
  post('older', '2026-01-01'),
  post('newest', '2026-08-01'),
  post('a-draft', '2026-12-01', true),
  post('middle', '2026-05-01'),
];

describe('getPublishedPosts', () => {
  it('excludes drafts when includeDrafts is false', () => {
    const result = getPublishedPosts(entries, { includeDrafts: false });
    expect(result.map((p) => p.id)).toEqual(['newest', 'middle', 'older']);
  });

  it('includes drafts when includeDrafts is true', () => {
    const result = getPublishedPosts(entries, { includeDrafts: true });
    expect(result.map((p) => p.id)).toEqual(['a-draft', 'newest', 'middle', 'older']);
  });

  it('sorts newest first', () => {
    const result = getPublishedPosts(entries, { includeDrafts: false });
    const dates = result.map((p) => p.data.pubDate.getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it('does not mutate the input array', () => {
    const input = [...entries];
    getPublishedPosts(input, { includeDrafts: false });
    expect(input.map((p) => p.id)).toEqual(['older', 'newest', 'a-draft', 'middle']);
  });

  it('returns an empty array for no entries', () => {
    expect(getPublishedPosts([], { includeDrafts: false })).toEqual([]);
  });
});
