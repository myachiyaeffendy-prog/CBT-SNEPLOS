import type React from 'react';
import type { LoginThemeId } from '../types/cbt';

export interface LoginThemeConfig {
  id: LoginThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  swatches: {
    canvas: string;
    panel: string;
    accent: string;
  };
  pageBgClass: string;
  headerClass: string;
  brandTextClass: string;
  navLinkIdleClass: string;
  navLinkActiveClass: string;
  headerSwitchBtnClass: string;
  heroPanelStyle: React.CSSProperties;
  heroPanelClass: string;
  heroEyebrowClass: string;
  heroTitleClass: string;
  heroDescClass: string;
  heroDividerClass: string;
  heroFeatureTextClass: string;
  heroIconClass: string;
  heroGuideTitleClass: string;
  heroGuideTextClass: string;
  authCardClass: string;
  authDividerClass: string;
  authTitleClass: string;
  authSubtitleClass: string;
  tabContainerClass: string;
  tabActiveClass: string;
  tabInactiveClass: string;
  labelClass: string;
  inputClass: string;
  inputIconClass: string;
  primaryBtnClass: string;
  adminBtnClass: string;
  proktorCardClass: string;
  proktorLabelClass: string;
  proktorValueClass: string;
  proktorFillBtnClass: string;
}

export const LOGIN_THEMES: Record<LoginThemeId, LoginThemeConfig> = {
  academic_blue: {
    id: 'academic_blue',
    name: 'Biru Akademik',
    tagline: 'Panel biru tua arsitektural dengan kanvas terang bersih',
    isDark: false,
    swatches: {
      canvas: '#F4F7FB',
      panel: '#0F294A',
      accent: '#1D4ED8',
    },
    pageBgClass: 'bg-[#F4F7FB] text-slate-900',
    headerClass: 'bg-white border-b border-slate-200/90',
    brandTextClass: 'text-slate-900',
    navLinkIdleClass: 'text-slate-600 hover:text-slate-900',
    navLinkActiveClass: 'text-blue-700 underline underline-offset-4',
    headerSwitchBtnClass:
      'text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200',
    heroPanelStyle: {
      backgroundColor: '#0F294A',
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    },
    heroPanelClass: 'text-white border border-[#1B3D68]',
    heroEyebrowClass: 'text-sky-200',
    heroTitleClass: 'text-white',
    heroDescClass: 'text-slate-200',
    heroDividerClass: 'border-white/15',
    heroFeatureTextClass: 'text-slate-100',
    heroIconClass: 'text-sky-300',
    heroGuideTitleClass: 'text-white',
    heroGuideTextClass: 'text-slate-200',
    authCardClass: 'bg-white border border-slate-200 text-slate-900',
    authDividerClass: 'border-slate-200',
    authTitleClass: 'text-slate-900',
    authSubtitleClass: 'text-slate-500',
    tabContainerClass: 'bg-slate-100',
    tabActiveClass: 'bg-white text-slate-900 shadow-sm',
    tabInactiveClass: 'text-slate-600 hover:text-slate-900',
    labelClass: 'text-slate-700',
    inputClass:
      'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-600 focus:border-blue-600',
    inputIconClass: 'text-slate-400',
    primaryBtnClass: 'bg-blue-700 hover:bg-blue-800 text-white',
    adminBtnClass: 'bg-[#0F294A] hover:bg-[#163966] text-white',
    proktorCardClass: 'bg-slate-50 border border-slate-200 text-slate-800',
    proktorLabelClass: 'text-slate-500',
    proktorValueClass: 'text-slate-900',
    proktorFillBtnClass:
      'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300',
  },

  emerald_madrasah: {
    id: 'emerald_madrasah',
    name: 'Zamrud Madrasah',
    tagline: 'Nuansa hijau zamrud berwibawa untuk madrasah & sekolah',
    isDark: false,
    swatches: {
      canvas: '#F3F8F5',
      panel: '#064E3B',
      accent: '#047857',
    },
    pageBgClass: 'bg-[#F3F8F5] text-slate-900',
    headerClass: 'bg-white border-b border-emerald-950/10',
    brandTextClass: 'text-emerald-950',
    navLinkIdleClass: 'text-slate-600 hover:text-emerald-900',
    navLinkActiveClass: 'text-emerald-800 underline underline-offset-4',
    headerSwitchBtnClass:
      'text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200',
    heroPanelStyle: {
      backgroundColor: '#064E3B',
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    },
    heroPanelClass: 'text-white border border-emerald-800',
    heroEyebrowClass: 'text-emerald-200',
    heroTitleClass: 'text-white',
    heroDescClass: 'text-emerald-50/90',
    heroDividerClass: 'border-white/15',
    heroFeatureTextClass: 'text-emerald-50',
    heroIconClass: 'text-emerald-300',
    heroGuideTitleClass: 'text-white',
    heroGuideTextClass: 'text-emerald-100/90',
    authCardClass: 'bg-white border border-emerald-950/12 text-slate-900',
    authDividerClass: 'border-slate-200',
    authTitleClass: 'text-slate-900',
    authSubtitleClass: 'text-slate-500',
    tabContainerClass: 'bg-emerald-950/5',
    tabActiveClass: 'bg-white text-emerald-950 shadow-sm',
    tabInactiveClass: 'text-slate-600 hover:text-emerald-950',
    labelClass: 'text-slate-700',
    inputClass:
      'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700',
    inputIconClass: 'text-slate-400',
    primaryBtnClass: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    adminBtnClass: 'bg-emerald-950 hover:bg-emerald-900 text-white',
    proktorCardClass: 'bg-emerald-50/70 border border-emerald-200 text-emerald-950',
    proktorLabelClass: 'text-emerald-800/80',
    proktorValueClass: 'text-emerald-950',
    proktorFillBtnClass:
      'bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-300',
  },

  midnight_slate: {
    id: 'midnight_slate',
    name: 'Gelap Elegan',
    tagline: 'Mode gelap kontras tinggi yang nyaman di ruang lab komputer',
    isDark: true,
    swatches: {
      canvas: '#0B1120',
      panel: '#111827',
      accent: '#0284C7',
    },
    pageBgClass: 'bg-[#0B1120] text-slate-100',
    headerClass: 'bg-[#0F172A] border-b border-slate-800',
    brandTextClass: 'text-white',
    navLinkIdleClass: 'text-slate-300 hover:text-white',
    navLinkActiveClass: 'text-sky-400 underline underline-offset-4',
    headerSwitchBtnClass:
      'text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700',
    heroPanelStyle: {
      backgroundColor: '#111827',
      backgroundImage:
        'linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    },
    heroPanelClass: 'text-slate-100 border border-slate-800',
    heroEyebrowClass: 'text-sky-300',
    heroTitleClass: 'text-white',
    heroDescClass: 'text-slate-300',
    heroDividerClass: 'border-slate-800',
    heroFeatureTextClass: 'text-slate-200',
    heroIconClass: 'text-sky-400',
    heroGuideTitleClass: 'text-white',
    heroGuideTextClass: 'text-slate-300',
    authCardClass: 'bg-[#111827] border border-slate-800 text-slate-100',
    authDividerClass: 'border-slate-800',
    authTitleClass: 'text-white',
    authSubtitleClass: 'text-slate-400',
    tabContainerClass: 'bg-slate-900 border border-slate-800',
    tabActiveClass: 'bg-slate-800 text-white shadow-sm',
    tabInactiveClass: 'text-slate-400 hover:text-slate-200',
    labelClass: 'text-slate-200',
    inputClass:
      'bg-[#0B1120] border-slate-700 text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-sky-500 focus:border-sky-500',
    inputIconClass: 'text-slate-500',
    primaryBtnClass: 'bg-sky-600 hover:bg-sky-500 text-white',
    adminBtnClass: 'bg-slate-100 hover:bg-white text-slate-950',
    proktorCardClass: 'bg-[#0B1120] border border-slate-800 text-slate-200',
    proktorLabelClass: 'text-slate-400',
    proktorValueClass: 'text-white',
    proktorFillBtnClass:
      'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700',
  },

  teal_nusantara: {
    id: 'teal_nusantara',
    name: 'Samudra Nusantara',
    tagline: 'Kombinasi biru laut dalam dan kanvas sejuk modern',
    isDark: false,
    swatches: {
      canvas: '#F2F8F9',
      panel: '#0F3D4C',
      accent: '#0E7490',
    },
    pageBgClass: 'bg-[#F2F8F9] text-slate-900',
    headerClass: 'bg-white border-b border-cyan-950/10',
    brandTextClass: 'text-cyan-950',
    navLinkIdleClass: 'text-slate-600 hover:text-cyan-900',
    navLinkActiveClass: 'text-cyan-800 underline underline-offset-4',
    headerSwitchBtnClass:
      'text-cyan-950 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200',
    heroPanelStyle: {
      backgroundColor: '#0F3D4C',
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    },
    heroPanelClass: 'text-white border border-cyan-900',
    heroEyebrowClass: 'text-cyan-200',
    heroTitleClass: 'text-white',
    heroDescClass: 'text-cyan-50/90',
    heroDividerClass: 'border-white/15',
    heroFeatureTextClass: 'text-cyan-50',
    heroIconClass: 'text-cyan-300',
    heroGuideTitleClass: 'text-white',
    heroGuideTextClass: 'text-cyan-100/90',
    authCardClass: 'bg-white border border-cyan-950/12 text-slate-900',
    authDividerClass: 'border-slate-200',
    authTitleClass: 'text-slate-900',
    authSubtitleClass: 'text-slate-500',
    tabContainerClass: 'bg-cyan-950/5',
    tabActiveClass: 'bg-white text-cyan-950 shadow-sm',
    tabInactiveClass: 'text-slate-600 hover:text-cyan-950',
    labelClass: 'text-slate-700',
    inputClass:
      'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-cyan-700 focus:border-cyan-700',
    inputIconClass: 'text-slate-400',
    primaryBtnClass: 'bg-cyan-700 hover:bg-cyan-800 text-white',
    adminBtnClass: 'bg-[#0F3D4C] hover:bg-[#134D60] text-white',
    proktorCardClass: 'bg-cyan-50/60 border border-cyan-200 text-cyan-950',
    proktorLabelClass: 'text-cyan-800/80',
    proktorValueClass: 'text-cyan-950',
    proktorFillBtnClass:
      'bg-white hover:bg-cyan-50 text-cyan-900 border border-cyan-300',
  },

  crimson_academic: {
    id: 'crimson_academic',
    name: 'Marun Cendekia',
    tagline: 'Aksen merah marun formal yang tegas dan berkarakter',
    isDark: false,
    swatches: {
      canvas: '#F8F7F7',
      panel: '#581322',
      accent: '#9F1239',
    },
    pageBgClass: 'bg-[#F8F7F7] text-slate-900',
    headerClass: 'bg-white border-b border-rose-950/10',
    brandTextClass: 'text-slate-900',
    navLinkIdleClass: 'text-slate-600 hover:text-rose-900',
    navLinkActiveClass: 'text-rose-800 underline underline-offset-4',
    headerSwitchBtnClass:
      'text-rose-950 bg-rose-50 hover:bg-rose-100 border border-rose-200',
    heroPanelStyle: {
      backgroundColor: '#581322',
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    },
    heroPanelClass: 'text-white border border-rose-950',
    heroEyebrowClass: 'text-rose-200',
    heroTitleClass: 'text-white',
    heroDescClass: 'text-rose-50/90',
    heroDividerClass: 'border-white/15',
    heroFeatureTextClass: 'text-rose-50',
    heroIconClass: 'text-rose-200',
    heroGuideTitleClass: 'text-white',
    heroGuideTextClass: 'text-rose-100/90',
    authCardClass: 'bg-white border border-slate-200 text-slate-900',
    authDividerClass: 'border-slate-200',
    authTitleClass: 'text-slate-900',
    authSubtitleClass: 'text-slate-500',
    tabContainerClass: 'bg-slate-100',
    tabActiveClass: 'bg-white text-rose-950 shadow-sm',
    tabInactiveClass: 'text-slate-600 hover:text-rose-950',
    labelClass: 'text-slate-700',
    inputClass:
      'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-rose-700 focus:border-rose-700',
    inputIconClass: 'text-slate-400',
    primaryBtnClass: 'bg-rose-800 hover:bg-rose-900 text-white',
    adminBtnClass: 'bg-[#581322] hover:bg-[#6E182B] text-white',
    proktorCardClass: 'bg-rose-50/60 border border-rose-200 text-rose-950',
    proktorLabelClass: 'text-rose-800/80',
    proktorValueClass: 'text-rose-950',
    proktorFillBtnClass:
      'bg-white hover:bg-rose-50 text-rose-900 border border-rose-300',
  },
};

export const LOGIN_THEME_LIST: LoginThemeConfig[] = Object.values(LOGIN_THEMES);

export function normalizeLoginTheme(value: unknown): LoginThemeId {
  if (typeof value === 'string' && value in LOGIN_THEMES) {
    return value as LoginThemeId;
  }
  return 'academic_blue';
}

export function getLoginTheme(themeId?: LoginThemeId): LoginThemeConfig {
  return LOGIN_THEMES[normalizeLoginTheme(themeId)];
}
