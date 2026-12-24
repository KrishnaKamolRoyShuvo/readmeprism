import JSZip from 'jszip';
import type { GeneratedBundle } from './layoutTypes';
import type { StudioSessionState } from './studioStore';
import {
  AUTO_REFRESH_LABELS,
  AUTO_REFRESH_SCRIPT_PATH,
  AUTO_REFRESH_WORKFLOW_PATH,
  generateAutoRefreshWorkflowYaml,
  sanitizeAutoRefreshConfig,
} from './autoRefresh';

const EXPRESSIVE_DISPLAY_FONT_IDS = new Set<string>([
  'geometric-display',
  'cyber-orbit',
  'quantum-exo',
  'neo-chakra',
  'hyper-syne',
  'aero-rajdhani',
  'luxury-cinzel',
  'royal-bodoni',
  'signature-script',
  'retro-arcade',
  'art-deco',
  'neon-righteous',
]);

export interface ExportableBundle extends GeneratedBundle {
  binaryAssets?: Record<string, Uint8Array>;
}

const SAFE_ASSET_PATH_RE = /^assets\/[a-zA-Z0-9._-]+$/;

function escapeGuideTableCell(input: string): string {
  return String(input || '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

export interface CreatedReadmeZip {
  zip: JSZip;
  zipFilename: string;
  assetPaths: string[];
  guideMarkdown: string;
  hasAutoRefresh: boolean;
}

async function loadRefreshScriptSource(override?: string): Promise<string | null> {
  if (override && override.trim()) return override;

  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const envBase =
        typeof import.meta !== 'undefined' && import.meta.env
          ? import.meta.env.BASE_URL
          : '/';
      const cleanBase = (envBase || '/').replace(/\/+$/, '');
      const url = `${cleanBase}/scripts/refresh-readme.mjs`;
      const res = await fetch(url);
      if (res.ok) {
        return await res.text();
      }
    } catch {
      return null;
    }
  }

  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const getBuiltin = (
        process as unknown as { getBuiltinModule?: (id: string) => unknown }
      ).getBuiltinModule;
      const fs = getBuiltin?.('node:fs') as typeof import('node:fs') | undefined;
      const path = getBuiltin?.('node:path') as typeof import('node:path') | undefined;
      if (fs && path) {
        const scriptPath = path.resolve(process.cwd(), 'public/scripts/refresh-readme.mjs');
        if (fs.existsSync(scriptPath)) {
          return fs.readFileSync(scriptPath, 'utf8');
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}

export async function createReadmeZip(
  bundle: ExportableBundle,
  username: string,
  displayName?: string,
  studioState?: StudioSessionState,
  options: {
    skipFontVectorization?: boolean;
    includeAutoRefresh?: boolean;
    refreshScriptSource?: string;
  } = {}
): Promise<CreatedReadmeZip> {
  const zip = new JSZip();

  zip.file('README.md', bundle.readmeMarkdown);

  let exportSvgAssets = bundle.assets || {};
  const fontId = studioState?.activeDocument?.typography?.fontId;
  if (!options.skipFontVectorization && fontId && EXPRESSIVE_DISPLAY_FONT_IDS.has(fontId)) {
    try {
      const { vectorizeBundleDisplayFonts } = await import('./svgFontVectorizer');
      exportSvgAssets = await vectorizeBundleDisplayFonts(exportSvgAssets, fontId);
    } catch {
      exportSvgAssets = bundle.assets || {};
    }
  }

  const svgAssetPaths = Object.keys(exportSvgAssets)
    .filter((p) => SAFE_ASSET_PATH_RE.test(p))
    .sort();
  svgAssetPaths.forEach((filepath) => {
    zip.file(filepath, exportSvgAssets[filepath]);
  });

  const binaryMap = bundle.binaryAssets ?? {};
  const binaryAssetPaths = Object.keys(binaryMap)
    .filter((p) => SAFE_ASSET_PATH_RE.test(p))
    .sort();
  binaryAssetPaths.forEach((filepath) => {
    zip.file(filepath, binaryMap[filepath], { binary: true });
  });

  if (studioState) {
    zip.file('readmeprism-config.json', JSON.stringify(studioState, null, 2));
  }

  const allAssetPaths = [...svgAssetPaths, ...binaryAssetPaths].sort();
  const hasAssets = allAssetPaths.length > 0;

  const cleanUser = username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9-]/g, '');
  const hasRealUser = cleanUser.length > 0;
  const targetUser = hasRealUser ? cleanUser : 'your-github-username';
  const authorName = escapeGuideTableCell(
    (displayName || '').trim() || (hasRealUser ? cleanUser : 'Your Name')
  );

  const autoRefreshConfig = sanitizeAutoRefreshConfig(studioState?.autoRefresh);
  const shouldIncludeAutoRefresh =
    options.includeAutoRefresh ?? (Boolean(studioState) && autoRefreshConfig.enabled);
  let hasAutoRefresh = false;

  if (shouldIncludeAutoRefresh) {
    const workflowYaml = generateAutoRefreshWorkflowYaml(targetUser, autoRefreshConfig);
    zip.file(AUTO_REFRESH_WORKFLOW_PATH, workflowYaml);
    const scriptSource = await loadRefreshScriptSource(options.refreshScriptSource);
    if (scriptSource) {
      zip.file(AUTO_REFRESH_SCRIPT_PATH, scriptSource);
    }
    hasAutoRefresh = true;
  }

  const githubOrigin = 'https://' + 'github.com';
  const profileUrl = `${githubOrigin}/${targetUser}`;
  const repoSlug = `${targetUser}/${targetUser}`;
  const repoUrl = `${githubOrigin}/${repoSlug}`;
  const cloneUrl = `${repoUrl}.git`;
  const newRepoUrl = `${githubOrigin}/new`;
  const octocatUrl = `${githubOrigin}/octocat`;
  const octocatRepoUrl = `${githubOrigin}/octocat/octocat`;

  const assetTreeLines = hasAssets
    ? allAssetPaths
        .map((p, idx) => `${idx === allAssetPaths.length - 1 ? '└──' : '├──'} ${p}`)
        .join('\n')
    : '└── (No external asset files needed — Markdown only)';

  const guide = `# How to Publish Your GitHub Profile README

Welcome, **${authorName}**! Follow either **Option A (GitHub Website)** or **Option B (Git Terminal)** below to make this README live on your GitHub profile.

---

## 1. Your Personalized Repository Details

GitHub displays a special profile README when you create a **public** repository whose name is **identical** to your GitHub username.

| Field | Generic Example (Dummy) | Your Details${hasRealUser ? '' : ' (Replace with yours)'} |
| :--- | :--- | :--- |
| **Full Name** | Jane Doe | **${authorName}** |
| **GitHub Username** | \`octocat\` | \`${targetUser}\` |
| **Your GitHub Profile Link** | ${octocatUrl} | ${profileUrl} |
| **Special Profile Repo Name** | \`octocat/octocat\` | \`${repoSlug}\` |
| **Special Profile Repo Link** | ${octocatRepoUrl} | ${repoUrl} |

> **Important:** The repository name MUST match your username (\`${targetUser}\`), and visibility MUST be set to **Public**.

---

## 2. What Is Inside This ZIP

Unzip this archive on your computer first. Do **not** upload the \`.zip\` file itself to GitHub.

\`\`\`text
${targetUser.toLowerCase()}-github-readme/
├── README.md              <-- Your main GitHub profile file (upload to repo root)
├── HOW-TO-UPLOAD.md       <-- This guide (optional, you do not need to upload it)${studioState ? '\n├── readmeprism-config.json <-- Re-import into ReadmePrism anytime or power Auto-Refresh' : ''}${hasAutoRefresh ? `\n├── ${AUTO_REFRESH_WORKFLOW_PATH} <-- Scheduled GitHub Action (${AUTO_REFRESH_LABELS[autoRefreshConfig.schedule]})\n├── ${AUTO_REFRESH_SCRIPT_PATH}   <-- Zero-dependency SVG & stats recompiler` : ''}
${assetTreeLines}
\`\`\`

---

## Option A: Upload Using the GitHub Website (No Git Needed)

1. **Create your special profile repository** (skip if you already have \`${repoSlug}\`):
   - Open: ${newRepoUrl}
   - **Repository name:** enter \`${targetUser}\` (GitHub will show a green *"You found a secret!"* box).
   - **Visibility:** select **Public**.
   - Check **Add a README file** (or leave empty), then click **Create repository**.
2. **Unzip** the downloaded file \`${targetUser.toLowerCase()}-github-readme.zip\` on your computer.
3. Open your profile repository: ${repoUrl}
4. Click **Add file** → **Upload files**.
5. Drag and drop **\`README.md\`**${hasAssets ? ' **AND the entire `assets` folder**' : ''} into the upload area.
   ${hasAssets ? '- **Keep the folder structure intact:** make sure every SVG, image, and GIF stays inside `assets/` (do not drag individual asset files into the root folder).' : ''}
   - If GitHub warns that \`README.md\` already exists, uploading replaces it automatically.
6. Scroll down, enter a commit message like \`Update profile README\`, select **Commit directly to the \`main\` branch**, and click **Commit changes**.
7. Visit your live profile: **${profileUrl}** (press \`Cmd+Shift+R\` or \`Ctrl+Shift+R\` to refresh).

---

## Option B: Push Using Git Terminal (Developers)

1. Clone your profile repository (create it first at ${newRepoUrl} named \`${targetUser}\` if it does not exist yet):

\`\`\`bash
git clone ${cloneUrl}
cd ${targetUser}
\`\`\`

2. Copy \`README.md\`${hasAssets ? ' and the `assets/` folder' : ''} from the unzipped download into this folder.
3. Commit and push to \`main\`:

\`\`\`bash
git add README.md${hasAssets ? ' assets' : ''}
git commit -m "feat: update GitHub profile README"
git push origin main
\`\`\`

4. Open **${profileUrl}** to see your updated profile live.

---

## Troubleshooting

- **Images, GIFs, or SVG cards look broken:** Confirm the \`assets/\` folder is at the root of \`${repoSlug}\` (e.g. \`${repoUrl}/tree/main/assets\`) and that \`README.md\` is in the root next to it.
- **README does not appear on my profile page:** Check that the repository is **Public** and named exactly \`${targetUser}\` (matching your GitHub username).
- **Still seeing an old version:** GitHub caches images briefly via Camo—hard refresh (\`Cmd+Shift+R\` / \`Ctrl+Shift+R\`) or wait 1–2 minutes.${
    hasAutoRefresh
      ? `

---

## Automatic Refresh (GitHub Actions)

This bundle includes **${AUTO_REFRESH_WORKFLOW_PATH}** (${AUTO_REFRESH_LABELS[autoRefreshConfig.schedule]}) and **${AUTO_REFRESH_SCRIPT_PATH}**.

1. Upload the \`.github/\` folder and \`readmeprism-config.json\` alongside \`README.md\` and \`assets/\` (GitHub's web uploader may skip hidden dot-folders, so use Git or upload the files inside \`.github/workflows/\` and \`.github/scripts/\` directly).
2. Open **Actions → Update GitHub Profile README → Run workflow** to verify your first automated refresh.
3. No extra secrets are required — the workflow uses GitHub's built-in \`GITHUB_TOKEN\`. To include private contribution counts, add a fine-grained PAT as a repository secret named \`METRICS_TOKEN\`.`
      : ''
  }
`;

  zip.file('HOW-TO-UPLOAD.md', guide);
  const zipFilename = `${targetUser.toLowerCase()}-github-readme.zip`;

  return {
    zip,
    zipFilename,
    assetPaths: allAssetPaths,
    guideMarkdown: guide,
    hasAutoRefresh,
  };
}

export async function downloadReadmeZip(
  bundle: ExportableBundle,
  username: string,
  displayName?: string,
  studioState?: StudioSessionState
): Promise<string> {
  const { zip, zipFilename } = await createReadmeZip(
    bundle,
    username,
    displayName,
    studioState
  );

  const blob = await zip.generateAsync({ type: 'blob' });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = zipFilename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return zipFilename;
}

export interface CreatedAssetsZip {
  zip: JSZip;
  zipFilename: string;
  assetPaths: string[];
}

/**
 * Packages strictly self-hosted files under assets/ (SVGs + uploaded binary media)
 * so users who already pasted README.md can upload just the assets/ folder.
 */
export async function createAssetsOnlyZip(
  bundle: ExportableBundle,
  username: string,
  studioState?: StudioSessionState,
  options: { skipFontVectorization?: boolean } = {}
): Promise<CreatedAssetsZip> {
  const zip = new JSZip();

  let exportSvgAssets = bundle.assets || {};
  const fontId = studioState?.activeDocument?.typography?.fontId;
  if (!options.skipFontVectorization && fontId && EXPRESSIVE_DISPLAY_FONT_IDS.has(fontId)) {
    try {
      const { vectorizeBundleDisplayFonts } = await import('./svgFontVectorizer');
      exportSvgAssets = await vectorizeBundleDisplayFonts(exportSvgAssets, fontId);
    } catch {
      exportSvgAssets = bundle.assets || {};
    }
  }

  const svgAssetPaths = Object.keys(exportSvgAssets)
    .filter((p) => SAFE_ASSET_PATH_RE.test(p))
    .sort();
  svgAssetPaths.forEach((filepath) => {
    zip.file(filepath, exportSvgAssets[filepath]);
  });

  const binaryMap = bundle.binaryAssets ?? {};
  const binaryAssetPaths = Object.keys(binaryMap)
    .filter((p) => SAFE_ASSET_PATH_RE.test(p))
    .sort();
  binaryAssetPaths.forEach((filepath) => {
    zip.file(filepath, binaryMap[filepath], { binary: true });
  });

  const cleanUser = username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9-]/g, '');
  const targetUser = cleanUser.length > 0 ? cleanUser : 'your-github-username';
  const zipFilename = `${targetUser.toLowerCase()}-readme-assets.zip`;

  return {
    zip,
    zipFilename,
    assetPaths: [...svgAssetPaths, ...binaryAssetPaths].sort(),
  };
}

export async function downloadAssetsOnlyZip(
  bundle: ExportableBundle,
  username: string,
  studioState?: StudioSessionState
): Promise<string> {
  const { zip, zipFilename } = await createAssetsOnlyZip(bundle, username, studioState);
  const blob = await zip.generateAsync({ type: 'blob' });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = zipFilename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return zipFilename;
}