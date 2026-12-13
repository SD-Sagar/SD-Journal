# SD-Journal Supabase Setup

1. Open your Supabase project dashboard.
2. Go to **SQL Editor** -> **New query**, paste and run in order:
   - `migrations/001_initial_schema.sql`
   - `migrations/002_recycle_bin_and_styles.sql`
   - `migrations/004_password_archive.sql`
   - `migrations/005_drawing_archive.sql`
3. Go to **Authentication -> Providers -> Email** and disable **Confirm email** so registration signs users in immediately without email verification.
4. Ensure your `.env.local` contains `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
