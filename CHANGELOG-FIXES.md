# Fixes in this release

Review scope: all backend code (`lib/*`, `app/api`, `worker`, schema, scripts) read in full; UI files `auth-screen`, `participant`, `workspace`, `app-ui`, `settings`, `help`, `rich-editor` read in full; `landing`, `trainings`, `form-builder`, `reports`, `template-editor` checked by pattern scan (links, HTML injection, storage, upload limits) plus lint, **not** line-by-line. Nothing was tested in a real browser.

## Security
| # | Problem | Fix |
|---|---------|-----|
| 1 | Admin-set landing-page links were not validated; a `javascript:` URL would run on click for every visitor (CSP allows inline script). | Rejected on save (http/https only) and filtered again when served. |
| 2 | Password minimum was 8 (README promised 14). Password could equal username on change/reset, or be unchanged. | Minimum 12 everywhere (server + UI); new password must differ from current and from the username; admin reset checks the target's username. |
| 3 | Wrong authenticator codes at login were not counted, allowing online guessing of the 6-digit code. | OTP failures now count toward the lockout. |
| 4 | Anyone could lock out any known username (global per-username counter of 5). | Lockout is now per IP+username (5/30 min) plus a high global per-username ceiling (25/30 min), so an attacker no longer blocks the real user from other IPs. |
| 5 | Worker overwrote the media `Content-Security-Policy: sandbox` header on every response. | Per-response CSP is preserved. |
| 6 | Help-desk upload buffered up to 105 MB in a Worker (128 MB memory limit) and would crash. | 5 MB per image, 27 MB per request. UI text updated. |
| 7 | Any staff member could delete any other member's template. | Only the creator or an admin. |
| 8 | Admin could edit/deactivate/reset their own account via member endpoints; last-admin guard missing. | Blocked (self-service goes through account settings); last active admin is protected. |
| 9 | Dev server bound to `0.0.0.0` (LAN-visible) despite docs saying localhost-only. | `localhost`. |
| 10 | Your `.dev.vars` (real-looking `TELEGRAM_TOKEN`, `DATA_KEY`) and a local DB were inside the ZIP. | Removed from this ZIP; `dev.vars.example` added. **Rotate that Telegram token** (see below). |
| 11 | Expired rate-limit and session rows only cleaned by a manual admin button. | Opportunistic cleanup on login. |

## Logic / backend
- Form created from a template started at "version 2" (template's version leaked in). Now 1.
- Saving a form or activity without the version/revision field returned a generic 503; now a clear 400.
- Assigning the same member twice to an activity caused a 503; deduplicated.
- CSV export contained the internal `__other__:` marker; now `Lainnya: …`.
- Empty "Lainnya" field gave a confusing "invalid choice"; now says what to do.
- Deleting an activity/form/help report removed storage files *before* the database row; if the DB step failed, files were lost. Order reversed.
- `expires_at` is normalised to ISO so string comparison with "now" is exact.
- **First-admin setup now works outside the Sites platform** with `SETUP_MODE=code` + `SETUP_CODE` (16+ chars). Previously it required a platform-only header, so a self-hosted deploy could never create its admin.

## UI/UX
- Setup form only asks for a setup code when the server needs one.
- Participants get a "leave site?" warning if they have unsent answers.
- Link dialog in the rich-text editor no longer throws on a malformed URL.
- Password hints/min-lengths consistent (12).

## Packaging
- Removed one-off `scripts/_once-rename.mjs` (it overwrote the workspace name and privacy notice if run), stale `dist/`, `.next/`, `.test-build/`, `.sites-runtime/` logs, `tsbuildinfo`, `node_modules`.
- `npm test` now runs typecheck + 47 tests; added `npm run build:local` (works in Windows CMD).
- Original `.git` kept (single commit, no credentials in config or history).

## Batch D — dependency and CSP upgrades
- Upgraded `next 16.5.1`, `react/react-dom/react-server-dom-webpack 19.3.1`, `vinext 1.4.8`, `zod 4.6.7`, `drizzle-orm 0.45.4`, `drizzle-kit 0.31.11`, `tailwindcss 4.3.5`, `wrangler 4.172.1`, `@cloudflare/vite-plugin 1.72.1`, and UI libs. `xlsx` moved to the official SheetJS 0.20.3 tarball (patches the prototype-pollution and ReDoS advisories).
- `fflate` overridden to 0.7.5 (fixes malformed-ZIP64 infinite loop in the OG-image path).
- CSP tightened in `lib/security.ts`: `frame-ancestors 'none'`, `base-uri 'none'`, `frame-src`/`child-src 'none'`, `worker-src`/`manifest-src 'self'`, and `upgrade-insecure-requests` only on HTTPS. `X-Frame-Options` is now `DENY`. Media keeps its own stricter sandbox CSP.
- `npm audit` now reports **0 critical, 1 high, 4 moderate** (was 3 critical / 18 high). The remaining high is Vite's dev server on Windows (`launch-editor`/`fs.deny`); all remaining moderates are dev-only tooling in `drizzle-kit`'s esbuild chain. Neither ships in the production Worker.
- One local build caveat: `vite@8.4.2`'s `rolldown@1.4.0` native binding is blocked by Windows Application Control on the build machine, so this branch pins `vite@8.0.13` (its advisories are dev-server only). CI/Linux can bump to 8.4.2 when the policy allows.

## Role hierarchy, publish approval, and report QC
- Roles are now **admin > Staf HRP (`staf_hrp`) > Pimpinan (`pimpinan`) > Pengaju**. Migration `0007_roles_review_qc.sql` maps old `staff` accounts to `staf_hrp` and `analyst` accounts to `pimpinan`. Pengaju remains the public requester without an account.
- Training and form publication now uses a review flow: `draft -> pending -> published`, with `rejected` (revision required) and `closed`. Staf HRP submits a form for review and can withdraw it back to draft or close a published form; Pimpinan approves/rejects with a mandatory note; admin can publish directly.
- Pimpinan can read all trainings, inspect full form questions (including answer keys) for review, view and exclude responses for QC, and view reports. Pimpinan cannot edit forms/trainings, import or archive trainings, delete responses, or export CSV.
- Report QC is a non-blocking marker stored in `report_qc` (`pending`, `approved`, `rejected`). Reports and exports remain usable while QC is pending or rejected.
- Added the **Review & QC** page for pending form publications and report QC, plus audit events `form.submit_review`, `form.submit_withdraw`, `form.approve`, `form.reject`, `form.closed`, `report.qc_submit`, `report.qc_approve`, and `report.qc_reject`.

## Verified
`tsc` clean · 47/47 tests · `test:local` passes · production build succeeds (`vinext build`, cron trigger present in `dist/server/wrangler.json`) · real dev server smoke test (pages 200, bad login rejected, session cookie flags, cross-origin POST blocked, security headers + CSP present).

## Known limitations (not changed)
- Reports aggregate up to 50,000 responses per form; the per-response detail table and CSV export still refuse more than 5,000 per form.
- A participant can enter someone else's pairing code first and "use up" that code (inherent to code-based pairing).
- Login has no recovery codes for lost authenticators; MFA is optional.
- CSP still allows inline scripts/styles (framework requirement); no malware scan or EXIF stripping on uploads.
- Automatic purge runs on Cloudflare Workers via cron; the Sites/Path A deploy needs the manual maintenance command in `DEPLOY.md`, and backups are a documented runbook, not automated.
- Public participant links need the hosting layer to allow anonymous access to `/isi/*` and `/api/public/*`.
