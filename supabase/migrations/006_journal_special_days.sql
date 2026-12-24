-- Add special-day flagging to journal_entries
ALTER TABLE public.journal_entries
ADD COLUMN IF NOT EXISTS is_special BOOLEAN NOT NULL DEFAULT FALSE;

-- Optional index for quickly filtering special days per user
CREATE INDEX IF NOT EXISTS idx_journal_entries_user_special
ON public.journal_entries (user_id, is_special, entry_date DESC);
