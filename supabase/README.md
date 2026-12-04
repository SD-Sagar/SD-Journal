# SD-Journal Supabase Setup

1. Open your Supabase project dashboard.
2. Go to **SQL Editor** -> **New query**, paste the contents of `migrations/001_initial_schema.sql`, and click **Run**.
3. Next, run `migrations/002_recycle_bin_and_styles.sql` in the **SQL Editor** to enable the 5-day Recycle Bin (`deleted_at`) and Sticky Note font styles.
4. Go to **Authentication -> Providers -> Email** and disable **Confirm email** so registration signs users in immediately without email verification.
5. Ensure your `.env.local` contains `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
