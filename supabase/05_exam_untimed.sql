-- 05_exam_untimed.sql
-- Optional exam timer. duration_minutes NULL = untimed (no countdown, no deadline).
-- Existing exams keep their value and behaviour. The CHECK (duration_minutes > 0)
-- already passes for NULL (SQL CHECK treats NULL as satisfied), so it is kept as is.
-- Idempotent: DROP NOT NULL is a no-op when the column is already nullable.

alter table public.exams alter column duration_minutes drop not null;

comment on column public.exams.duration_minutes is
  'Time limit in minutes. NULL = untimed (attempt never expires). Positive integer = timed.';
