# PBWoC site

The site for Point Blank Winter of Code: the public pages, the two forms, and the admin panel
the organisers use to review what comes in. Live at https://pointblank.club/woc.

## Running it

```sh
pnpm install
cp .env.example .env.local   # then fill it in
pnpm dev
```

| Variable                                           | What it is                                                              |
| -------------------------------------------------- | ----------------------------------------------------------------------- |
| `MONGODB_URI`                                      | Connection string. The forms answer 503 without it.                     |
| `MONGODB_DB`                                       | Database name, `pbwoc` by default.                                      |
| `ADMIN_PASSWORD`                                   | The one shared password for `/admin`. Changing it signs everyone out.   |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional. The mailbox the contact form sends through.                   |
| `GITHUB_TOKEN`                                     | Optional. A token with no scopes, for the bar check's GitHub allowance. |
| `NEXT_PUBLIC_POSTHOG_KEY`                          | Optional. PostHog project key. Analytics stays off without it.          |
| `NEXT_PUBLIC_POSTHOG_HOST`                         | PostHog ingestion host; defaults to `https://us.i.posthog.com`.         |

PostHog uses the same `/ingest` reverse proxy setup as `pbctf`, under this site's `/woc`
base path. Browser events, SDK assets and remote configuration go through `/woc/ingest`;
site cookies and unrelated authorization headers are removed before forwarding to PostHog.
Set the PostHog variables in the hosting environment before building, since Next.js embeds
`NEXT_PUBLIC_*` values in the browser bundle. Use a project key, never a personal API key.

## Layout

```
app/(site)/        public pages, wrapped in the site header and footer
app/admin/         login and the dashboard
app/api/           form endpoints, and the admin write endpoint
app/styles/        the stylesheet, one file per area
components/        site components
components/admin/  the dashboard and its parts
components/pixel/  the pixel drawings: the hero animation and the register page portraits
content/           copy and data: home page, emails, the program's dates, addresses
lib/               database, auth, the bar check, shared types
scripts/           screenshots, end to end run, sample data, logo assets
```

## How the pieces work

**Forms.** `/apply` and `/sponsor` post JSON to `app/api`. `lib/submissions.ts` whitelists the
fields per form, validates, and writes to `mentor_applications` or `sponsor_applications`. A
hidden field catches the simplest bots.

**Contact.** `/contact` posts to `app/api/contact`, which emails the message to the team inbox
over SMTP (`lib/mail.ts`) with Reply-To set to the sender. Nothing is stored. Until the `SMTP_*`
variables are set the page shows the address without a form.

**Decision emails.** In the admin, a project marked accepted or rejected can be emailed its
outcome. The wording of both emails lives in `content/emails.ts`; the preview in the panel and the
email that is sent are built by the same function. They go out from `noreply@pointblank.club`
with Reply-To set to the contact address, and the send is recorded on the entry.

**Admin.** `/admin` is a server component that reads both collections and hands them to a client
dashboard. Status changes and notes go through `PATCH /api/admin/applications/[id]`. Auth is a
single password; the session cookie is an HMAC derived from it (`lib/auth.ts`).

**The bar check.** The card on the home page and the button in the admin drawer both call
`GET /api/bar-check`, which runs `lib/barcheck.ts` on the server and caches each repository's
answer in MongoDB for six hours. With `GITHUB_TOKEN` set the server has 5,000 GitHub requests an
hour; one uncached check costs five. If the server cannot answer, the browser runs the same check
directly against GitHub on the visitor's own allowance (`lib/barcheck-client.ts`). The pass thresholds at the top of `lib/barcheck.ts` are
placeholders until the organisers settle the real numbers.

**Rate limits.** Every endpoint and the admin sign-in count requests per hour in MongoDB
(`lib/rate-limit.ts`, where all the limits are listed). There are two counts: one per network
(an IPv4 address, or an IPv6 /64) and one for the whole site. The contact form also drops a
message it has already sent in the last day. If the database is down the limiter lets requests
through instead of locking everyone out.

**Copy.** The wording of the home page, For maintainers, For contributors and Rules comes from
the team's Notion pages ("Website Content"). When it changes there, it is copied in here by hand.

**Search and AI assistants.** `content/pages.ts` lists every public page with its title and
description. Page metadata (`lib/seo.ts`), `sitemap.xml`, the breadcrumbs and `llms.txt` are all
built from that list, so a new page is added there first. The structured data is in
`lib/structured-data.ts`: the organisation, the site and the program with its stages on the home
page, the questions on Help, breadcrumbs everywhere else. None of it may say anything the pages do
not, and its dates come from `content/timeline.ts`. `/admin` and `/api` are sent with a noindex
header from `next.config.ts`.

**Timeline.** The dates live in `content/timeline.ts` and nowhere else. The timeline on the home
page reads them and works out in the browser which stage today falls in.

**Pixel drawings.** Everything in `components/pixel` is painted on a small canvas and scaled up
by whole pixels. `PixelCanvas` handles sizing and only animates while on screen. The hero's day
is written as data in `script.ts`; `scripts/storyboard.mjs` samples a loop into one image for
reviewing it.

**Styles.** Tailwind for layout utilities, plain CSS classes for anything with a name. Colours
are tokens in `app/globals.css`.

## Checks

```sh
pnpm check                              # types, lint, formatting
node scripts/posthog-check.mjs           # analytics/proxy checks; no events sent
pnpm build && pnpm start &
pnpm shots /tmp/shots                   # every page, desktop and phone, motion off
pnpm e2e                                # form -> admin -> status -> notes -> email preview -> bar check
node scripts/filmstrip.mjs out.png http://localhost:3000/woc ".site-header >> text=Rules"
```

`pnpm shots` is deterministic, so running it before and after a refactor and comparing the files
tells you whether anything moved. `pnpm e2e` writes one row to the configured database and
deletes it again.

`scripts/filmstrip.mjs` records a click and lays the frames out as one image. Use it for anything
that moves: a still screenshot cannot show a flash between two frames.

`pnpm seed` and `pnpm seed clear` add and remove sample rows for looking at the admin with data.

## Accounts

People sign in with Google or GitHub through Firebase Authentication. Firebase is only used
for that: the browser gets an ID token, `POST /api/session` checks it against Google's public
keys and sets our own session cookie, and everything about the person lives in the `users`
collection. The server holds no Firebase credential, only `SESSION_SECRET`.

`node scripts/e2e-account.mjs <base-url>` covers sessions, the profile, redirects and the
sign-in page. It cannot press the real Google and GitHub buttons, so it writes a test user's
session cookie itself; check a real sign-in by hand after changing anything in `lib/account`.

## Profiles

After signing up, a contributor sets up a profile in four steps: who they are, why open
source and what they like working on, their GitHub account and résumé, and two
confirmations. Each step is saved as it is finished. A maintainer is asked only for a name,
a country, GitHub and the confirmations. `lib/profile-rules.ts` says what is required, and
an account missing any of it is sent through setup again. The same form, on one page, is
the Account tab.

## Projects and applications

A project is an accepted registration. Contributors apply to up to three from their dashboard
and upload what each one asks for. A project asks for one to three documents, a proposal
and a résumé unless its maintainer changes the list and describes them in their own words;
maintainers see the applicants of the projects registered from
their own confirmed email, and select from them. `lib/program.ts` holds the dates that open
and close each step.

Uploads are kept in the same MongoDB cluster, in GridFS (`uploads`). `lib/files.ts` checks each
one: 2 MB at most, a document format, and contents that match the extension. It also stops
accepting files past 300 MB in total, because the cluster is shared with other sites.

Maintainer registration closes by date as well: after the deadline the form, the register
page and the calls to action switch over by themselves.

A test deployment sets `PBWOC_PREVIEW=1`, which shows the site as it is once the projects are
out (registration closed, every later step open) whatever the date. Set it for the build
too, or the pages built ahead of time start out as they would be today. It also sets
`MONGODB_DB` to a staging database. `scripts/seed-preview.mjs` fills that database with sample
projects. Run the scripts against it the same way:

```sh
MONGODB_DB=pbwoc_staging node scripts/e2e-account.mjs http://localhost:3000/woc
```

## Deploying

The site is hosted on Vercel and served at `pointblank.club/woc`: the Point Blank website
passes `/woc/*` through to it, and `woc.pointblank.club` redirects there. That is why
`BASE_PATH` in `content/site.ts` is `/woc`. Next.js adds it to links, routes and redirects by
itself; anything that calls `fetch` has to add it by hand.

The variables above are set on the Vercel project.

## License

The code is released under the [MIT License](LICENSE).

Two things in the repository are not ours to relicense: the Archivo typeface in `app/fonts` and
`public/fonts` is under the SIL Open Font License, and the Point Blank and PBWoC names and logo
remain Point Blank's.
