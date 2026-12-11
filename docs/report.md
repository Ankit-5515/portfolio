# Implementation report

## Included

- Responsive public portfolio, project search and category filters, direct case study and section routes, metadata, sitemap, robots and home Person structured data.
- Live WebGL exhibition on the landing route, with demand rendering, reduced-motion handling, a room directory, URL anchors, two rendering quality levels and navigable room details for browsers without WebGL.
- Local SQLite for Studio sign-in sessions, drafts, publications, revision history, media and the contact inbox. Supabase remains available for hosted authentication, row-level security, storage and persistence.
- Seed content supplied by the brief. Unconfirmed scores, dates, capabilities, awards, testimonials, social URLs and metrics are omitted or explicitly identified as proposed.

## Public routes

| Route | Function |
| --- | --- |
| `/` | Live 3D exhibition, guided rooms, URL anchors and WebGL quality controls |
| `/explore` | Compatibility redirect to the exhibition |
| `/work`, `/work/[slug]` | Searchable project collection and individual case studies |
| `/about`, `/skills`, `/experience` | Biography, technical capabilities and professional history |
| `/education`, `/achievements` | Academic background, certifications and achievements |
| `/lab` | Published AI, ML and research projects |
| `/resume`, `/resume/download` | Professional profile and configurable PDF access |
| `/contact`, `/privacy` | Validated contact form and data-use information |

The private Studio contains project, profile, public page, navigation, appearance, exhibition, résumé, revision, media, inbox and SEO screens. Content fields support direct upload and media library selection. The About page shows the owner's portrait. The exhibition displays 3D installations and project links without loading project photos.

## Current scope

Studio uses structured fields, a private summary and a live room preview. It supports configurable room models and transforms, and uploads can be reused across content fields. Rich-text layout editing, scene manipulation handles, analytics and the AI assistant remain outside this scope.

The interface uses CSS transitions and React Three Fiber camera interpolation. The lab lists published experiments and case studies. Model inference remains unimplemented.

Project artwork uses abstract placeholders until authentic screenshots are provided. The résumé preview and download appear after a PDF is configured. Supply verified portfolio links, credentials, media, academic details and project screenshots before launch.

The default social sharing image was created with the built-in image generation tool and converted to a 65 KiB WebP at `public/entrance.webp`.

> Wide 16:9 photoreal cinematic architectural photograph for a high-end developer portfolio hero. Brutalist pitch-black concrete museum interior, dramatic overhead rectangular white skylights, long dark polished stone floor, black monolithic concrete frames, glowing dim orange coral architectural light strip crossing floor. On the right half a monumental physically realistic polished brushed chrome sculpture formed by the bold typographic monogram 'AK.' on a square dark pedestal. Left 48% naturally nearly black and quiet for HTML headline overlay. Atmospheric subtle haze, monochrome, precise architectural photography, industrial luxury, no labels or other text, no human figures, no UI.

The hosted Supabase configuration and email delivery still require service credentials and deployment verification. Local contact submissions can be stored in SQLite.

## Verification

The production browser suite covers Chrome desktop and a Pixel 7 viewport emulated in Chrome. It checks public routes, project search, private route protection, mobile navigation, exhibition deep links, reduced motion, WebGL rendering and fallback. The desktop Studio test uses an isolated SQLite database to verify owner sign-in, a real image upload, private draft persistence after reload, publication to the exhibition and About page, image reuse, and sign-out.

The production build, lint, TypeScript checks and two unit tests passed. Playwright passed 17 checks and intentionally skipped the duplicate mobile Studio publishing run. Local homepage LCP was 0.97 s on desktop and 0.74 s in the emulated mobile viewport.

WebGL checks use Chromium’s software renderer on the test machine. The paint samples come from localhost and are single-run observations. A Lighthouse score, field INP, a full WCAG audit, real-device graphics performance, Safari and Firefox compatibility were not measured.
