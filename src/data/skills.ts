export const skillGroups = [
  // TODO(owner): replace all of these with your real skills.
  { name: 'Languages', items: ['Go', 'TypeScript', 'SQL'] },
  { name: 'Data', items: ['PostgreSQL', 'Redis'] },
  { name: 'Infrastructure', items: ['Docker', 'Kubernetes', 'GitHub Actions'] },
  { name: 'Practices', items: ['REST API design', 'Testing', 'Observability'] },
] as const satisfies readonly { name: string; items: readonly string[] }[];
