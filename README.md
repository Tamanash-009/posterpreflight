# PosterPreflight

<img src="public/icons/logo.svg" width="72" alt="PosterPreflight logo">

**Proof the file. Then publish.** A private browser-based publishing preflight that checks the *actual exported image* before it goes live, with a visual crop preview and human review checklist.

**[Open the live app](https://posterpreflight.vercel.app/)**

## App preview

![Actual desktop review with the synthetic sample](docs/preview-v1.1/review.png)

*Actual running application, using a fictional poster.*

## The problem

A polished composition can still ship at the wrong dimensions, compress poorly, lose information in a crop, or miss an updated event date. Canva and Adobe Express are excellent authoring and resizing tools, while PosterPreflight provides a **separate handoff check** for the already-exported static image. It does not redesign or resize the original file.

Built for campus organizers, event teams, and freelance designers who need to describe what was measured and what a human checked. It is framework-free, with no account, backend, key, or third-party service at runtime.

## Who it is for

- Campus club and event teams checking deadline, venue, logo and framing details before posting.
- Freelance graphic designers handing an exported asset to a client or reviewer.
- Social media coordinators comparing static artwork with several publishing targets.

**Typical use:** upload the exported event poster, choose the intended target, review the measured dimensions, size and simulated crop, complete the human checks, then download a review record. It is a final checkpoint, not another design editor.

## What it does

- Decodes actual PNG, JPEG and WebP files locally. Reads the file signature and dimensions before decoding, then uses decoded browser dimensions for all measurements.
- Compares export dimensions and aspect ratio against five curated design targets. Calculates the native pixels remaining after a simulated center crop and reports insufficient source resolution.
- Measures file size and reports a working-size budget, distinguishing design targets from platform-specific references.
- Displays the original framing, a centered target-crop preview, and an approximate safety guide. The guide is visual only; it does not detect where text is.
- Records five explicit manual reviews: text legibility, names/dates, safe-area placement, contrast, and rights/approvals.
- Downloads a plain-text evidence report containing the technical results and reviewer confirmations, not the image or original filename. Reviews reset on a new image or target.
- Runs as an installable PWA with a cached app shell and synthetic example, so the core workflow can function offline after an initial successful load.

## Preview

| Initial desktop view | Full mobile workflow |
| --- | --- |
| ![Desktop landing workspace](docs/preview-v1.1/desktop.png) | <img src="docs/preview-v1.1/mobile.png" width="300" alt="Actual mobile workflow, including preview, checks, and export"> |

Screenshots were captured from the running built app, not generated mockups. The sample poster is fictional.

**v1.1.1 accessibility patch:** The 13px review icon is darkened to #80501f on #f6eadd (5.75:1, previously 4.33:1). The service worker reads only its current versioned cache so returning offline users do not keep the older palette; existing caches are not deleted.

**v1.1 visual refresh:** Charcoal production desk, orange annotation accents, sharp review panels, a compressed editorial entry view, and a purpose-made synthetic calibration poster. All technical and manual checks remain intact. [Original v1.0 desktop](docs/preview-desktop.png), [review](docs/preview-review.png), and [mobile](docs/preview-mobile.png) screenshots are retained as release history.

## Getting started

Requirements: Node.js 20+; npm; any modern browser with JavaScript. No production npm dependencies.

```bash
npm ci
npm test
npm run build
npm start
```

Open `http://127.0.0.1:4177/`. Use the synthetic **Try demo** first, choose a publishing target, inspect the crop and technical findings, tick the human checklist only after reviewing your own artwork, and download the report.

To use with Vercel, import this repo, set the framework preset to Other, build command to `npm run build`, and output directory to `dist`. The supplied `vercel.json` includes content-security and no-sniff headers. This static application has no environment variables.

## Architecture

```mermaid
flowchart LR
  A[Local PNG / JPEG / WebP] --> B[Byte and signature checks]
  B --> C[Browser image decode]
  C --> D[Measurements and target rules]
  C --> E[Centered crop and guide]
  D --> F[Manual checklist]
  E --> F
  F --> G[Plain-text report]
  H[Service worker] --> I[Cached static shell and demo]
  I --> C
```

`src/core.mjs` holds pure header parsing, target definitions, crop calculations, analysis and report generation. `src/app.mjs` connects these functions to file selection, image previews and report download. `public/` is the static interface, icons, service worker and synthetic sample. `scripts/build.mjs` copies the release assets to `dist/`; `tests/` contains public synthetic fixtures and Node tests.

## Target references

The presets are specific design choices, not universal upload guarantees. Sources reviewed December 29, 2026:

| Target | Dimensions | Interpretation |
| --- | --- | --- |
| Square social | 1080 × 1080 | House target, 5 MB working budget |
| Portrait social | 1080 × 1350 | House target; 5 MB working budget |
| Instagram Story | 1080 × 1920 | [Meta Stories learning guide](https://en-gb.facebook.com/business/learn/lessons/instagram-stories); 5 MB working budget, not Meta's upload limit |
| Meta Instagram feed image ad | 1440 × 1800 | [Meta engagement image ad guide](https://business-auth.facebook.com/business/ads-guide/update/image/instagram-feed/outcome-engagement); 30 MB official target limit exceeds this app's safety cap |
| LinkedIn landscape | 1200 × 628 | Editorial house target; [LinkedIn photo guidance](https://www.linkedin.com/help/linkedin/answer/a527229/share-photos-or-videos?lang=en) recommends 1080px width and lists 5 MB limit; other ratios can be valid |

The Story guide takes conservative approximate margins from [Meta Stories image ad guidance](https://en-gb.facebook.com/business/ads-guide/update/image/instagram-story/traffic/website?locale=en_GB), not a pixel-perfect organic-story overlay. Other guides use a 6% house margin. User should verify the actual platform preview.

Unlike [Canva Resize](https://www.canva.com/en_in/help/resize/) and [Adobe Express Image Resizer](https://www.adobe.com/express/feature/image/resize), this tool produces evidence without modifying or uploading the source artwork.

## Privacy and security

- Images are not uploaded, retained in browser storage, or transmitted. They exist in memory; leaving/reloading clears the review. The service worker caches only the public app assets, not uploaded files.
- File size limited to 20,000,000 bytes; header validation rejects unsupported types and estimated dimensions above 40 megapixels. Decoded dimensions are checked as well. Selected files use typed Blob object URLs and are revoked when replaced or cleared.
- User notes are plain text and rendered through DOM text nodes, never HTML. The exported report includes optional notes, so review for personal information before sharing.
- No analytics, third-party scripts or account. Official references open only when clicked.
- The deployment configuration restricts script and image sources and denies camera/microphone/geolocation.

## Verification

| Check | Result |
| --- | --- |
| Node test suite | 12/12 pass |
| Build | Static dist produced |
| Synthetic PNG file upload | 1080 × 1350, actual browser decoded dimensions, 4/4 technical checks passed |
| JPEG and WebP input | 480 × 320 files correctly identified; low-resolution warning/fail |
| Wrong file type | Error shown, stale analysis cleared, export disabled |
| Center crop | Warning appears when target switches; original mode and guide toggle respond |
| Human checklist | Five confirmations recorded; resetting publishing target returns to zero |
| Downloaded report | Actual file opened in test; dimensions, manual confirmations, test note and no original filename |
| Responsive | 360, 375, 390 and 768 CSS px with no horizontal overflow; mobile menu and Escape tested |
| Offline | Headless Chromium cached-shell reload and sample analysis passed with network offline |
| Browser errors | No uncaught page errors during verified sequence |
| v1.1.1 contrast and upgrade regression | 59 focused Chromium assertions: actual JPEG analysis; status icon/label/chip colors on desktop, 390px and offline reload; prior-cache isolation; import/export and reset |

Run the source-level checks with `npm test` and `npm run build`. Browser regression script is `scripts/browser-smoke.mjs`. For local E2E, install Puppeteer Core into a separate environment (or install with `npm install --no-save puppeteer-core`) and provide a working Chromium executable.

```bash
CHROMIUM_PATH=/path/to/chromium node scripts/browser-smoke.mjs
# Or set PUPPETEER_MODULE to an absolute Puppeteer Core ES module path
```

The browser run starts its own local server, performs real uploads and downloads, captures screenshots and exercises offline mode. No physical-device installation or third-party platform upload was independently tested.

For the focused contrast/PWA upgrade regression (with Python Playwright installed separately):

```bash
npm run build
CHROMIUM_PATH=/path/to/chromium python scripts/browser-contrast-regression.py
```

The contrast test measures the rendered status colors; it does not certify application-wide WCAG compliance.

## Limits

This tool is a preflight assistant, not an official publishing or safety validator. It does **not** implement OCR, text detection, automatic contrast checks, authenticity, copyright classification, print/DPI or color-profile QA, advanced image-quality detection, EXIF reporting, animated-frame analysis, editing, or actual platform upload. Browser decoding behavior may vary by image and browser. A technically valid high-pixel image can still appear blurry; use manual inspection. A failed target check does not mean a platform necessarily rejects it. Correct framing and source rights remain the publisher's responsibility.

**Ready for final human review** means all local checks and manual confirmations are complete, not that content was verified or approved by a third party.

## Contributing

Reproduce problems with synthetic, non-sensitive images. Add unit fixtures for deterministic parser/rule changes, a browser scenario for UI changes, and update target references when platform guidance changes. Avoid adding third-party runtime data transfer.

Built for Tamanash Chakraborty's portfolio.
