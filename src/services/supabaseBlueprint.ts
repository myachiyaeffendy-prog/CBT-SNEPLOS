export interface RelationalColumnSpec {
  name: string;
  type: string;
  constraint: string;
  description: string;
}

export interface RelationalTableSpec {
  tableName: string;
  title: string;
  description: string;
  indexes: string[];
  columns: RelationalColumnSpec[];
}

export const RELATIONAL_SCHEMA_SPECS: RelationalTableSpec[] = [
  {
    tableName: 'cbt_settings',
    title: '0. Tabel Identitas Sekolah & Ujian (cbt_settings)',
    description:
      'Menyimpan nama sekolah/madrasah, nama kegiatan/ujian, tahun pelajaran, dan logo instansi terkompresi.',
    indexes: ['PRIMARY KEY (id)'],
    columns: [
      { name: 'id', type: 'TEXT', constraint: "PRIMARY KEY DEFAULT 'default'", description: 'ID konfigurasi tunggal' },
      { name: 'school_name', type: 'TEXT', constraint: 'NOT NULL', description: 'Nama sekolah atau madrasah' },
      { name: 'event_name', type: 'TEXT', constraint: 'NOT NULL', description: 'Nama kegiatan / periode ujian' },
      { name: 'academic_year', type: 'TEXT', constraint: 'NOT NULL', description: 'Tahun pelajaran aktif' },
      { name: 'logo_url', type: 'TEXT', constraint: 'NOT NULL DEFAULT ""', description: 'Data URI / URL logo sekolah' },
      { name: 'login_theme', type: 'TEXT', constraint: "DEFAULT 'academic_blue'", description: 'Tema visual halaman login aktif' },
      { name: 'updated_at_ms', type: 'BIGINT', constraint: 'NOT NULL', description: 'Timestamp pembaruan terakhir' },
    ],
  },
  {
    tableName: 'cbt_users',
    title: '1. Tabel Pengguna (cbt_users)',
    description:
      'Menyimpan akun Proktor, Guru (akses khusus per kelas), dan Siswa Peserta Ujian per sesi ujian beserta identitas sekolah dan NISN/NIP.',
    indexes: ['idx_cbt_users_role (role)', 'idx_cbt_users_nisn (nisn_or_nip)', 'idx_cbt_users_exam (exam_id, nisn_or_nip)'],
    columns: [
      { name: 'id', type: 'TEXT', constraint: 'PRIMARY KEY', description: 'ID unik pengguna' },
      { name: 'nisn_or_nip', type: 'TEXT', constraint: 'NOT NULL', description: 'Nomor peserta/NISN atau NIP proktor/guru' },
      { name: 'nama', type: 'TEXT', constraint: 'NOT NULL', description: 'Nama lengkap pengguna' },
      { name: 'kelas', type: 'TEXT', constraint: 'NOT NULL', description: 'Rombel kelas siswa atau kelas binaan guru' },
      { name: 'password_hash', type: 'TEXT', constraint: 'NOT NULL', description: 'Kredensial masuk peserta/guru/proktor' },
      { name: 'role', type: 'TEXT', constraint: "CHECK ('admin'|'guru'|'student')", description: 'Peran akses sistem' },
      { name: 'school_name', type: 'TEXT', constraint: 'NOT NULL', description: 'Nama sekolah atau madrasah' },
      { name: 'exam_id', type: 'TEXT', constraint: 'NULLABLE', description: 'ID sesi ujian khusus peserta' },
    ],
  },
  {
    tableName: 'cbt_exams',
    title: '2. Tabel Sesi Ujian (cbt_exams)',
    description:
      'Menyimpan konfigurasi paket ujian, durasi, KKM, token 6 karakter, pengacakan, dan kebijakan anti-kecurangan.',
    indexes: ['idx_cbt_exams_active_token (is_active, token)'],
    columns: [
      { name: 'id', type: 'TEXT', constraint: 'PRIMARY KEY', description: 'ID sesi ujian' },
      { name: 'title', type: 'TEXT', constraint: 'NOT NULL', description: 'Judul paket ujian' },
      { name: 'subject', type: 'TEXT', constraint: 'NOT NULL', description: 'Mata pelajaran' },
      { name: 'duration_minutes', type: 'INTEGER', constraint: 'CHECK (5..360)', description: 'Durasi pengerjaan dalam menit' },
      { name: 'kkm', type: 'NUMERIC(5,2)', constraint: 'CHECK (0..100)', description: 'Kriteria Ketuntasan Minimal' },
      { name: 'token', type: 'CHAR(6)', constraint: 'NOT NULL', description: 'Token akses 6 karakter' },
      { name: 'anti_cheat_policy', type: 'TEXT', constraint: "CHECK ('strict_auto_submit'|'log_only')", description: 'Kebijakan penindakan pelanggaran' },
      { name: 'max_violations', type: 'INTEGER', constraint: 'DEFAULT 3', description: 'Batas peringatan sebelum Auto-Submit' },
    ],
  },
  {
    tableName: 'cbt_questions',
    title: '3. Tabel Bank Soal (cbt_questions)',
    description:
      'Relasi N:1 ke cbt_exams (ON DELETE CASCADE). Menyimpan prompt LaTeX/KaTeX, gambar terkompresi, opsi JSONB, dan kunci jawaban.',
    indexes: ['idx_cbt_questions_exam_order (exam_id, order_index)'],
    columns: [
      { name: 'id', type: 'TEXT', constraint: 'PRIMARY KEY', description: 'ID butir soal' },
      { name: 'exam_id', type: 'TEXT', constraint: 'FK -> cbt_exams(id)', description: 'Relasi paket ujian induk' },
      { name: 'order_index', type: 'INTEGER', constraint: 'NOT NULL', description: 'Urutan soal dasar' },
      { name: 'type', type: 'TEXT', constraint: "CHECK ('pg'|'pg_kompleks'|'benar_salah'|'menjodohkan'|'esai')", description: 'Tipe butir soal' },
      { name: 'prompt', type: 'TEXT', constraint: 'NOT NULL', description: 'Teks soal dengan sintaks $LaTeX$' },
      { name: 'image_url', type: 'TEXT', constraint: 'NULLABLE', description: 'URL Storage atau data URI terkompresi' },
      { name: 'options', type: 'JSONB', constraint: 'NOT NULL', description: 'Array opsi [{id, text, imageUrl}]' },
      { name: 'correct_answer', type: 'JSONB', constraint: 'NOT NULL', description: 'Kunci jawaban atau kata kunci esai' },
      { name: 'points', type: 'NUMERIC(6,2)', constraint: 'DEFAULT 10', description: 'Bobot poin butir soal' },
    ],
  },
  {
    tableName: 'cbt_submissions',
    title: '4. Tabel Lembar Jawaban (cbt_submissions)',
    description:
      'Relasi N:1 ke cbt_exams dan cbt_users dengan UNIQUE(exam_id, student_id). Menyimpan timer, jawaban JSONB, dan skor akhir.',
    indexes: ['idx_cbt_submissions_exam_status (exam_id, status)', 'idx_cbt_submissions_student (student_id)'],
    columns: [
      { name: 'id', type: 'TEXT', constraint: 'PRIMARY KEY', description: 'Format {examId}_{studentId}' },
      { name: 'exam_id', type: 'TEXT', constraint: 'FK -> cbt_exams(id)', description: 'Relasi ujian' },
      { name: 'student_id', type: 'TEXT', constraint: 'FK -> cbt_users(id)', description: 'Relasi peserta' },
      { name: 'status', type: 'TEXT', constraint: "CHECK ('not_started'|'in_progress'|'submitted'|'force_submitted')", description: 'Status pengerjaan live' },
      { name: 'started_at', type: 'BIGINT', constraint: 'NULLABLE', description: 'Epoch ms waktu mulai ujian' },
      { name: 'answers', type: 'JSONB', constraint: 'DEFAULT {}', description: 'Peta jawaban {questionId: value}' },
      { name: 'doubtful_ids', type: 'JSONB', constraint: 'DEFAULT []', description: 'Array ID soal ragu-ragu' },
      { name: 'violation_count', type: 'INTEGER', constraint: 'DEFAULT 0', description: 'Akumulasi pelanggaran' },
      { name: 'score', type: 'NUMERIC(5,2)', constraint: 'NULLABLE', description: 'Nilai akhir skala 0-100' },
      { name: 'device_session_id', type: 'TEXT', constraint: 'NOT NULL', description: 'Pengunci sesi perangkat (Reset Login)' },
    ],
  },
  {
    tableName: 'cbt_cheat_logs',
    title: '5. Tabel Log Pelanggaran (cbt_cheat_logs)',
    description:
      'Tabel append-only terpisah agar pencatatan pelanggaran dari ratusan siswa tidak mengunci baris tabel cbt_submissions.',
    indexes: ['idx_cbt_cheat_logs_exam_ts (exam_id, timestamp DESC)'],
    columns: [
      { name: 'id', type: 'TEXT', constraint: 'PRIMARY KEY', description: 'ID log pelanggaran' },
      { name: 'exam_id', type: 'TEXT', constraint: 'FK -> cbt_exams(id)', description: 'Relasi ujian' },
      { name: 'student_id', type: 'TEXT', constraint: 'FK -> cbt_users(id)', description: 'Relasi peserta' },
      { name: 'type', type: 'TEXT', constraint: 'CHECK (5 tipe event)', description: 'Jenis pelanggaran terdeteksi' },
      { name: 'detail', type: 'TEXT', constraint: 'NOT NULL', description: 'Deskripsi kejadian keamanan' },
      { name: 'timestamp', type: 'BIGINT', constraint: 'NOT NULL', description: 'Epoch ms waktu kejadian' },
    ],
  },
];

export const SUPABASE_SCHEMA_SQL = `-- ============================================================================
-- UjianKu CBT — Skema Basis Data Relasional PostgreSQL (Supabase)
-- Dioptimalkan untuk 100 - 500+ peserta ujian serentak
-- ============================================================================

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

ALTER TABLE public.cbt_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_cheat_logs ENABLE ROW LEVEL SECURITY;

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

NOTIFY pgrst, 'reload schema';`;
