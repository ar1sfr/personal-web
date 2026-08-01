export const skillGroups = [
  // TODO(owner): the languages below are the ones you named — Go, Java, and
  // Node.js (JS/TS). Everything else is still placeholder; replace it.
  { name: 'Languages', items: ['Go', 'Java', 'TypeScript', 'JavaScript', 'SQL'] },
  { name: 'Backend', items: ['Node.js', 'REST API design', 'PostgreSQL', 'Redis', 'MongoDB'] },
  // TODO(owner): you mentioned you handle frontend day to day — add a
  // 'Frontend' group here with your actual stack. I deliberately left it out
  // rather than guessing at frameworks you never named.
  { name: 'Infrastructure', items: ['Docker', 'Kubernetes', 'GitHub Actions'] },
  { name: 'Practices', items: ['Testing', 'Observability'] },
] as const satisfies readonly { name: string; items: readonly string[] }[];
