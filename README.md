# ReadmePrism

Free, privacy-first GitHub Profile README studio that turns your GitHub username or a local PDF/DOCX/TXT/MD resume into a clean `README.md` and self-hosted animated SVG asset pack.

**Live App:** https://krishnakamolroyshuvo.github.io/readmeprism/

---

## Quick Start

```sh
npm install
npm run dev       # Local dev server at http://localhost:4321/readmeprism/
npm test          # Run automated unit & 54-template integrity suite
npm run verify    # Typecheck + tests + production build
npm run build     # Production static build to ./dist/
npm run preview   # Preview production build locally
```

Requires **Node.js >= 22.23.4**.

---

## Core Capabilities

- **54 Animated Designs & 80+ Variants:** Unique SVG layouts across 9 categories (`Bento & Spatial`, `Terminal & IDE`, `Cyber & Sci-Fi HUD`, `Pixel & Creative`, `Editorial & Brutalist`, `Data & Telemetry`, `Minimal & Luxury`, `Role-Specific`, `Physical Artifacts`), paired with 16 architectural card chromes and 20 pure-SVG border effects.
- **Live GitHub GraphQL Telemetry:** Fetches public bio, avatar, top repositories, star counts, live demo URLs, 52-week contribution heatmap, active streaks, and byte-weighted language stats with zero login required.
- **Local-First CV / Resume Parser:** Extracts name, links, email, skills, projects, experience, and education from `.pdf`, `.docx`, `.txt`, and `.md` files directly in the browser (`PDF.js` + `Mammoth`), with an optional opt-in AI refinement toggle.
- **Interactive Media Cropper & IndexedDB Vault:** Upload photos, SVGs, or animated GIFs locally, adjust zoom, pan, and aspect ratio, and place media in the hero or paired beside any section.
- **Dual-Theme `<picture>` ZIP Export & Live Bundle Inspector:** Packages `README.md`, `HOW-TO-UPLOAD.md`, `readmeprism-config.json`, and self-hosted Dark/Light SVGs into a downloadable ZIP with pre-export file inspection and GitHub Camo byte-size validation. Zero visible watermarks.
- **Auto-Refreshing Profile Bundle (`v1.1.0`):** Optionally includes `.github/workflows/update-readme.yml` (Daily / Twice Daily / Weekly) and a standalone zero-dependency `.github/scripts/refresh-readme.mjs` Node script so your self-hosted SVGs auto-update commits, streaks, and repos via GitHub Actions using `GITHUB_TOKEN`.
- **Drag-and-Drop, Density Filters & Screenshot Cloning (`v1.2.0`):** Drag rows to reorder or smart-pair `50/50` in Customize Studio, filter the 54-template gallery by `Compact` / `Balanced` / `Portfolio` density, and clone a starting `LayoutDocument` palette & structure from any profile screenshot (AI Vision with automatic local canvas fallback).

---

## Tech Stack & Architecture

- **Framework:** Astro 7 (static output), React 19, Tailwind CSS v4, TypeScript
- **SVG & Export:** Pure CSS `@keyframes` inside self-hosted SVGs; `JSZip` and `opentype.js` display-font vectorization lazy-loaded on export
- **CV Parsing:** `pdfjs-dist` and `mammoth` lazy-loaded on file upload

```text
src/
├── components/
│   ├── bento/          # Translucent glass Bento template gallery
│   ├── media/          # Interactive media crop & placement preview
│   ├── CustomizeStudioView.tsx
│   ├── LandingStudioHub.tsx
│   ├── TemplateGalleryView.tsx
│   └── TemplatePreviewView.tsx
├── lib/
│   ├── templates/      # 54 template definitions across 9 category packs
│   ├── widgets/        # Pure-SVG widget renderers, card chromes & motion shaders
│   ├── bundleInspector.ts
│   ├── cvParser.ts
│   ├── github.ts
│   ├── layoutCompiler.ts
│   └── zipExport.ts
└── pages/              # Astro static routes (/, /templates/, /preview/, /customize/, /cv-to-github-readme/, /guide/)
tests/                  # Unit & integrity test suites (cvParser, bundleIntegrity)
```

---

## License & Author

Licensed under the [MIT License](./LICENSE). Built by [Krishna Kamol Roy Shuvo](https://github.com/KrishnaKamolRoyShuvo).
