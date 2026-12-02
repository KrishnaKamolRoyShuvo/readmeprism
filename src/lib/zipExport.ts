import JSZip from 'jszip';
import type { GeneratedBundle } from './svgEngine';

export async function downloadReadmeZip(
  bundle: GeneratedBundle,
  username: string
): Promise<string> {
  const zip = new JSZip();

  zip.file('README.md', bundle.readmeMarkdown);

  Object.entries(bundle.assets).forEach(([filepath, svgContent]) => {
    zip.file(filepath, svgContent);
  });

  const cleanUser = username.trim().replace(/[^a-zA-Z0-9-]/g, '') || 'your-username';
  const guide = `# How to Publish Your GitHub Profile README

1. Create a **public** repository on GitHub with the exact same name as your GitHub username:
   \`https://github.com/${cleanUser}/${cleanUser}\`
2. Upload **README.md** and the entire **assets/** folder from this ZIP into the root of that repository.
3. Commit to \`main\` and open \`https://github.com/${cleanUser}\` — your custom SVG profile is live!
`;

  zip.file('HOW-TO-UPLOAD.md', guide);

  const blob = await zip.generateAsync({ type: 'blob' });
  const zipFilename = `${cleanUser.toLowerCase()}-github-readme.zip`;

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