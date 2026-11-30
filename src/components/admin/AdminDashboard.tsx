import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  MonitorCheck,
  BarChart2,
  LogOut,
  RotateCcw,
  Menu,
  X,
  Database,
  Settings,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { isFirebaseConfigured } from '../../services/firebaseConfig';
import { isSupabaseActive } from '../../services/supabaseClient';
import { SchoolLogo } from '../common/SchoolLogo';
import { ExamManager } from './ExamManager';
import { SoalEditor } from './SoalEditor';
import { LiveMonitor } from './LiveMonitor';
import { RekapNilai } from './RekapNilai';
import { SupabaseIntegration } from './SupabaseIntegration';
import { SchoolAdminSettings } from './SchoolAdminSettings';
import type { User } from '../../types/cbt';

interface AdminDashboardProps {
  adminUser: User;
  onAdminUpdated: (user: User) => void;
  onLogout: () => void;
}

type AdminTab = 'exams' | 'questions' | 'monitor' | 'rekap' | 'database' | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminUser,
  onAdminUpdated,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('monitor');
  const [tick, setTick] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const exams = examService.getExams();
  const [selectedExamId, setSelectedExamId] = useState<string>(
    exams[0]?.id || ''
  );

  const currentExam =
    exams.find((e) => e.id === selectedExamId) || exams[0];

  const refreshData = () => setTick((t) => t + 1);

  // Langganan pembaruan real-time antar tab (BroadcastChannel / storage / Supabase Realtime)
  useEffect(() => {
    if (isSupabaseActive()) {
      void examService.pullStoreFromSupabase().then((res) => {
        if (res.ok) setTick((t) => t + 1);
      });
    }

    const unsubscribeLocal = examService.subscribeStoreChanges(() => {
      setTick((t) => t + 1);
    });
    const unsubscribeSupabase = currentExam
      ? examService.subscribeSupabaseRealtime(currentExam.id, () => {
          setTick((t) => t + 1);
        })
      : () => {};

    return () => {
      unsubscribeLocal();
      unsubscribeSupabase();
    };
  }, [currentExam?.id]);

  // Pastikan state terbaca segar setiap kali tick berubah
  void tick;
  const schoolSettings = examService.getSchoolSettings();
  const questions = currentExam
    ? examService.getQuestionsByExam(currentExam.id)
    : [];
  const roster = currentExam
    ? examService.getLiveMonitorRoster(currentExam.id)
    : [];
  const cheatLogs = currentExam
    ? examService.getCheatLogsByExam(currentExam.id)
    : [];

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'monitor', label: 'Live Monitoring', icon: MonitorCheck },
    { id: 'exams', label: 'Sesi Ujian & Token', icon: LayoutDashboard },
    { id: 'questions', label: 'Bank Soal & KaTeX', icon: FileText },
    { id: 'rekap', label: 'Rekap & Analisis', icon: BarChart2 },
    { id: 'settings', label: 'Pengaturan Sekolah', icon: Settings },
    { id: 'database', label: 'Supabase & Skema DB', icon: Database },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="px-4 py-4 border-b border-slate-200 flex items-center gap-3">
          <SchoolLogo
            logoUrl={schoolSettings.logoUrl}
            schoolName={schoolSettings.schoolName}
            size="sm"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900 truncate">
              {schoolSettings.schoolName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              TP {schoolSettings.academicYear}
            </div>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="text-xs text-slate-600">
          <div className="font-semibold text-slate-900 truncate">
            {adminUser.nama}
          </div>
          <div className="font-mono text-slate-500 mt-0.5">
            {adminUser.nisnOrNip} ·{' '}
            {isSupabaseActive()
              ? 'Supabase PostgreSQL'
              : isFirebaseConfigured()
                ? 'Cloud Firestore'
                : 'Mode Demo Lokal'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            examService.resetAllDemoData();
            refreshData();
          }}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Data Demo</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar Portal</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/50">
          <div className="w-64 bg-white h-full shadow-xl relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Workspace Utama */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 sticky top-0 z-30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-slate-900 truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {currentExam
                    ? `${currentExam.title} · Token: ${currentExam.token} · ${
                        exams.filter((e) => e.isActive).length
                      } Sesi Aktif`
                    : 'Pilih atau buat sesi ujian'}
                </p>
              </div>
            </div>

            {exams.length > 0 && (
              <select
                value={currentExam?.id || ''}
                onChange={(e) => setSelectedExamId(e.target.value)}
                aria-label="Pilih paket ujian aktif"
                className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-800 max-w-xs truncate"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.token})
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {activeTab === 'exams' && (
            <ExamManager
              exams={exams}
              selectedExamId={currentExam?.id || ''}
              onSelectExam={setSelectedExamId}
              onOpenQuestions={(examId) => {
                setSelectedExamId(examId);
                setActiveTab('questions');
              }}
              onOpenMonitor={(examId) => {
                setSelectedExamId(examId);
                setActiveTab('monitor');
              }}
              onDataChanged={refreshData}
            />
          )}

          {activeTab === 'questions' && currentExam && (
            <SoalEditor
              examId={currentExam.id}
              exams={exams}
              questions={questions}
              onSelectExam={setSelectedExamId}
              onDataChanged={refreshData}
            />
          )}

          {activeTab === 'monitor' && currentExam && (
            <LiveMonitor
              examId={currentExam.id}
              totalQuestions={questions.length}
              roster={roster}
              cheatLogs={cheatLogs}
              onDataChanged={refreshData}
            />
          )}

          {activeTab === 'rekap' && currentExam && (
            <RekapNilai
              exam={currentExam}
              questions={questions}
              roster={roster}
              onDataChanged={refreshData}
            />
          )}

          {activeTab === 'settings' && (
            <SchoolAdminSettings
              adminUser={adminUser}
              onAdminUpdated={onAdminUpdated}
              onDataChanged={refreshData}
            />
          )}

          {activeTab === 'database' && (
            <SupabaseIntegration onDataChanged={refreshData} />
          )}
        </main>
      </div>
    </div>
  );
};
