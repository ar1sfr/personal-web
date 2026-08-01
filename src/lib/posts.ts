export type PostLike = {
  id: string;
  data: { pubDate: Date; draft: boolean };
};

/**
 * Filter and sort posts for display.
 *
 * `includeDrafts` is a parameter rather than an environment read so this
 * stays a pure function. Callers pass `import.meta.env.DEV`.
 */
export function getPublishedPosts<T extends PostLike>(
  entries: T[],
  options: { includeDrafts: boolean },
): T[] {
  return entries
    .filter((entry) => options.includeDrafts || !entry.data.draft)
    .slice()
    .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}
