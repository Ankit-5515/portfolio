# Ankit Kumar’s portfolio

Ankit Kumar’s professional portfolio, with a live 3D exhibition at `/` and a private content workspace at `/admin`.

## Run locally

Use Node.js 22.13 or newer. Run `npm ci` and `npm run dev`, then open `http://localhost:3000`. The 3D exhibition opens directly. Browsers without WebGL can still browse the room details and portfolio links. Open `/portfolio` (Overview) for the professional, non-WebGL page. Its section order, content and imagery use the same published Studio data.

### Start editing locally

1. Open `http://localhost:3000/admin/login` once. With Supabase unset, Studio creates a unique owner password in `.dimension/owner-password.txt` on your computer.
2. Sign in using that password. You can set your own password of at least 12 characters with `DIMENSION_OWNER_PASSWORD` in `.env.local` and restart the app.
3. Edit a section and upload photos directly in its image fields. Use **Save draft** for private edits and **Publish** to update the exhibition and public pages.

To change your portrait, open **Public pages → About → Owner photo** in Studio. The published portrait appears on About.

The local Studio stores drafts, publications, uploads, revisions, and inbox messages in `.dimension/studio.sqlite`. For a consistent backup, stop the server before copying the `.dimension` folder. Keep the password file and database private.

For persistent Node self-hosting, use `DIMENSION_LOCAL_STUDIO=1`, HTTPS, and a durable private volume via `DIMENSION_DATA_DIR`. Set a private owner password for that installation. Use Supabase on Vercel, where the application filesystem is ephemeral.

## Connect Supabase

1. Create a Supabase project and apply `supabase/migrations/001_dimension.sql` using the SQL editor. The migration is for a fresh project.
2. Disable public sign-ups in Supabase Auth and create the owner in the Authentication dashboard. Copy their user UUID.
3. Run `insert into public.owners (user_id) values ('YOUR_OWNER_UUID');` in the SQL editor.
4. Copy `.env.example` to `.env.local`. Enter the project URL, publishable key, server-only service role key, and a randomly generated contact rate-limit secret. Keep the latter two server-side.
5. Restart Next.js, visit `/admin/login`, and sign in. The first draft starts from the editable TypeScript seed. Save it to create the persistent draft. Publish it to populate the public snapshot.

## Deploy to Vercel

Import the repository as a Next.js project and enter the environment variables. Set `NEXT_PUBLIC_SITE_URL` for a custom domain. Canonical URLs default to https://www.ankitkumar.tech even on Vercel preview domains. Align the origin in the analytics allowlist if moving domains. Apply the migration before deploying with Supabase configured. Vercel runs `npm run build`. Configure notification email only if you have a verified Resend sender.

Public pages use the visible content in `lib/seed.ts` until the first publication and if Supabase is unreachable or returns invalid content. Each new request retries the live publication. If you see the bundled content unexpectedly, check Vercel runtime logs for `[portfolio]` and verify the Supabase project, migration, and read permissions. Private Studio data and uploads on your computer stay local.

### One-time database setup on Vercel

For a fresh Supabase project connected through Vercel, the optional setup script can apply the same SQL as step 1 above. It checks that `POSTGRES_URL`, `SUPABASE_PROJECT_REF`, and `NEXT_PUBLIC_SUPABASE_URL` identify the same project.

1. Install the isolated setup dependency with `npm ci --prefix scripts/studio --ignore-scripts`.
2. The script checks the fingerprint of the [Supabase database CA certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) before connecting. If the certificate rotates, verify the replacement before updating the pin.
3. Run `node scripts/studio/setup.mjs` in the production environment for a read-only check. Add `--apply` only for an empty Studio installation. The script refuses to overwrite existing objects and verifies permissions before committing.
4. Keep the normal build command as `npm run build`. Follow the owner enrollment steps above before signing in. Alternatively, set `OWNER_EMAIL_SHA256` to the hex SHA-256 digest of the trimmed, lowercase email for one invocation. Use `--check-owner` for a read-only status check. A separate `--enroll-owner` invocation requires a verified Auth user and an empty owner list. Keep account identifiers out of Git.

Regular builds and web requests never run the setup script.

For a new email address, set the sensitive production variable `STUDIO_INVITE_EMAIL` and allow the production `/admin/activate` URL in Supabase Auth. Run the script once with `--invite-owner` after deploying the activation page. It sends the Supabase invitation only when both the owner list and the matching Auth account are absent. Existing accounts use the verified enrollment path. Configure SMTP if the recipient is outside the Supabase team. Never put a password, invitation link, or service key in a build command.

Confirm the canonical origin, owner login, contact persistence, and public publication after configuring the deployment. The contact rate limit uses Vercel’s client-address header. Local requests share a single rate bucket.

## Verification

- `npm run lint` for ESLint.
- `npm run typecheck` for TypeScript.
- `npm test` for publication and validation tests.
- `npx playwright install chromium` and `npm run test:e2e` for the public routes, 3D landing, and owner sign-in, upload, draft and publication. The suite creates a separate local database with a temporary owner password.
- `npm run build` for the production build.

### Browser hydration warnings

The browser tests fail on React hydration diagnostics, including recoverable errors. If the only difference in the warning is `data-new-gr-c-s-check-loaded` and `data-gr-ext-installed` on `<body>`, turn off Grammarly for the portfolio site and hard-refresh. [Grammarly's per-site instructions](https://support.grammarly.com/hc/en-us/articles/115000091612-Turn-off-Grammarly-on-one-or-more-websites)

See [the Studio guide](docs/studio.md) and [the implementation report](docs/report.md).

### Troubleshooting a deployed database connection

If the deployment is Ready but runtime logs report `[portfolio] Publication unavailable (status=0 code=ENOTFOUND)`, verify that the Supabase project is active and that `NEXT_PUBLIC_SUPABASE_URL` points to its exact API origin. The endpoint, publishable key and server-only service-role key must all come from that same project. Never mix keys from different projects. Check that `publication`, `draft`, `owners`, `revisions`, `messages`, the owner-checking RPC and storage bucket exist before redirecting an existing production deployment to another database. Preserve and export any existing data first. Do not clear credentials just to silence errors.

The ordinary portfolio pages remain readable from the bundled, visible seed during a connection failure. Studio denies unauthorized access, never overwrites an inaccessible draft, and distinguishes temporary backend failure from invalid credentials. After changing Vercel environment variables, deploy a fresh build and validate public reads, the owner sign-in, an actual draft/publication and contact persistence.

## Search and privacy

The public sitemap and page metadata use the published Studio record. Empty record lists and the filtered Lab view stay out of search. Keep the Google verification HTML file in public. The default share card is public/portfolio-share.jpg (1200 × 630). A custom Studio SEO image overrides it.

Vercel Web Analytics is off by default. Review the privacy notice and plan allowances before enabling the dashboard integration and setting PORTFOLIO_ANALYTICS=1 for production. Only public page views on the canonical host are allowed. The event filter removes query strings and fragments. No form data or custom events are sent. Leave it off for previews, tests and local development.
