import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptsDir, '..');
const entryFile = path.join(rootDir, 'src/cli/refreshReadmeEntry.ts');
const outFile = path.join(rootDir, 'public/scripts/refresh-readme.mjs');

fs.mkdirSync(path.dirname(outFile), { recursive: true });

const bundle = await rolldown({
  input: entryFile,
  platform: 'node',
  external: [/^node:/],
});

try {
  await bundle.write({
    file: outFile,
    format: 'esm',
    minify: true,
    banner:
      '#!/usr/bin/env node\n// ReadmePrism Self-Contained Auto-Refresh Engine (MIT) — Zero external dependencies\n',
  });
} finally {
  await bundle.close();
}

const stat = fs.statSync(outFile);
console.log(
  `Built ${path.relative(rootDir, outFile)} (${(stat.size / 1024).toFixed(1)} KB)`
);
