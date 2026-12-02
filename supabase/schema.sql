-- ============================================================================
-- UjianKu CBT — Skema Basis Data Relasional PostgreSQL (Supabase)
-- Dioptimalkan untuk 100 - 500+ peserta ujian serentak
-- ============================================================================

-- 0. Tabel Pengaturan Sekolah / Madrasah & Kegiatan Ujian
CREATE TABLE IF NOT EXISTS public.cbt_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  school_name TEXT NOT NULL,
  event_name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  logo_url TEXT NOT NULL DEFAULT '',
  login_theme TEXT NOT NULL DEFAULT 'academic_blue',
  updated_at_ms BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cbt_settings ADD COLUMN IF NOT EXISTS login_theme TEXT NOT NULL DEFAULT 'academic_blue';

-- 1. Tabel Pengguna (Proktor, Guru per Kelas & Siswa Peserta Ujian per Sesi)
CREATE TABLE IF NOT EXISTS public.cbt_users (
  id TEXT PRIMARY KEY,
  nisn_or_nip TEXT NOT NULL,
  nama TEXT NOT NULL,
  kelas TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'guru', 'student')),
  school_name TEXT NOT NULL DEFAULT '',
  exam_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cbt_users ADD COLUMN IF NOT EXISTS exam_id TEXT;
ALTER TABLE public.cbt_users DROP CONSTRAINT IF EXISTS cbt_users_nisn_or_nip_key;
ALTER TABLE public.cbt_users DROP CONSTRAINT IF EXISTS cbt_users_role_check;
ALTER TABLE public.cbt_users ADD CONSTRAINT cbt_users_role_check
  CHECK (role IN ('admin', 'guru', 'student'));

CREATE INDEX IF NOT EXISTS idx_cbt_users_role ON public.cbt_users (role);
CREATE INDEX IF NOT EXISTS idx_cbt_users_nisn ON public.cbt_users (nisn_or_nip);
CREATE INDEX IF NOT EXISTS idx_cbt_users_exam ON public.cbt_users (exam_id, nisn_or_nip);

-- 2. Tabel Sesi Ujian & Token
CREATE TABLE IF NOT EXISTS public.cbt_exams (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  class_level TEXT NOT NULL DEFAULT '',
  school_name TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 5 AND duration_minutes <= 360),
  kkm NUMERIC(5,2) NOT NULL DEFAULT 75 CHECK (kkm >= 0 AND kkm <= 100),
  token CHAR(6) NOT NULL,
  token_updated_at BIGINT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  shuffle_questions BOOLEAN NOT NULL DEFAULT TRUE,
  shuffle_options BOOLEAN NOT NULL DEFAULT TRUE,
  show_score_after_submit BOOLEAN NOT NULL DEFAULT TRUE,
  anti_cheat_policy TEXT NOT NULL DEFAULT 'strict_auto_submit'
    CHECK (anti_cheat_policy IN ('strict_auto_submit', 'log_only')),
  max_violations INTEGER NOT NULL DEFAULT 3 CHECK (max_violations >= 1 AND max_violations <= 20),
  created_at BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cbt_exams_active_token ON public.cbt_exams (is_active, token);

-- 3. Tabel Bank Soal (Mendukung LaTeX/KaTeX & Gambar Terkompresi)
CREATE TABLE IF NOT EXISTS public.cbt_questions (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES public.cbt_exams (id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 1,
  type TEXT NOT NULL CHECK (type IN ('pg', 'pg_kompleks', 'benar_salah', 'menjodohkan', 'esai')),
  prompt TEXT NOT NULL,
  image_url TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  points NUMERIC(6,2) NOT NULL DEFAULT 10 CHECK (points > 0),
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cbt_questions DROP CONSTRAINT IF EXISTS cbt_questions_type_check;
ALTER TABLE public.cbt_questions ADD CONSTRAINT cbt_questions_type_check
  CHECK (type IN ('pg', 'pg_kompleks', 'benar_salah', 'menjodohkan', 'esai'));

CREATE INDEX IF NOT EXISTS idx_cbt_questions_exam_order ON public.cbt_questions (exam_id, order_index);

-- 4. Tabel Lembar Jawaban & Progres Peserta (1 Baris per Siswa per Ujian)
CREATE TABLE IF NOT EXISTS public.cbt_submissions (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES public.cbt_exams (id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.cbt_users (id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  nisn TEXT NOT NULL,
  kelas TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'submitted', 'force_submitted')),
  started_at BIGINT,
  last_sync_at BIGINT,
  submitted_at BIGINT,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  doubtful_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  violation_count INTEGER NOT NULL DEFAULT 0 CHECK (violation_count >= 0),
  score NUMERIC(5,2),
  max_possible_score NUMERIC(5,2) NOT NULL DEFAULT 100,
  essay_manual_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  device_session_id TEXT NOT NULL DEFAULT '',
  question_order JSONB NOT NULL DEFAULT '[]'::jsonb,
  option_orders JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_submission_exam_student UNIQUE (exam_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_cbt_submissions_exam_status ON public.cbt_submissions (exam_id, status);
CREATE INDEX IF NOT EXISTS idx_cbt_submissions_student ON public.cbt_submissions (student_id);

-- 5. Tabel Log Pelanggaran Anti-Kecurangan (Append-Only untuk Hindari Lock Contention)
CREATE TABLE IF NOT EXISTS public.cbt_cheat_logs (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES public.cbt_exams (id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.cbt_users (id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  nisn TEXT NOT NULL,
  kelas TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('fullscreen_exit', 'tab_switch', 'window_blur', 'shortcut_blocked', 'context_menu')),
  detail TEXT NOT NULL,
  timestamp BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cbt_cheat_logs_exam_ts ON public.cbt_cheat_logs (exam_id, timestamp DESC);

-- ============================================================================
-- Row-Level Security (RLS) & Kebijakan Akses
-- Catatan: Untuk prototipe cepat berbasis Anon Key tanpa Supabase Auth JWT,
-- aktifkan kebijakan akses terstruktur di bawah atau hubungkan Supabase Auth
-- untuk isolasi berbasis auth.uid() pada produksi skala sekolah penuh.
-- ============================================================================
ALTER TABLE public.cbt_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_cheat_logs ENABLE ROW LEVEL SECURITY;

-- Kebijakan awal untuk integrasi langsung via REST/SDK (sesuaikan dengan auth.uid() di produksi)
DROP POLICY IF EXISTS "cbt_settings_policy" ON public.cbt_settings;
CREATE POLICY "cbt_settings_policy" ON public.cbt_settings FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cbt_users_policy" ON public.cbt_users;
CREATE POLICY "cbt_users_policy" ON public.cbt_users FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cbt_exams_policy" ON public.cbt_exams;
CREATE POLICY "cbt_exams_policy" ON public.cbt_exams FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cbt_questions_policy" ON public.cbt_questions;
CREATE POLICY "cbt_questions_policy" ON public.cbt_questions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cbt_submissions_policy" ON public.cbt_submissions;
CREATE POLICY "cbt_submissions_policy" ON public.cbt_submissions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cbt_cheat_logs_policy" ON public.cbt_cheat_logs;
CREATE POLICY "cbt_cheat_logs_policy" ON public.cbt_cheat_logs FOR ALL USING (true) WITH CHECK (true);

-- Aktifkan Supabase Realtime untuk Live Monitoring Proktor
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'cbt_submissions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cbt_submissions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'cbt_cheat_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cbt_cheat_logs;
  END IF;
END $$;

-- Muat ulang schema cache PostgREST agar tabel langsung terbaca oleh API
NOTIFY pgrst, 'reload schema';

