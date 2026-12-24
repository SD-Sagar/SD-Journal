-- Add special-day flagging to journal_entries and drawing_entries
ALTER TABLE public.journal_entries
ADD COLUMN IF NOT EXISTS is_special BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_journal_entries_user_special
ON public.journal_entries (user_id, is_special, entry_date DESC);

ALTER TABLE public.drawing_entries
ADD COLUMN IF NOT EXISTS is_special BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_drawing_entries_user_special
ON public.drawing_entries (user_id, is_special, entry_date DESC);
