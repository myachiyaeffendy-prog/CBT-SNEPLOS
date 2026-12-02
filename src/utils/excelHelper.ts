import * as XLSX from 'xlsx';
import type {
  Exam,
  ItemAnalysisRow,
  Question,
  QuestionType,
  Submission,
  User,
} from '../types/cbt';

interface RawExcelQuestionRow {
  Tipe?: string;
  Pertanyaan?: string;
  Opsi_A?: string;
  Opsi_B?: string;
  Opsi_C?: string;
  Opsi_D?: string;
  Opsi_E?: string;
  Kunci_Jawaban?: string;
  Bobot_Poin?: number | string;
}

function normalizeQuestionType(raw?: string): QuestionType {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'pg_kompleks' || val === 'pg kompleks' || val === 'kompleks') {
    return 'pg_kompleks';
  }
  if (val === 'benar_salah' || val === 'benar/salah' || val === 'bs') {
    return 'benar_salah';
  }
  if (
    val === 'menjodohkan' ||
    val === 'jodohkan' ||
    val === 'matching' ||
    val === 'pasangan'
  ) {
    return 'menjodohkan';
  }
  if (val === 'esai' || val === 'essai' || val === 'isian') {
    return 'esai';
  }
  return 'pg';
}

/**
 * Mengunduh file template Excel (.xlsx) untuk impor bank soal massal.
 */
export function downloadQuestionTemplateExcel(): void {
  const sampleRows: RawExcelQuestionRow[] = [
    {
      Tipe: 'pg',
      Pertanyaan: 'Jika $f(x) = 3x^2 - 4x + 5$, maka nilai $f\'(2)$ adalah ...',
      Opsi_A: '6',
      Opsi_B: '8',
      Opsi_C: '10',
      Opsi_D: '12',
      Opsi_E: '14',
      Kunci_Jawaban: 'B',
      Bobot_Poin: 10,
    },
    {
      Tipe: 'pg_kompleks',
      Pertanyaan: 'Pilih dua pernyataan yang benar tentang reaksi kesetimbangan $\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3$:',
      Opsi_A: 'Laju reaksi maju sama dengan laju reaksi balik',
      Opsi_B: 'Konsentrasi reaktan dan produk selalu sama besar',
      Opsi_C: 'Penambahan tekanan menggeser kesetimbangan ke arah NH3',
      Opsi_D: 'Katalis menggeser posisi kesetimbangan ke kanan',
      Opsi_E: '',
      Kunci_Jawaban: 'A,C',
      Bobot_Poin: 15,
    },
    {
      Tipe: 'benar_salah',
      Pertanyaan: 'Hukum II Newton menyatakan bahwa percepatan benda berbanding lurus dengan gaya total yang bekerja padanya ($\\vec{a} = \\frac{\\sum \\vec{F}}{m}$).',
      Opsi_A: 'Benar',
      Opsi_B: 'Salah',
      Opsi_C: '',
      Opsi_D: '',
      Opsi_E: '',
      Kunci_Jawaban: 'BENAR',
      Bobot_Poin: 10,
    },
    {
      Tipe: 'menjodohkan',
      Pertanyaan: 'Pasangkan senyawa kimia di sebelah kiri dengan nama yang tepat di sebelah kanan:',
      Opsi_A: '$H_2O$ => Air',
      Opsi_B: '$NaCl$ => Garam dapur',
      Opsi_C: '$CO_2$ => Karbon dioksida',
      Opsi_D: '$O_2$ => Gas oksigen',
      Opsi_E: '',
      Kunci_Jawaban: 'otomatis',
      Bobot_Poin: 15,
    },
    {
      Tipe: 'esai',
      Pertanyaan: 'Tuliskan nama organel sel tumbuhan tempat berlangsungnya proses fotosintesis:',
      Opsi_A: '',
      Opsi_B: '',
      Opsi_C: '',
      Opsi_D: '',
      Opsi_E: '',
      Kunci_Jawaban: 'kloroplas',
      Bobot_Poin: 15,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 52 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 16 },
    { wch: 12 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template_Soal');
  XLSX.writeFile(workbook, 'Template_Impor_Soal_UjianKu_CBT.xlsx');
}

/**
 * Membaca file Excel (.xlsx/.xls) menjadi daftar soal siap simpan ke Bank Soal.
 */
export async function parseQuestionsFromExcel(
  file: File,
  examId: string,
  startingOrderIndex: number
): Promise<Question[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki lembar kerja (sheet).');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<RawExcelQuestionRow>(sheet, { defval: '' });
  if (rows.length === 0) {
    throw new Error('Lembar kerja Excel kosong.');
  }

  const parsed: Question[] = [];
  rows.forEach((row, index) => {
    const prompt = String(row.Pertanyaan || '').trim();
    if (!prompt) return;

    const type = normalizeQuestionType(row.Tipe);
    const pointsNum = Number(row.Bobot_Poin);
    const points = Number.isFinite(pointsNum) && pointsNum > 0 ? pointsNum : 10;
    const rawKey = String(row.Kunci_Jawaban || '').trim();

    let options: Question['options'] = [];
    let correctAnswer: string | string[] = rawKey;

    if (type === 'pg' || type === 'pg_kompleks') {
      const candidateLetters: Array<{ id: string; value?: string }> = [
        { id: 'A', value: row.Opsi_A },
        { id: 'B', value: row.Opsi_B },
        { id: 'C', value: row.Opsi_C },
        { id: 'D', value: row.Opsi_D },
        { id: 'E', value: row.Opsi_E },
      ];
      options = candidateLetters
        .filter((item) => String(item.value || '').trim().length > 0)
        .map((item) => ({
          id: item.id,
          text: String(item.value).trim(),
        }));

      if (type === 'pg_kompleks') {
        correctAnswer = rawKey
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);
      } else {
        correctAnswer = rawKey.toUpperCase() || 'A';
      }
    } else if (type === 'benar_salah') {
      options = [
        { id: 'BENAR', text: String(row.Opsi_A || 'Benar').trim() || 'Benar' },
        { id: 'SALAH', text: String(row.Opsi_B || 'Salah').trim() || 'Salah' },
      ];
      correctAnswer = rawKey.toUpperCase().startsWith('S') ? 'SALAH' : 'BENAR';
    } else if (type === 'menjodohkan') {
      const pairCandidates = [
        row.Opsi_A,
        row.Opsi_B,
        row.Opsi_C,
        row.Opsi_D,
        row.Opsi_E,
      ]
        .map((v) => String(v || '').trim())
        .filter(Boolean);

      const leftOpts: Question['options'] = [];
      const rightOpts: Question['options'] = [];
      const pairs: string[] = [];

      pairCandidates.forEach((cell, pairIdx) => {
        const parts = cell.split(/\s*(?:=>|::|\||↔|<->)\s*/);
        const leftText = (parts[0] || '').trim();
        const rightText = (parts.slice(1).join(' ') || '').trim();
        if (leftText && rightText) {
          const lId = `L${leftOpts.length + 1}`;
          const rId = `R${rightOpts.length + 1}`;
          leftOpts.push({ id: lId, text: leftText });
          rightOpts.push({ id: rId, text: rightText });
          pairs.push(`${lId}:${rId}`);
        } else if (leftText && !rightText && pairIdx >= 0) {
          // Jika hanya berisi pengecoh kanan dengan awalan "PENGECOH:"
          const cleanDist = leftText.replace(/^pengecoh\s*:\s*/i, '').trim();
          if (cleanDist) {
            rightOpts.push({
              id: `R${rightOpts.length + 1}`,
              text: cleanDist,
            });
          }
        }
      });

      options = [...leftOpts, ...rightOpts];
      correctAnswer = pairs;
    } else {
      options = [];
      correctAnswer = rawKey;
    }

    parsed.push({
      id: `q_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
      examId,
      orderIndex: startingOrderIndex + parsed.length,
      type,
      prompt,
      options,
      correctAnswer,
      points,
    });
  });

  if (parsed.length === 0) {
    throw new Error('Tidak ada baris soal yang valid ditemukan. Pastikan kolom "Pertanyaan" terisi.');
  }

  return parsed;
}

/**
 * Mengekspor rekap nilai peserta dan analisis butir soal ke file Excel (.xlsx).
 */
export function exportExamReportToExcel(
  exam: Exam,
  submissions: Submission[],
  analysisRows: ItemAnalysisRow[]
): void {
  const scoreRows = submissions.map((sub, idx) => {
    const nilai = sub.score ?? 0;
    const statusLabel =
      sub.status === 'submitted'
        ? 'Selesai'
        : sub.status === 'force_submitted'
          ? 'Paksa Selesai'
          : sub.status === 'in_progress'
            ? 'Sedang Mengerjakan'
            : 'Belum Login';

    return {
      No: idx + 1,
      NISN: sub.nisn,
      Nama_Peserta: sub.studentName,
      Kelas: sub.kelas,
      Status: statusLabel,
      Pelanggaran: sub.violationCount,
      Nilai_Akhir: sub.score !== null ? Number(nilai.toFixed(1)) : '-',
      Keterangan_KKM:
        sub.score !== null
          ? nilai >= exam.kkm
            ? 'Tuntas'
            : 'Belum Tuntas'
          : 'Menunggu',
      Waktu_Submit: sub.submittedAt
        ? new Date(sub.submittedAt).toLocaleString('id-ID')
        : '-',
    };
  });

  const analysisExport = analysisRows.map((row) => ({
    Nomor_Soal: row.number,
    Tipe: row.type.toUpperCase(),
    Cuplikan_Soal: row.promptPreview,
    Jumlah_Penjawab: row.totalAttempts,
    Jumlah_Benar: row.correctCount,
    Tingkat_Benar_Persen: Number((row.correctRate * 100).toFixed(1)),
    Kategori_Kesukaran: row.difficultyLabel,
  }));

  const wb = XLSX.utils.book_new();
  const wsScores = XLSX.utils.json_to_sheet(scoreRows);
  wsScores['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 28 },
    { wch: 14 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 22 },
  ];

  const wsAnalysis = XLSX.utils.json_to_sheet(analysisExport);
  wsAnalysis['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 52 },
    { wch: 16 },
    { wch: 14 },
    { wch: 20 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(wb, wsScores, 'Rekap_Nilai');
  XLSX.utils.book_append_sheet(wb, wsAnalysis, 'Analisis_Butir_Soal');

  const safeTitle = exam.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  XLSX.writeFile(wb, `Rekap_CBT_${safeTitle}.xlsx`);
}

interface RawExcelMemberRow {
  NISN_No_Peserta?: string | number;
  NISN?: string | number;
  No_Peserta?: string | number;
  Nama_Lengkap?: string;
  Nama?: string;
  Kelas?: string;
  Password?: string | number;
  Kata_Sandi?: string | number;
  Asal_Sekolah?: string;
  Sekolah?: string;
}

function generateMemberPin(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

/**
 * Mengunduh contoh template Excel (.xlsx) untuk impor daftar anggota / peserta ujian per sesi.
 */
export function downloadMemberTemplateExcel(
  examTitle = 'Sesi Ujian CBT',
  defaultClass = 'XII IPA 1'
): void {
  const sampleRows = [
    {
      NISN_No_Peserta: '202601001',
      Nama_Lengkap: 'Ahmad Fauzi Ramadhan',
      Kelas: defaultClass,
      Password: '123456',
      Asal_Sekolah: '',
    },
    {
      NISN_No_Peserta: '202601002',
      Nama_Lengkap: 'Zahra Putri Maharani',
      Kelas: defaultClass,
      Password: '',
      Asal_Sekolah: '',
    },
    {
      NISN_No_Peserta: '202601003',
      Nama_Lengkap: 'Rafi Pratama Putra',
      Kelas: defaultClass,
      Password: 'CBT789',
      Asal_Sekolah: '',
    },
  ];

  const guideRows = [
    {
      Kolom: 'NISN_No_Peserta',
      Wajib: 'Ya',
      Keterangan: 'Nomor peserta ujian atau NISN siswa (unik dalam satu sesi).',
    },
    {
      Kolom: 'Nama_Lengkap',
      Wajib: 'Ya',
      Keterangan: 'Nama lengkap peserta yang tampil di kartu ujian & rekap nilai.',
    },
    {
      Kolom: 'Kelas',
      Wajib: 'Opsional',
      Keterangan: `Jika kosong, otomatis diisi kelas sesi (${defaultClass}).`,
    },
    {
      Kolom: 'Password',
      Wajib: 'Opsional',
      Keterangan: 'Kata sandi login siswa. Jika dikosongkan, sistem membuat PIN 6 karakter otomatis.',
    },
    {
      Kolom: 'Asal_Sekolah',
      Wajib: 'Opsional',
      Keterangan: 'Jika kosong, otomatis mengikuti Pengaturan Sekolah aktif.',
    },
  ];

  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(sampleRows);
  wsData['!cols'] = [
    { wch: 20 },
    { wch: 30 },
    { wch: 16 },
    { wch: 16 },
    { wch: 28 },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 20 }, { wch: 12 }, { wch: 64 }];

  XLSX.utils.book_append_sheet(wb, wsData, 'Daftar_Peserta');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk_Pengisian');

  const safeExam = examTitle.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
  XLSX.writeFile(wb, `Template_Anggota_${safeExam || 'CBT'}.xlsx`);
}

/**
 * Mem-parse file Excel (.xlsx/.xls/.csv) menjadi daftar akun peserta siap impor ke sesi tertentu.
 */
export async function parseMembersFromExcel(
  file: File,
  examId: string,
  defaultClass: string,
  defaultSchool: string
): Promise<User[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki lembar kerja (sheet).');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<RawExcelMemberRow>(sheet, { defval: '' });
  if (rows.length === 0) {
    throw new Error('Lembar kerja Excel peserta masih kosong.');
  }

  const seenNisn = new Set<string>();
  const parsed: User[] = [];

  rows.forEach((row, idx) => {
    const rawNisn = String(
      row.NISN_No_Peserta ?? row.NISN ?? row.No_Peserta ?? ''
    ).trim();
    const rawNama = String(row.Nama_Lengkap ?? row.Nama ?? '').trim();
    if (!rawNisn || !rawNama) return;

    const dedupKey = rawNisn.toLowerCase();
    if (seenNisn.has(dedupKey)) return;
    seenNisn.add(dedupKey);

    const rawKelas = String(row.Kelas || '').trim() || defaultClass || 'Umum';
    const rawPass = String(row.Password ?? row.Kata_Sandi ?? '').trim();
    const rawSchool =
      String(row.Asal_Sekolah ?? row.Sekolah ?? '').trim() || defaultSchool;

    parsed.push({
      id: `stu_${examId}_${Date.now()}_${idx}_${Math.random()
        .toString(36)
        .slice(2, 5)}`,
      nisnOrNip: rawNisn,
      nama: rawNama,
      kelas: rawKelas,
      password: rawPass || generateMemberPin(),
      role: 'student',
      schoolName: rawSchool,
      examId,
    });
  });

  if (parsed.length === 0) {
    throw new Error(
      'Tidak ditemukan baris peserta yang valid. Pastikan kolom "NISN_No_Peserta" dan "Nama_Lengkap" terisi.'
    );
  }

  return parsed;
}

/**
 * Mengekspor daftar akun peserta sesi ujian (termasuk Password & Token sesi) ke Excel (.xlsx).
 */
export function exportMembersToExcel(exam: Exam, students: User[]): void {
  const rows = students.map((stu, idx) => ({
    No: idx + 1,
    Sesi_Ujian: exam.title,
    Token_Ujian: exam.token,
    NISN_No_Peserta: stu.nisnOrNip,
    Nama_Lengkap: stu.nama,
    Kelas: stu.kelas,
    Kata_Sandi: stu.password,
    Asal_Sekolah: stu.schoolName,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 36 },
    { wch: 14 },
    { wch: 18 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Kartu_Akun_Peserta');

  const safeTitle = exam.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 35);
  XLSX.writeFile(wb, `Daftar_Akun_Peserta_${safeTitle}.xlsx`);
}
