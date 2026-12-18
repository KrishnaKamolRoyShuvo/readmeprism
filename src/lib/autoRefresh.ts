export type AutoRefreshSchedule = 'daily' | 'twice-daily' | 'weekly';

export interface AutoRefreshConfig {
  enabled: boolean;
  schedule: AutoRefreshSchedule;
  commitBranch: string;
}

export const AUTO_REFRESH_WORKFLOW_PATH = '.github/workflows/update-readme.yml';
export const AUTO_REFRESH_SCRIPT_PATH = '.github/scripts/refresh-readme.mjs';

export const DEFAULT_AUTO_REFRESH: AutoRefreshConfig = {
  enabled: true,
  schedule: 'daily',
  commitBranch: 'main',
};

export const AUTO_REFRESH_CRON_MAP: Record<AutoRefreshSchedule, string> = {
  daily: '17 0 * * *',
  'twice-daily': '17 */12 * * *',
  weekly: '17 0 * * 1',
};

export const AUTO_REFRESH_LABELS: Record<AutoRefreshSchedule, string> = {
  daily: 'Daily (00:17 UTC)',
  'twice-daily': 'Twice Daily',
  weekly: 'Weekly (Mon)',
};

/**
 * Sanitizes a git branch name so it cannot inject YAML or shell characters.
 */
export function sanitizeBranchName(raw?: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._/-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/\/{2,}/g, '/')
    .replace(/^[.\-/]+|[.\-/]+$/g, '')
    .slice(0, 64);
  return cleaned || 'main';
}

/**
 * Normalizes untrusted or partial AutoRefreshConfig objects with safe defaults.
 */
export function sanitizeAutoRefreshConfig(
  raw?: Partial<AutoRefreshConfig> | null
): AutoRefreshConfig {
  const schedule: AutoRefreshSchedule =
    raw?.schedule === 'twice-daily' || raw?.schedule === 'weekly' || raw?.schedule === 'daily'
      ? raw.schedule
      : DEFAULT_AUTO_REFRESH.schedule;

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : DEFAULT_AUTO_REFRESH.enabled,
    schedule,
    commitBranch: sanitizeBranchName(raw?.commitBranch),
  };
}

/**
 * Generates a zero-secret GitHub Actions workflow that refreshes README.md and self-hosted SVGs
 * on a schedule or manual workflow_dispatch using GitHub's built-in GITHUB_TOKEN.
 */
export function generateAutoRefreshWorkflowYaml(
  username: string,
  config?: Partial<AutoRefreshConfig> | null
): string {
  const resolved = sanitizeAutoRefreshConfig(config);
  const cleanUser =
    String(username || '')
      .trim()
      .replace(/^@/, '')
      .replace(/[^a-zA-Z0-9-]/g, '') || 'your-github-username';
  const cron = AUTO_REFRESH_CRON_MAP[resolved.schedule];

  return `name: Update GitHub Profile README

on:
  schedule:
    - cron: '${cron}' # ${AUTO_REFRESH_LABELS[resolved.schedule]}
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: readmeprism-refresh
  cancel-in-progress: true

jobs:
  refresh-readme:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout profile repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Refresh README & self-hosted SVGs
        env:
          GITHUB_TOKEN: \${{ secrets.METRICS_TOKEN || secrets.GITHUB_TOKEN }}
          GH_USERNAME: '${cleanUser}'
        run: node .github/scripts/refresh-readme.mjs

      - name: Commit updated profile assets
        run: |
          if git diff --quiet README.md assets readmeprism-config.json; then
            echo "No profile changes detected."
            exit 0
          fi
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add README.md assets readmeprism-config.json
          git commit -m "chore(profile): refresh GitHub README stats and SVGs"
          git push origin HEAD:${resolved.commitBranch}
`;
}
