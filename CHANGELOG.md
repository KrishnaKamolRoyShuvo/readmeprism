# Changelog

All notable releases for ReadmePrism are documented here.

## [1.2.0] - 2026-12-19

### Added
- **Drag-and-Drop Smart Placement:** Added HTML5 row drag handles and visual above/below/pair drop zones in `LayoutCanvasPreview.tsx`, backed by pure `moveRowToTarget` and `dropRowOntoTarget` helpers enforcing single-widget pairing rules (`tests/layoutDragDrop.test.ts`).
- **AI Screenshot-to-Layout Cloner:** Rebuilt screenshot cloning directly on `LayoutDocument` (`screenshotLayoutCloner.ts`, `cloneLayoutFromScreenshot`, and lazy-loaded `ScreenshotClonerCard.tsx`) with WCAG contrast correction and automatic local browser canvas palette fallback when offline or rate-limited (`tests/screenshotCloner.test.ts`).
- **Template Gallery Density Filter:** Added accessible `Compact`, `Balanced`, and `Portfolio` density filter pills in `TemplateGalleryView.tsx`.
- **Open-Source License & Full GEO Reference:** Added root MIT `LICENSE` and comprehensive `public/llms-full.txt` index (architecture, 14 widgets, 54 templates, and Auto-Refresh docs).

## [1.1.0] - 2026-12-18

### Added
- **Auto-Refreshing Profile Bundle (GitHub Actions):** Exported ZIPs now optionally bundle `.github/workflows/update-readme.yml` (`Daily`, `Twice Daily`, or `Weekly` cron + `workflow_dispatch`) and a zero-dependency Node ESM script (`.github/scripts/refresh-readme.mjs`) built with `rolldown` from `src/cli/refreshReadmeEntry.ts`.
- **Zero-Secret Telemetry Sync:** Uses GitHub's built-in `GITHUB_TOKEN` (with optional `METRICS_TOKEN` for private contributions) to fetch live GraphQL/REST stats and recompile `README.md` + all Dark/Light `<picture>` SVGs while preserving CV data, manual overrides, and custom binary media.
- **Studio & Inspector Controls:** Added Auto-Refresh toggle and schedule selector in Customize (`Data` tab) and Preview, `YML`/`MJS` entries in `BundleInspectorModal`, Step 05 setup docs in `/guide/`, and live Node E2E tests in `tests/autoRefresh.test.ts`.

## [1.0.0] - 2026-12-17

### Added
- **54 Unique Animated Templates & 80+ Variants:** Complete catalog across 9 categories (`Bento & Spatial`, `Terminal & IDE`, `Cyber & Sci-Fi HUD`, `Pixel & Creative`, `Editorial & Brutalist`, `Data & Telemetry`, `Minimal & Luxury`, `Role-Specific`, `Physical Artifacts`), paired with 16 architectural card chromes, 20 pure-SVG border animations, and a translucent glass Bento gallery.
- **Interactive Media Cropper & Placement Studio:** Non-destructive zoom, pan, aspect-ratio, and rounded-corner controls for custom photos, SVGs, and animated GIFs stored in local IndexedDB, with direct hero or side-by-side section placement.
- **Hardened Local & AI CV Parser:** Structured extraction for `.pdf`, `.docx`, `.txt`, and `.md` resumes with wrapped-date deduplication, project-bullet attachment, two-column PDF reconstruction, and opt-in AI refinement.
- **Live Bundle File Inspector & GitHub Camo Validator:** Pre-export modal inspecting `README.md`, `HOW-TO-UPLOAD.md`, `readmeprism-config.json`, and every Dark/Light `<picture>` SVG asset against GitHub's 5 MB Camo proxy ceiling.
- **Automated Test Suite & CI Gate:** Zero-dependency Vite SSR test runner (`npm test`, `npm run verify`) covering all 54 templates, ZIP export roundtrips, CV parsing fixtures, URL/SVG sanitization, WCAG color contrast, and Bento grid partitioning, enforced before GitHub Pages deploys.

### Improved
- **Accessibility & Cross-Device Support:** Keyboard `Skip to main content` link, global `:focus-visible` outlines, full `prefers-reduced-motion` support, mobile navigation drawer ARIA & `Escape` dismiss, hybrid touch/pen cursor guards, and 100% labeled form controls across all 6 routes and 5 studio tabs.
- **Bundle & SEO:** Removed ~7,400 lines of unused legacy code, lazy-loaded `jszip`, `opentype.js`, `pdfjs-dist`, and `mammoth` (`clipboard` chunk reduced from 252 KB to 12 KB), added a `1200x630` Open Graph card (`public/og-card.png`), and updated structured metadata and `README.md`.
