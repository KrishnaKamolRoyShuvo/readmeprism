import JSZip from 'jszip';
import type { GeneratedBundle } from './layoutTypes';
import type { StudioSessionState } from './studioStore';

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
}

export async function createReadmeZip(
  bundle: ExportableBundle,
  username: string,
  displayName?: string,
  studioState?: StudioSessionState,
  options: { skipFontVectorization?: boolean } = {}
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
├── HOW-TO-UPLOAD.md       <-- This guide (optional, you do not need to upload it)${studioState ? '\n├── readmeprism-config.json <-- Re-import into ReadmePrism anytime to refresh stats' : ''}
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
- **Still seeing an old version:** GitHub caches images briefly via Camo—hard refresh (\`Cmd+Shift+R\` / \`Ctrl+Shift+R\`) or wait 1–2 minutes.
`;

  zip.file('HOW-TO-UPLOAD.md', guide);
  const zipFilename = `${targetUser.toLowerCase()}-github-readme.zip`;

  return {
    zip,
    zipFilename,
    assetPaths: allAssetPaths,
    guideMarkdown: guide,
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