# SD-Journal

**SD-Journal** is a fully online, account-based personal productivity application built with **Next.js (App Router, JavaScript)**, **Supabase**, **Cloudinary**, **Tailwind CSS**, **Radix/shadcn-style UI primitives**, and **TipTap**.

It brings together three independent modules plus a 5-day Recycle Bin inside a responsive, themeable workspace:

1. **Sticky Notes** — Google Keep-inspired board with debounced autosave, pinning, archiving, search/sort, per-note font styles, solid color presets, built-in SVG backgrounds, and custom Cloudinary background uploads with readability overlays.
2. **Personal Journal** — Book-inspired 30-line ruled diary with exact line-grid alignment, automatic page advancement while keeping the same date, book-style page turning across written entries, calendar date jumping, graceful `12:00 AM` local midnight rollover, inline per-selection/typing font styles, **sentence-level Cloudinary photo attachments** (custom TipTap `SentenceAttachment` mark), clickable photo counter drawer, and a full-screen lightbox viewer.
3. **Bookmark Saver** — Organized link library with server-side URL metadata/favicon extraction, custom folders, relational tags, duplicate URL prevention, favorites, search/filter/sort, and safe external linking.
4. **Recycle Bin (5-Day Recovery)** — Soft-deletes Sticky Notes, Bookmark URLs, and Bookmark Folders with a 5-day countdown before permanent deletion, one-click Restore, and immediate Delete Now.
5. **Independent JSON Export & Restore** — Each module exports and restores its own versioned JSON archive (Merge or Replace All with preview & confirmation), preserving journal sentence UUIDs and Cloudinary asset references.
6. **Themes & Installable App (PWA)** — Warm Light Mode by default, **Solo Leveling System** Dark Mode (abyssal midnight navy background, electric cyan glowing borders, and ice-white text, with Red reserved strictly for delete/destructive actions), and installable desktop/mobile PWA support using `public/Neon SD-Journal Emblem.png`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, React 19, JavaScript)
- **Auth & Database:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`, PostgreSQL + Row Level Security)
- **Media Storage & Delivery:** Cloudinary (signed uploads via server API route, `f_auto,q_auto` transformations)
- **Rich-Text Editor:** TipTap (`@tiptap/react`, `StarterKit`, `Underline`, `TextStyle`, `FontFamily`, `Placeholder`, custom `SentenceAttachment` mark)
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
│       ├── 001_initial_schema.sql   # Core tables, triggers & RLS policies
│       └── 002_recycle_bin_and_styles.sql # 5-day Recycle Bin & font styles
└── src/
    ├── middleware.js                # Auth session refresh & route protection
    ├── app/
    │   ├── manifest.js              # Desktop & mobile PWA manifest
    │   ├── layout.js                # Fonts, metadata, theme & toast providers
    │   ├── page.js                  # Public landing page
    │   ├── (auth)/                  # /login, /register
    │   ├── (dashboard)/             # Protected shell + /dashboard, /journal,
    │   │                            # /sticky-notes, /bookmarks, /recycle-bin
    │   └── api/
    │       ├── cloudinary/sign/     # Server-signed Cloudinary upload params
    │       ├── cloudinary/delete/   # Owner-verified Cloudinary asset deletion
    │       └── bookmarks/metadata/  # Server-side title/description/favicon scraper
    ├── components/
    │   ├── ui/                      # Reusable UI primitives
    │   ├── shared/                  # Lightbox, Export/Restore, Confirm, Theme toggle
    │   ├── layout/                  # Responsive AppShell (sidebar + bottom nav)
    │   └── feedback/                # Route loading skeletons
    ├── lib/
    │   ├── supabase/                # Browser, server & middleware clients
    │   ├── cloudinary/              # Client upload & server signing helpers
    │   └── utils/                   # Date, URL normalization, fonts, export schema
    └── modules/
        ├── auth/                    # components, controllers, hooks, services, validations
        ├── dashboard/               # overview dashboard component
        ├── sticky-notes/            # MVC module + note themes
        ├── journal/                 # MVC module + TipTap mark + photo drawer + midnight clock
        ├── bookmarks/               # MVC module + folder/tag management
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
```

### 4. Set Up Supabase Database (Step-by-Step)

1. Sign in to [Supabase](https://supabase.com) and open your project.
2. Go to **SQL Editor** → **New query**.
3. Copy the entire contents of `supabase/migrations/001_initial_schema.sql`, paste it into the editor, and click **Run**.
4. Open another **New query**, paste the entire contents of `supabase/migrations/002_recycle_bin_and_styles.sql`, and click **Run**.
5. Go to **Authentication** → **Providers** → **Email**:
   - Turn **OFF** **Confirm email** so newly registered users are signed in immediately without waiting for email verification.
   - Click **Save**.
6. Go to **Project Settings** → **API** (or **Data API / API Keys**):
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
2. From the **Programmable Media → Dashboard**, copy:
   - **Cloud Name** → `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
3. Uploads are signed server-side by `/api/cloudinary/sign` into per-user folders (`sd-journal/<user_id>/<module>`), so `CLOUDINARY_API_SECRET` is never exposed to the browser.

### 6. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Production Deployment Guide (Supabase + Vercel)

Follow these exact steps to deploy **SD-Journal** live to production.

### Part A — Prepare Your Git Repository

1. Ensure `.env.local` is **not** committed (`.gitignore` already ignores `.env*`).
2. Commit and push your code to GitHub, GitLab, or Bitbucket:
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
4. **Framework Preset:** Confirm **Next.js** is detected (`npm run build` / `next build`).
5. **Add Environment Variables** in Vercel (**Environment Variables** section) for **Production** (and Preview if desired):
   - `NEXT_PUBLIC_APP_NAME` = `SD-Journal`
   - `NEXT_PUBLIC_APP_URL` = `https://your-project-name.vercel.app` *(update with your actual Vercel domain after first deploy if unknown)*
   - `NEXT_PUBLIC_SUPABASE_URL` = *(your Supabase Project URL)*
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = *(your Supabase anon/publishable key)*
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` = *(your Cloudinary cloud name)*
   - `CLOUDINARY_API_KEY` = *(your Cloudinary API key)*
   - `CLOUDINARY_API_SECRET` = *(your Cloudinary API secret)*
6. Click **Deploy** and wait for the build to complete.
7. Copy your live production URL (e.g., `https://sd-journal.vercel.app`). If you didn't know it beforehand, update `NEXT_PUBLIC_APP_URL` in **Vercel → Settings → Environment Variables** and trigger a **Redeploy**.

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

### Part D — Verify Production & Install as Desktop / Mobile App (PWA)

1. Visit your live `https://your-project-name.vercel.app` site.
2. Register a new account (verifies Supabase Auth + `profiles` trigger + Confirm Email OFF).
3. Test:
   - Creating & pinning a Sticky Note + uploading a custom Cloudinary background.
   - Writing in Personal Journal, changing inline font style on a selection, attaching photos to a sentence, opening the Photo Counter drawer, and turning pages.
   - Saving a Bookmark URL (verifies server-side metadata scraping).
   - Deleting a note/bookmark/folder → verifying it appears in **Recycle Bin** with a 5-day countdown → restoring or deleting immediately.
4. **Install as an App:**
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
