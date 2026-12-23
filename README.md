# SD-Journal

**SD-Journal** is a fully online, account-based personal productivity application built with **Next.js 16 (App Router, JavaScript)**, **Supabase**, **Cloudinary**, **Tailwind CSS**, **Radix/shadcn-style UI primitives**, and **TipTap**.

It brings together five core modules plus a 5-day Recycle Bin inside a responsive, themeable workspace with fast client caching and server-side credential encryption:

1. **Personal Journal (`/journal`)** — Book-inspired 30-line ruled diary with exact line-grid alignment, automatic page advancement while keeping the same date, book-style page turning across written entries, calendar date jumping, graceful `12:00 AM` local midnight rollover, per-page title and mood tags, inline per-selection/typing font styles, **sentence-level Cloudinary photo attachments** (custom TipTap `SentenceAttachment` mark with desktop hover preview), clickable photo counter drawer, full-screen lightbox viewer, and multi-page PDF export.
2. **Sticky Notes (`/sticky-notes`)** — Google Keep-inspired board with debounced autosave, pinning, archiving, search/sort, per-note font styles, solid color presets, built-in SVG backgrounds, and custom Cloudinary background uploads with readability overlays.
3. **Bookmark Saver (`/bookmarks`)** — Organized link library with server-side URL metadata/favicon extraction, custom folders, relational tags, duplicate URL prevention, favorites, search/filter/sort, and safe external linking.
4. **Password Archive (`/passwords`)** — Customizable password generator (length `6/8/16/32/64`, character sets, custom text at start/between/end) and credential cards protected by **server-side AES-256-GCM encryption** (`PASSWORD_ENCRYPTION_KEY` never leaves the server; Supabase stores `enc:v1:...` ciphertext).
5. **Drawing Archive (`/drawings`)** — Date- & page-based vector SVG studio & MS Paint canvas (Pen, Highlighter, Stroke/Paint Erasers, Shapes, Vector Text, Undo/Redo, PNG & PDF export). Pages stay editable vectors in Supabase (and empty dates automatically remove their row to save storage), or load/save flattened paintings via Cloudinary (`drawing_assets`) in Paint Mode.
6. **Recycle Bin (`/recycle-bin`, 5-Day Recovery)** — Soft-deletes Sticky Notes, Bookmark URLs, Bookmark Folders, Password Archive cards, and saved Drawing Archive paintings with a 5-day countdown before permanent deletion (including Cloudinary cleanup), one-click Restore, and immediate Delete Now.
7. **Desktop Analog Clock & Themes / PWA** — PC-only (`>= 1024px`) sidebar analog clock with selectable timezones and 7 faces (`Minimal System`, `Roman Classic`, `Chronograph`, `Neon Grid`, `Bauhaus Dot`, `Antigravity Orbital`, `Antigravity Skeleton`), Warm Light Mode by default, **Solo Leveling System** Dark Mode (abyssal midnight navy background, electric cyan glowing borders, ice-white text, Red strictly for destructive actions), independent JSON **Export / Restore** per module, `staleTimes` + SWR client caching, and installable PWA support (`public/Neon SD-Journal Emblem.png`).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, React 19 + React Compiler, JavaScript)
- **Auth & Database:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`, PostgreSQL + Row Level Security + Realtime)
- **Security & Encryption:** Node.js `node:crypto` **AES-256-GCM** server-side vault encryption (`PASSWORD_ENCRYPTION_KEY`)
- **Media Storage & Delivery:** Cloudinary (signed uploads via server API route, `f_auto,q_auto` transformations)
- **Rich-Text Editor:** TipTap (`@tiptap/react`, `StarterKit`, `Underline`, `TextStyle`, `FontFamily`, `Typography`, `TextAlign`, `Placeholder`, custom `SentenceAttachment` mark)
- **Styling & UI:** Tailwind CSS v4, Radix UI primitives, Lucide React icons, `sonner` toasts, `next-themes`
- **Validation & Parsing:** Zod, Cheerio (server-side bookmark metadata extraction)

---

## Project Structure (MVC-Inspired Modular Architecture)

```text
sd-journal/
├── public/
│   ├── Neon SD-Journal Emblem.png   # App icon (browser tab, PWA, headers)
│   └── note-backgrounds/            # Built-in SVG sticky note backdrops
├── supabase/
│   ├── README.md
│   └── migrations/
│       ├── 001_initial_schema.sql          # Core tables, triggers & RLS policies
│       ├── 002_recycle_bin_and_styles.sql  # 5-day Recycle Bin & font styles
│       ├── 003_wipe_all_data.sql           # DESTRUCTIVE full-wipe script (admin only; do NOT run in setup)
│       ├── 004_password_archive.sql        # Password Archive table & Recycle Bin update
│       └── 005_drawing_archive.sql         # Drawing Archive entries, assets & Recycle Bin update
└── src/
    ├── middleware.js                # Auth session refresh & protected route guard
    ├── app/
    │   ├── manifest.js              # Desktop & mobile PWA manifest
    │   ├── layout.js                # Fonts, metadata, theme & toast providers
    │   ├── page.js                  # Public landing page
    │   ├── (auth)/                  # /login, /register
    │   ├── (dashboard)/             # Protected shell + /dashboard, /journal, /sticky-notes,
    │   │                            # /bookmarks, /passwords, /drawings, /recycle-bin
    │   └── api/
    │       ├── cloudinary/sign/     # Server-signed Cloudinary upload params
    │       ├── cloudinary/delete/   # Owner-verified Cloudinary asset deletion
    │       ├── bookmarks/metadata/  # Server-side title/description/favicon scraper
    │       ├── journal/sync/        # Keepalive endpoint for tab-hide / mobile saves
    │       └── passwords/           # AES-256-GCM CRUD (/api/passwords, /[id], /restore)
    ├── components/
    │   ├── ui/                      # Reusable UI primitives
    │   ├── shared/                  # Lightbox, Export/Restore, Confirm, Theme toggle
    │   ├── layout/                  # Responsive AppShell (sidebar, clock, mobile bottom nav)
    │   └── feedback/                # Route loading skeletons
    ├── lib/
    │   ├── cache/client-cache.js    # User-scoped browser SWR cache
    │   ├── crypto/password-cipher.js# Server-only AES-256-GCM encrypt/decrypt helpers
    │   ├── supabase/                # Browser, cached server, & middleware clients
    │   ├── cloudinary/              # Client upload & server signing helpers
    │   └── utils/                   # Date, URL normalization, fonts, export schema
    └── modules/
        ├── auth/                    # components, controllers, hooks, services, validations
        ├── dashboard/               # overview dashboard component
        ├── sticky-notes/            # MVC module + note themes
        ├── journal/                 # MVC module + TipTap marks + photo drawer + analog clock
        ├── bookmarks/               # MVC module + folder/tag management
        ├── passwords/               # MVC module + server-encrypted API client + generator
        ├── drawings/                # MVC module + SVG canvas engine + PDF & Cloudinary modals
        └── recycle-bin/             # MVC module + 5-day expiry & restore
```

---

## Local Development Setup

### 1. Prerequisites

- Node.js **20+** and npm
- A **Supabase** project
- A **Cloudinary** account

### 2. Install Dependencies

```bash
cd sd-journal
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` (or edit `.env.local` directly):

```env
NEXT_PUBLIC_APP_NAME=SD-Journal
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Supabase (safe for browser with RLS enabled)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_or_publishable_key

# Cloudinary
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
# Server-only (NEVER prefix with NEXT_PUBLIC_)
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Password Archive AES-256-GCM Encryption (server-only, NEVER prefix with NEXT_PUBLIC_)
PASSWORD_ENCRYPTION_KEY=your_64_char_hex_encryption_key
```

Generate a strong 64-character hex `PASSWORD_ENCRYPTION_KEY` with Node:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **Important:** Keep a secure backup of your `PASSWORD_ENCRYPTION_KEY`. All saved Password Archive values are encrypted with it (`enc:v1:...`), and changing or losing the key prevents decrypting previously saved passwords.

### 4. Set Up Supabase Database (Step-by-Step)

1. Sign in to [Supabase](https://supabase.com) and open your project.
2. Go to **SQL Editor** → **New query** and run the setup migrations **in this exact order**:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_recycle_bin_and_styles.sql`
   3. `supabase/migrations/004_password_archive.sql`
   4. `supabase/migrations/005_drawing_archive.sql`
   *(Skip `003_wipe_all_data.sql` — that file is only for wiping all accounts and data.)*
3. Go to **Authentication** → **Providers** → **Email**:
   - Turn **OFF** **Confirm email** so newly registered users are signed in immediately without waiting for email verification.
   - Click **Save**.
4. *(Recommended for cross-device live updates)* In **Database** → **Replication** (or SQL Editor), enable Supabase Realtime for `journal_entries`, `journal_image_attachments`, `sticky_notes`, `bookmarks`, `bookmark_folders`, `password_archive`, `drawing_entries`, and `drawing_assets`.
5. Go to **Project Settings** → **API** (or **Data API / API Keys**):
   - Copy your **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - Copy your **anon / public** (or publishable) key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

*(Optional)* If you enable the `pg_cron` extension in Supabase (**Database** → **Extensions**), you can schedule daily automatic cleanup even when inactive:

```sql
select cron.schedule(
  'purge-sd-journal-recycle-bin',
  '0 3 * * *',
  $$select public.purge_expired_recycle_bin();$$
);
```

*(Note: SD-Journal also automatically purges expired Recycle Bin rows whenever you open `/recycle-bin`.)*

### 5. Set Up Cloudinary

1. Sign in to [Cloudinary](https://cloudinary.com).
2. From **Programmable Media → Dashboard**, copy:
   - **Cloud Name** → `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
3. Uploads are signed server-side by `/api/cloudinary/sign` into per-user scoped folders (`sd-journal/<user_id>/<module>` where `<module>` is `sticky-notes`, `journal`, `bookmarks`, or `drawings`), so `CLOUDINARY_API_SECRET` is never exposed to the browser.

### 6. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Production Deployment Guide (Supabase + Vercel)

Follow these exact steps to deploy **SD-Journal** cleanly to production.

### Part A — Pre-Flight Checks & Git Push

1. Run local lint and production build verification before pushing:
   ```bash
   cd sd-journal
   npm run lint
   npm run build
   ```
2. Verify `.env.local` is **not** staged or committed (`.gitignore` already ignores `.env*`).
3. Confirm all four setup SQL migrations (`001`, `002`, `004`, `005`) have been executed on your production Supabase project.
4. Commit and push your code to GitHub, GitLab, or Bitbucket:
   ```bash
   git add .
   git commit -m "Ready SD-Journal for production deployment"
   git push origin main
   ```

### Part B — Deploy on Vercel (Step-by-Step)

1. Go to [vercel.com](https://vercel.com) and click **Add New… → Project**.
2. Import your Git repository containing **SD-Journal**.
3. **Configure Root Directory:**
   - If your Git repo root *is* `sd-journal/` (contains `package.json`), leave **Root Directory** as `./`.
   - If your Git repo root is the parent folder (`SD-Journal/`), click **Edit** next to **Root Directory** and select `sd-journal`.
4. **Framework Preset:** Confirm **Next.js** is detected (`npm run build` / `next build`, Node.js 20+ runtime).
5. **Add Environment Variables** in Vercel (**Environment Variables** section) for **Production** (and Preview if desired):
   - `NEXT_PUBLIC_APP_NAME` = `SD-Journal`
   - `NEXT_PUBLIC_APP_URL` = `https://your-project-name.vercel.app` *(update with your actual Vercel domain after first deploy if unknown)*
   - `NEXT_PUBLIC_SUPABASE_URL` = *(your Supabase Project URL)*
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = *(your Supabase anon/publishable key)*
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` = *(your Cloudinary cloud name)*
   - `CLOUDINARY_API_KEY` = *(your Cloudinary API key)*
   - `CLOUDINARY_API_SECRET` = *(your Cloudinary API secret)*
   - `PASSWORD_ENCRYPTION_KEY` = *(your 64-char hex AES-256-GCM key — keep identical to `.env.local` if migrating existing encrypted DB rows, and never prefix with `NEXT_PUBLIC_`)*
6. Click **Deploy** and wait for the build to complete.
7. Copy your live production URL (e.g., `https://sd-journal.vercel.app`). If you changed `NEXT_PUBLIC_APP_URL` after the first deploy, trigger a **Redeploy** so metadata and canonical URLs pick it up.

### Part C — Finalize Supabase Production Auth URLs

1. Open your **Supabase Dashboard** → **Authentication** → **URL Configuration**.
2. Set **Site URL** to your live Vercel URL:
   ```text
   https://your-project-name.vercel.app
   ```
3. Under **Redirect URLs**, add:
   ```text
   https://your-project-name.vercel.app/**
   http://localhost:3000/**
   ```
4. Click **Save**.

### Part D — Production Verification Checklist & PWA Install

1. Visit your live `https://your-project-name.vercel.app` site and register/sign in.
2. Verify each module end-to-end:
   - **Personal Journal:** Write across lines/pages, change selection fonts, attach a photo to a sentence, and export PDF.
   - **Sticky Notes & Bookmarks:** Create/pin a note with a Cloudinary background and save a bookmark URL (verifies server metadata scraping).
   - **Password Archive Encryption:** Save a password entry in the UI, confirm it views/edits/copies cleanly, and inspect `public.password_archive` in Supabase **Table Editor** to confirm the `password` column stores `enc:v1:...` ciphertext (never plaintext).
   - **Drawing Archive:** Sketch on a date, verify clearing the page removes empty `drawing_entries` rows, save a painting to Cloudinary (`Save to Cloud`), and load it back in Paint Mode.
   - **Recycle Bin:** Soft-delete a note, bookmark/folder, password card, or saved painting, confirm it appears under **Recycle Bin** with a 5-day timer, and verify Restore / Delete Forever.
   - **Instant Navigation:** Switch between sidebar tabs and revisit dates to confirm cached instant rendering without repeated skeleton delays.
3. **Install as an App (PWA):**
   - **Desktop (Chrome / Edge):** Click the **Install SD-Journal** icon in the address bar.
   - **Android (Chrome):** Menu → **Install app** / **Add to Home screen**.
   - **iOS (Safari):** Share → **Add to Home Screen**.
   - The installed app and browser title bar use `public/Neon SD-Journal Emblem.png`.

---

## Scripts

```bash
npm run dev     # Start local development server
npm run lint    # Run ESLint checks
npm run build   # Build optimized production bundle
npm run start   # Start production server locally
```
