'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Smartphone,
  Activity,
  Search,
  RefreshCw,
  Lock,
  Apple,
  Clock,
  Building2,
  Phone,
  Mail,
  CheckCircle2,
  Calendar,
  Layers,
  FileSpreadsheet,
  Moon,
  Sun,
  Menu,
  X,
  LayoutDashboard,
  ShoppingBag,
  PlusCircle,
  User,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  Database,
  Globe,
  ShieldCheck,
  Check,
  ChevronDown,
  Key,
  CreditCard,
  LogOut,
  Sparkles,
  Image as ImageIcon,
  Sliders,
  Megaphone,
  MessageSquare,
  Bell,
} from 'lucide-react';
import EmployeeManagement from '@/components/admin/EmployeeManagement';
import HeroBannerManagement from '@/components/admin/HeroBannerManagement';
import WebsiteAnalyticsManagement from '@/components/admin/WebsiteAnalyticsManagement';
import GlobalUsageLimitsManagement from '@/components/admin/GlobalUsageLimitsManagement';
import SponsorManagement from '@/components/admin/SponsorManagement';
import FeedbackManagement from '@/components/admin/FeedbackManagement';
import { getClientFirestore } from '@/lib/firebase';
import { collection, getDocs, onSnapshot, query, orderBy, limit, where } from 'firebase/firestore';

interface Stats {
  totalInstalls: number;
  installsToday: number;
  iosInstalls: number;
  androidInstalls: number;
  totalOpens: number;
  totalUsers: number;
  activeUsersToday: number;
  activeUsers7Days: number;
  recentEvents: Array<{
    id: string;
    event_type: string;
    user_email: string | null;
    platform: string;
    created_at: string;
  }>;
}

interface UserRecord {
  id: string;
  user_id: string;
  email: string | null;
  phone: string | null;
  display_name: string | null;
  photo_url?: string | null;
  avatar_url?: string | null;
  photoURL?: string | null;
  picture?: string | null;
  business_name: string | null;
  device_id: string | null;
  platform: string;
  provider?: string | null;
  app_version: string;
  created_at: string;
  last_login_at: string | null;
  login_count: number;
}

interface InstallRecord {
  id: string;
  device_id: string;
  platform: string;
  os_version: string;
  app_version: string;
  brand: string;
  model_name: string;
  first_installed_at: string;
  last_seen_at: string;
  open_count: number;
}

// ─── Translations Dictionary ────────────────────────────────────────────────
const DICTIONARY = {
  ku: {
    adminTitle: 'داشبۆردی ئەدمین',
    adminSubtitle: 'بەڕێوەبردنی بەکارهێنەران و ئەپ',
    adminDescription: 'چاودێریکردنی وردی داگرتنەکان و بەکارهێنەرانی چوونەژوورەوە لە کاتی ڕاستەقینەدا',
    liveBadge: 'ڕاستەوخۆ',
    refresh: 'نوێکردنەوە',
    autoRefresh: 'نوێکردنەوەی خۆکار',
    paused: 'وەستێنراو',
    logout: 'دەرچوون',
    dateFilterLabel: 'فلتەری بەروار:',
    allTime: 'هەموو کات',
    today: 'ئەمڕۆ',
    yesterday: 'دوێنێ',
    last7Days: '٧ ڕۆژی ڕابردوو',
    last30Days: '٣٠ ڕۆژی ڕابردوو',
    thisMonth: 'ئەم مانگە',
    thisYear: 'ئەمساڵ',
    custom: 'کاستەم',
    systemSummary: 'پوختەی سیستەم',
    systemRealtime: 'ئامارەکانی سیستەم لە کاتی خۆیدا',
    systemStatus: 'دۆخی سیستەم',
    operational: 'Operational',
    totalInstallsTitle: 'کۆی تۆمارەکان (داگرتنەکان)',
    todayActiveTitle: 'چالاک و لۆگینی ئەمڕۆ',
    registeredUsersTitle: 'بەکارهێنەرانی فەرمی',
    autoRefreshEnabled: 'نوێکردنەوەی ئۆتۆماتیکی پێکراوە',
    lastUpdated: 'دوایین نوێکردنەوە:',
    now: 'ئێستا',
    usersTab: 'بەکارهێنەرە تۆمارکراوەکان',
    usersTabSub: 'لیستی بەکارهێنەرانی چوونەژوورەوە و ناوی مارکێت',
    installsTab: 'ئامێرەکان و داگرتنەکان',
    installsTabSub: 'ئامار و ئایدی ئامێرە داگیراوەکان (iOS / Android)',
    feedTab: 'چالاکییە ڕاستەوخۆکان',
    feedTabSub: 'تۆماری چرکەبەچرکەی لۆگین و کردنەوەی ئەپ',
    licensesTab: 'لایسێنسەکان',
    licensesTabSub: 'دروستکردن، ژمارەی ئایتم، کۆنترۆڵی ئۆنلاین',
    exportCsv: 'دەرهێنانی داتاکان بە فایلی Excel (CSV)',
    usersTableTitle: 'تۆماری بەکارهێنەرانی چوونەژوورەوە',
    usersTableSub: 'داتای ١٠٠٪ ڕاستەقینە لە سێرڤەری Firebase (Firestore)',
    installsTableTitle: 'ئامێرە دابەزێنراوەکان و جۆری سیستەم',
    feedTableTitle: 'تۆماری ڕاستەوخۆی چالاکییەکان',
    licensesTableTitle: 'بەڕێوەبردنی لایسێنسەکان و سەبسکرایپشن',
    licensesTableSub: 'دروستکردنی لایسێنسی فەرمی بە کلیلەکانی Ed25519 بۆ ئامێرەکانی فرۆشیار',
    allPlatforms: 'هەموو پلاتفۆڕمەکان',
    searchPlaceholder: 'گەڕان بەپێی ئیمەیڵ، ناو، ناوی کۆمپانیا، یان ئایدی ئامێر...',
    noUsersFound: 'هیچ بەکارهێنەرێک نەدۆزرایەوە.',
    noInstallsFound: 'هیچ ئامێرێکی داگیراو نەدۆزرایەوە.',
    noEventsFound: 'هیچ چالاکییەکی نوێ تۆمار نەکراوە.',
    lastLogin: 'دوایین لۆگین:',
    firstInstall: 'یەکەم داگرتن:',
    lastSeen: 'دوایین چالاکی:',
    appVersion: 'وەشانی ئەپ:',
    loginsCount: 'لۆگین',
    opensCount: 'کردنەوە',
    userLoginEvent: 'چوونەژوورەوەی نوێی بەکارهێنەر',
    appOpenEvent: 'کردنەوەی ئەپ و سیگناڵی لایڤ',
    device: 'ئامێر',
    user: 'بەکارهێنەر',
    loginTitle: 'فرۆشیار · بەڕێوەبردن',
    loginSubtitle: 'Froshiar System Administration Portal',
    usernameLabel: 'ناوی بەکارهێنەر',
    usernamePlaceholder: 'ناوی بەکارهێنەر بنووسە',
    passwordLabel: 'تێپەڕەوشە',
    passwordPlaceholder: '••••••••',
    loginButton: 'چوونەژوورەوە بۆ پانێڵ',
    loginError: 'ناوی بەکارهێنەر یان تێپەڕەوشە هەڵەیە. تکایە دووبارە هەوڵ بدەرەوە.',
    darkMode: 'دۆخی تاریک',
    lightMode: 'دۆخی ڕۆشن',
    menuTitle: 'مینیۆی بەڕێوەبردن',
    menuSubtitle: 'سیستەمی ئەدمینی فرۆشیار',
    mainSections: 'بەشە سەرەکییەکان',
    dashboardOverview: 'داشبۆردی سەرەکی (ئامارەکان)',
    dashboardOverviewSub: 'ئاماری داگرتن و بەکارهێنەران لە کاتی ڕاستەقینەدا',
    licensesPortal: 'بەڕێوەبردنی لایسێنسەکان',
    licensesPortalSub: 'دروستکردن، نوێکردنەوە، و کۆنترۆڵی ئۆنلاین',
    quickShortcuts: 'کردارە خێراکان',
    generateLicenseShortcut: 'دروستکردنی لایسێنسی نوێ',
    licenseListShortcut: 'لیستی هەموو لایسێنسەکان',
    onlineStoreSubShortcut: 'ئابوونەی فرۆشگای ئۆنلاین',
    customersShortcut: 'کڕیارەکان و پەیوەندییەکان',
    backToDashboard: 'گەڕانەوە بۆ داشبۆردی سەرەکی',
    licensePortalHeader: 'پۆڕتاڵی لایسێنس و سەبسکرایپشن',
    licensePortalDesc: 'دروستکردن و کۆنترۆڵکردنی مۆڵەتەکانی فرۆشیار بە کلیلەکانی Ed25519 Cryptography',
    menuClose: 'داخستنی مینیۆ',
    systemOnline: 'سیستەم بەستراوەتەوە',
  },
  en: {
    adminTitle: 'Admin Dashboard',
    adminSubtitle: 'App & Users Management',
    adminDescription: 'Real-time telemetry tracking of app installs, downloads, and active user logins',
    liveBadge: 'LIVE',
    refresh: 'Refresh',
    autoRefresh: 'Auto Refresh',
    paused: 'Paused',
    logout: 'Logout',
    dateFilterLabel: 'Date Filter:',
    allTime: 'All Time',
    today: 'Today',
    yesterday: 'Yesterday',
    last7Days: 'Last 7 Days',
    last30Days: 'Last 30 Days',
    thisMonth: 'This Month',
    thisYear: 'This Year',
    custom: 'Custom',
    systemSummary: 'System Summary',
    systemRealtime: 'Live real-time system metrics',
    systemStatus: 'System Status',
    operational: 'Operational',
    totalInstallsTitle: 'Total App Installs',
    todayActiveTitle: 'Active Users Today',
    registeredUsersTitle: 'Registered Users',
    autoRefreshEnabled: 'Auto-refresh enabled',
    lastUpdated: 'Last updated:',
    now: 'Just now',
    usersTab: 'Registered Users',
    usersTabSub: 'List of logged-in accounts and store names',
    installsTab: 'Devices & Installs',
    installsTabSub: 'Device hardware IDs & platforms (iOS / Android)',
    feedTab: 'Live Activity Feed',
    feedTabSub: 'Real-time stream of logins and app launches',
    licensesTab: 'Licenses & Plans',
    licensesTabSub: 'Generate, item limits, online control',
    exportCsv: 'Export Data to Excel (CSV)',
    usersTableTitle: 'Logged-in User Accounts',
    usersTableSub: '100% real data from Firebase Firestore Server',
    installsTableTitle: 'Device Installations & OS',
    feedTableTitle: 'Real-Time Event Stream',
    licensesTableTitle: 'License & Subscription Management',
    licensesTableSub: 'Cryptographically signed Ed25519 licenses bound to hardware Device ID',
    allPlatforms: 'All Platforms',
    searchPlaceholder: 'Search by email, name, business, or device ID...',
    noUsersFound: 'No users found.',
    noInstallsFound: 'No device installs found.',
    noEventsFound: 'No recent activity recorded.',
    lastLogin: 'Last Login:',
    firstInstall: 'First Installed:',
    lastSeen: 'Last Active:',
    appVersion: 'App Version:',
    loginsCount: 'Logins',
    opensCount: 'Launches',
    userLoginEvent: 'User Logged In',
    appOpenEvent: 'App Opened / Ping',
    device: 'Device',
    user: 'User',
    loginTitle: 'Froshiar · Administration',
    loginSubtitle: 'Froshiar System Administration Portal',
    usernameLabel: 'Username',
    usernamePlaceholder: 'Enter username',
    passwordLabel: 'Password',
    passwordPlaceholder: '••••••••',
    loginButton: 'Sign In to Panel',
    loginError: 'Invalid username or password. Please try again.',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    menuTitle: 'Management Menu',
    menuSubtitle: 'Froshiar Admin System',
    mainSections: 'Main Sections',
    dashboardOverview: 'Main Dashboard (Telemetry)',
    dashboardOverviewSub: 'Real-time telemetry and user stats',
    licensesPortal: 'License Management',
    licensesPortalSub: 'Generate, renew, and online cloud control',
    quickShortcuts: 'Quick Shortcuts',
    generateLicenseShortcut: 'Generate New License',
    licenseListShortcut: 'All Licenses List',
    onlineStoreSubShortcut: 'Online Store Subscriptions',
    customersShortcut: 'Customers & CRM',
    backToDashboard: 'Back to Main Dashboard',
    licensePortalHeader: 'License & Subscription Portal',
    licensePortalDesc: 'Cryptographically signed Ed25519 licenses & cloud subscriptions',
    menuClose: 'Close Menu',
    systemOnline: 'System Online',
  },
};

export default function AdminDashboardPage() {
  // ─── Domain Restriction Guard ──────────────────────────────────────────────
  // The Admin Panel is exclusively hosted on Firebase: https://managerx-bac3a.web.app/ckb/admin
  // Access from froshiar.store or vercel.app is blocked and redirected to homepage.
  const [isBlockedDomain, setIsBlockedDomain] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hostname.toLowerCase();
      return h.includes('froshiar.store') || h.includes('vercel.app');
    }
    return false;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hostname.toLowerCase();
      if (h.includes('froshiar.store') || h.includes('vercel.app')) {
        setIsBlockedDomain(true);
        window.location.replace('/');
      }
    }
  }, []);

  if (isBlockedDomain) {
    return null;
  }
  // ─── Theme & Localization ──────────────────────────────────────────────────
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [language, setLanguage] = useState<'ku' | 'en'>('ku');

  // ─── Authentication ────────────────────────────────────────────────────────
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState(false);

  // ─── Dashboard Navigation & Filters ───────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'uniqueDownloads' | 'users' | 'installs' | 'feed' | 'management' | 'heroBanner' | 'websiteAnalytics' | 'usageLimits' | 'sponsor' | 'feedbacks'>('users');
  const [licensesCount, setLicensesCount] = useState<number>(0);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'yesterday' | '7days' | '30days' | 'month' | 'year' | 'custom'>('all');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'ios' | 'android'>('all');
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, platformFilter, dateFilter]);

  // ─── Drawer & License Sub-tab Navigation ──────────────────────────────────
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [licenseSubTab, setLicenseSubTab] = useState<'generate' | 'list' | 'subscriptions' | 'customers'>('generate');

  // ─── Live Admin Notifications (Bell) ──────────────────────────────────────
  interface AdminNotificationItem {
    id: string;
    kind: 'campaign' | 'topup' | 'payment' | 'feedback' | 'install' | 'user';
    title: string;
    subtitle: string;
    createdAt: string;
    targetTab: 'sponsor' | 'management' | 'feedbacks' | 'users' | 'installs';
  }
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [pendingNotifs, setPendingNotifs] = useState<AdminNotificationItem[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('@froshiar_admin_read_notifs');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const persistReadIds = (ids: string[]) => {
    const trimmed = ids.slice(-500);
    setReadNotifIds(trimmed);
    try {
      localStorage.setItem('@froshiar_admin_read_notifs', JSON.stringify(trimmed));
    } catch {}
  };

  const markNotifRead = (id: string) => {
    if (readNotifIds.includes(id)) return;
    persistReadIds([...readNotifIds, id]);
  };

  const markAllNotifsRead = () => {
    const allIds = Array.from(new Set([...readNotifIds, ...pendingNotifs.map((n) => n.id)]));
    persistReadIds(allIds);
  };

  const unreadCount = pendingNotifs.filter((n) => !readNotifIds.includes(n.id)).length;

  useEffect(() => {
    const db = getClientFirestore();
    if (!db) return;

    let cmpItems: AdminNotificationItem[] = [];
    let topItems: AdminNotificationItem[] = [];
    let payItems: AdminNotificationItem[] = [];
    let fbItems: AdminNotificationItem[] = [];
    let instItems: AdminNotificationItem[] = [];
    let userItems: AdminNotificationItem[] = [];

    const mergeAndSet = () => {
      const all = [...cmpItems, ...topItems, ...payItems, ...fbItems, ...instItems, ...userItems].sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      );
      setPendingNotifs(all);
    };

    const u1 = onSnapshot(query(collection(db, 'sponsor_campaigns'), where('status', '==', 'pending')), (snap) => {
      cmpItems = snap.docs.map((d) => {
        const data = d.data() as { email?: string; platform?: string; totalUSD?: number; createdAt?: string };
        return {
          id: `cmp_${d.id}`,
          kind: 'campaign',
          title: language === 'ku' ? `داواکاری سپۆنسەری نوێ (${(data.platform || '').toUpperCase()})` : `New Sponsor Campaign (${data.platform || ''})`,
          subtitle: `${data.email || ''} • $${Number(data.totalUSD || 0).toFixed(2)}`,
          createdAt: data.createdAt || '',
          targetTab: 'sponsor',
        };
      });
      mergeAndSet();
    });

    const u2 = onSnapshot(query(collection(db, 'sponsor_topups'), where('status', '==', 'pending')), (snap) => {
      topItems = snap.docs.map((d) => {
        const data = d.data() as { email?: string; method?: string; amountUSD?: number; createdAt?: string };
        return {
          id: `top_${d.id}`,
          kind: 'topup',
          title: language === 'ku' ? `داواکاری باڵانسی نوێ (${(data.method || '').toUpperCase()})` : `New Top-Up (${data.method || ''})`,
          subtitle: `${data.email || ''} • $${Number(data.amountUSD || 0).toFixed(2)}`,
          createdAt: data.createdAt || '',
          targetTab: 'sponsor',
        };
      });
      mergeAndSet();
    });

    const u3 = onSnapshot(query(collection(db, 'payment_requests'), where('status', '==', 'pending')), (snap) => {
      payItems = snap.docs.map((d) => {
        const data = d.data() as { email?: string; plan?: string; createdAt?: string };
        return {
          id: `pay_${d.id}`,
          kind: 'payment',
          title: language === 'ku' ? 'داواکاری کڕینی پلانی نوێ' : 'New Plan Payment Request',
          subtitle: `${data.email || ''} ${data.plan ? `• ${data.plan}` : ''}`.trim(),
          createdAt: data.createdAt || '',
          targetTab: 'management',
        };
      });
      mergeAndSet();
    });

    const u4 = onSnapshot(query(collection(db, 'user_feedbacks'), limit(30)), (snap) => {
      fbItems = snap.docs
        .filter((d) => {
          const st = (d.data() as { status?: string }).status;
          return !st || st === 'new';
        })
        .map((d) => {
          const data = d.data() as { userEmail?: string; message?: string; createdAt?: string };
          return {
            id: `fb_${d.id}`,
            kind: 'feedback',
            title: language === 'ku' ? 'فیدباک و پێشنیاری نوێ' : 'New User Feedback',
            subtitle: `${data.userEmail || 'User'}: ${(data.message || '').slice(0, 40)}`,
            createdAt: data.createdAt || '',
            targetTab: 'feedbacks',
          };
        });
      mergeAndSet();
    });

    const u5 = onSnapshot(query(collection(db, 'app_telemetry_installs'), orderBy('created_at', 'desc'), limit(20)), (snap) => {
      instItems = snap.docs.map((d) => {
        const data = d.data() as { platform?: string; device_model?: string; os_version?: string; created_at?: string };
        return {
          id: `inst_${d.id}`,
          kind: 'install',
          title: language === 'ku' ? `دابەزاندنی نوێی ئەپ (${(data.platform || 'App').toUpperCase()})` : `New App Install (${data.platform || 'App'})`,
          subtitle: `${data.device_model || 'Device'} ${data.os_version ? `• ${data.os_version}` : ''}`.trim(),
          createdAt: data.created_at || '',
          targetTab: 'installs',
        };
      });
      mergeAndSet();
    });

    const u6 = onSnapshot(query(collection(db, 'app_telemetry_users'), orderBy('created_at', 'desc'), limit(20)), (snap) => {
      userItems = snap.docs.map((d) => {
        const data = d.data() as { email?: string; business_name?: string; display_name?: string; created_at?: string };
        const label = data.business_name || data.display_name || data.email || 'User';
        return {
          id: `usr_${d.id}`,
          kind: 'user',
          title: language === 'ku' ? `بەکارهێنەری نوێ: ${label}` : `New User: ${label}`,
          subtitle: data.email || d.id,
          createdAt: data.created_at || '',
          targetTab: 'users',
        };
      });
      mergeAndSet();
    });

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [language]);

  // Close drawer on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ─── Real Telemetry Data ───────────────────────────────────────────────────
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [installs, setInstalls] = useState<InstallRecord[]>([]);

  // Current translation strings
  const t = DICTIONARY[language];
  const isKu = language === 'ku';

  // Check saved theme & auth & language
  useEffect(() => {
    const savedTheme = localStorage.getItem('@froshiar_admin_theme');
    if (savedTheme === 'dark') {
      setIsDarkMode(true);
    }
    const savedLang = localStorage.getItem('@froshiar_admin_lang');
    if (savedLang === 'en' || savedLang === 'ku') {
      setLanguage(savedLang);
    }
    const savedAuth = localStorage.getItem('@froshiar_admin_auth');
    if (savedAuth === 'zankoo') {
      setIsAuthenticated(true);
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    localStorage.setItem('@froshiar_admin_theme', next ? 'dark' : 'light');
  };

  const handleLanguageToggle = () => {
    const nextLang = isKu ? 'en' : 'ku';
    setLanguage(nextLang);
    localStorage.setItem('@froshiar_admin_lang', nextLang);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (usernameInput.trim() === 'zankoo' && passwordInput.trim() === 'zankoo') {
      setIsAuthenticated(true);
      localStorage.setItem('@froshiar_admin_auth', 'zankoo');
      setAuthError(false);
    } else {
      setAuthError(true);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('@froshiar_admin_auth');
  };

  // Fetch real telemetry directly from Firebase Firestore with API fallback
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch live telemetry from Google Firebase Firestore
      const db = getClientFirestore();
      const [installsSnap, usersSnap, eventsSnap, licSnap] = db
        ? await Promise.all([
            getDocs(collection(db, 'app_telemetry_installs')).catch(() => null),
            getDocs(collection(db, 'app_telemetry_users')).catch(() => null),
            getDocs(query(collection(db, 'app_telemetry_events'), orderBy('created_at', 'desc'), limit(15))).catch(() => null),
            getDocs(collection(db, 'licenses')).catch(() => null),
          ])
        : [null, null, null, null];

      let hasFirebaseData = false;

      if (installsSnap && !installsSnap.empty) {
        hasFirebaseData = true;
        const instList: any[] = [];
        let totalOpens = 0;
        let todayCount = 0;
        let iosCount = 0;
        let androidCount = 0;
        const todayIso = new Date().toISOString().slice(0, 10);

        installsSnap.forEach((doc) => {
          const d = doc.data() as any;
          instList.push({ id: doc.id, ...d });
          totalOpens += Number(d.open_count) || 1;
          if (d.first_installed_at?.startsWith(todayIso)) todayCount++;
          if (d.platform?.toLowerCase() === 'ios') iosCount++;
          if (d.platform?.toLowerCase() === 'android') androidCount++;
        });

        const defaultStats: Stats = {
          totalInstalls: 0,
          installsToday: 0,
          iosInstalls: 0,
          androidInstalls: 0,
          totalOpens: 0,
          totalUsers: 0,
          activeUsersToday: 0,
          activeUsers7Days: 0,
          recentEvents: [],
        };

        setInstalls(instList);
        setStats((prev) => ({
          ...(prev || defaultStats),
          totalInstalls: installsSnap.size,
          installsToday: todayCount,
          iosInstalls: iosCount,
          androidInstalls: androidCount,
          totalOpens,
        }));
      }

      if (usersSnap && !usersSnap.empty) {
        hasFirebaseData = true;
        const usersByEmail = new Map<string, UserRecord>();
        let activeToday = 0;
        let active7Days = 0;
        const now = Date.now();
        const oneDay = 24 * 60 * 60 * 1000;
        const sevenDays = 7 * oneDay;

        usersSnap.forEach((doc) => {
          const d = doc.data() as any;
          const email = (d.email || '').trim().toLowerCase();
          const key = email || d.user_id || doc.id;

          const rawLastLogin = d.last_login_at || d.updated_at || null;
          const loginTime = rawLastLogin ? new Date(rawLastLogin).getTime() : 0;
          const isValidLogin = !isNaN(loginTime) && loginTime > 0;

          if (!usersByEmail.has(key)) {
            usersByEmail.set(key, {
              id: doc.id,
              ...d,
              email: d.email || null,
              display_name: d.display_name || null,
              photo_url: d.photo_url || d.photoURL || d.avatar_url || d.picture || null,
              phone: d.phone || null,
              business_name: d.business_name || null,
              provider: d.provider || null,
              last_login_at: isValidLogin ? new Date(loginTime).toISOString() : null,
              login_count: Number(d.login_count) || 1,
            });
          } else {
            const existing = usersByEmail.get(key)!;
            const existingLoginTime = existing.last_login_at ? new Date(existing.last_login_at).getTime() : 0;

            let mergedLastLogin = existing.last_login_at;
            if (isValidLogin && (!existingLoginTime || loginTime > existingLoginTime)) {
              mergedLastLogin = new Date(loginTime).toISOString();
            }

            const displayName = d.display_name?.trim() || existing.display_name;
            const photoUrl = d.photo_url || d.photoURL || d.avatar_url || d.picture || existing.photo_url;
            const phone = d.phone?.trim() || existing.phone;
            const businessName = d.business_name?.trim() || existing.business_name;
            const provider =
              d.provider && d.provider !== 'password'
                ? d.provider
                : existing.provider || d.provider;

            usersByEmail.set(key, {
              ...existing,
              ...d,
              id: existing.id.length > doc.id.length ? existing.id : doc.id,
              display_name: displayName,
              photo_url: photoUrl,
              phone: phone,
              business_name: businessName,
              provider: provider,
              last_login_at: mergedLastLogin,
              login_count: Math.max(Number(existing.login_count) || 1, Number(d.login_count) || 1),
            });
          }
        });

        const uList = Array.from(usersByEmail.values());

        // Sort by last login (most recent first)
        uList.sort((a, b) => {
          const timeA = a.last_login_at ? new Date(a.last_login_at).getTime() : 0;
          const timeB = b.last_login_at ? new Date(b.last_login_at).getTime() : 0;
          return timeB - timeA;
        });

        uList.forEach((u) => {
          const lastLogin = u.last_login_at ? new Date(u.last_login_at).getTime() : 0;
          if (now - lastLogin < oneDay) activeToday++;
          if (now - lastLogin < sevenDays) active7Days++;
        });

        const defaultStats: Stats = {
          totalInstalls: 0,
          installsToday: 0,
          iosInstalls: 0,
          androidInstalls: 0,
          totalOpens: 0,
          totalUsers: 0,
          activeUsersToday: 0,
          activeUsers7Days: 0,
          recentEvents: [],
        };

        setUsers(uList);
        setStats((prev) => ({
          ...(prev || defaultStats),
          totalUsers: uList.length,
          activeUsersToday: activeToday,
          activeUsers7Days: active7Days,
        }));
      }

      if (eventsSnap && !eventsSnap.empty) {
        hasFirebaseData = true;
        const evList: any[] = [];
        eventsSnap.forEach((doc) => {
          evList.push({ id: doc.id, ...doc.data() } as any);
        });
        const defaultStats: Stats = {
          totalInstalls: 0,
          installsToday: 0,
          iosInstalls: 0,
          androidInstalls: 0,
          totalOpens: 0,
          totalUsers: 0,
          activeUsersToday: 0,
          activeUsers7Days: 0,
          recentEvents: [],
        };
        setStats((prev) => ({ ...(prev || defaultStats), recentEvents: evList }));
      }

      if (licSnap) {
        setLicensesCount(licSnap.size);
      }

      // 2. If running locally and Firestore had no data yet, check local API
      if (!hasFirebaseData) {
        const [statsRes, usersRes, installsRes, licRes] = await Promise.all([
          fetch('/api/telemetry/stats', { cache: 'no-store' }).catch(() => null),
          fetch('/api/telemetry/users', { cache: 'no-store' }).catch(() => null),
          fetch('/api/telemetry/installs', { cache: 'no-store' }).catch(() => null),
          fetch('/api/licenses', { cache: 'no-store' }).catch(() => null),
        ]);

        if (statsRes && statsRes.ok) {
          const statsData = await statsRes.json();
          setStats(statsData);
        }
        if (usersRes && usersRes.ok) {
          const usersData = await usersRes.json();
          setUsers(usersData.users || []);
        }
        if (installsRes && installsRes.ok) {
          const installsData = await installsRes.json();
          setInstalls(installsData.installs || []);
        }
        if (licRes && licRes.ok) {
          const licData = await licRes.json();
          setLicensesCount(licData.licenses?.length || 0);
        }
      }

      setLastUpdatedTime(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }));
    } catch (err) {
      console.error('Failed to load telemetry:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchData();

    if (!autoRefresh) return;
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [isAuthenticated, autoRefresh, fetchData]);

  // Date filtering helper
  const isDateMatch = (isoDateStr?: string | null, filter: string = 'all'): boolean => {
    if (filter === 'all' || !isoDateStr) return true;
    const targetDate = new Date(isoDateStr);
    if (isNaN(targetDate.getTime())) return true;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (filter === 'today') {
      return targetDate >= startOfToday;
    }
    if (filter === 'yesterday') {
      const startOfYesterday = new Date(startOfToday);
      startOfYesterday.setDate(startOfYesterday.getDate() - 1);
      return targetDate >= startOfYesterday && targetDate < startOfToday;
    }
    if (filter === '7days') {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return targetDate >= sevenDaysAgo;
    }
    if (filter === '30days') {
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return targetDate >= thirtyDaysAgo;
    }
    if (filter === 'month') {
      return (
        targetDate.getMonth() === now.getMonth() &&
        targetDate.getFullYear() === now.getFullYear()
      );
    }
    if (filter === 'year') {
      return targetDate.getFullYear() === now.getFullYear();
    }
    return true;
  };

  // Filtered users
  const filteredUsers = (() => {
    const q = searchQuery.toLowerCase();
    const seen = new Set<string>();
    return users
      .filter((u) => {
        const key = (u.email || u.id).toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        const matchesSearch =
          !q ||
          u.email?.toLowerCase().includes(q) ||
          u.display_name?.toLowerCase().includes(q) ||
          u.business_name?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q) ||
          u.device_id?.toLowerCase().includes(q);

        const matchesPlatform =
          platformFilter === 'all' || u.platform?.toLowerCase() === platformFilter;

        const matchesDate =
          dateFilter === 'all' ||
          isDateMatch(u.created_at, dateFilter) ||
          isDateMatch(u.last_login_at, dateFilter);

        return matchesSearch && matchesPlatform && matchesDate;
      })
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  })();

  // Filtered installs
  const filteredInstalls = installs.filter((i) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      i.device_id?.toLowerCase().includes(q) ||
      i.brand?.toLowerCase().includes(q) ||
      i.model_name?.toLowerCase().includes(q);

    const matchesPlatform =
      platformFilter === 'all' || i.platform?.toLowerCase() === platformFilter;

    const matchesDate =
      dateFilter === 'all' ||
      isDateMatch(i.last_seen_at, dateFilter) ||
      isDateMatch(i.first_installed_at, dateFilter);

    return matchesSearch && matchesPlatform && matchesDate;
  });

  // Deduplicated app downloads (unique devices/users, newest -> oldest)
  const uniqueDownloads = (() => {
    const userByDevice = new Map<string, UserRecord>();
    for (const u of users) {
      if (u.device_id && !userByDevice.has(u.device_id)) {
        userByDevice.set(u.device_id, u);
      }
    }
    const seenKeys = new Set<string>();
    const combined: Array<{
      key: string;
      email: string;
      name: string;
      platform: string;
      device: string;
      deviceId: string;
      installedAt: string;
    }> = [];

    for (const inst of installs) {
      const matchedUser = inst.device_id ? userByDevice.get(inst.device_id) : undefined;
      const dedupKey = (matchedUser?.email || inst.device_id || inst.id).toLowerCase();
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
      combined.push({
        key: inst.id,
        email: matchedUser?.email || '',
        name: matchedUser?.business_name || matchedUser?.display_name || '',
        platform: inst.platform || matchedUser?.platform || 'app',
        device: [inst.brand, inst.model_name].filter(Boolean).join(' ') || 'Device',
        deviceId: inst.device_id || inst.id,
        installedAt: inst.first_installed_at || inst.last_seen_at || '',
      });
    }

    for (const u of users) {
      const dedupKey = (u.email || u.device_id || u.id).toLowerCase();
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
      combined.push({
        key: u.id,
        email: u.email || '',
        name: u.business_name || u.display_name || '',
        platform: u.platform || 'app',
        device: u.device_id || 'Account',
        deviceId: u.device_id || u.id,
        installedAt: u.created_at || u.last_login_at || '',
      });
    }

    const q = searchQuery.toLowerCase();
    return combined
      .filter((item) => {
        const matchesSearch =
          !q ||
          item.email.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.device.toLowerCase().includes(q) ||
          item.deviceId.toLowerCase().includes(q);
        const matchesPlatform =
          platformFilter === 'all' || item.platform.toLowerCase() === platformFilter;
        const matchesDate = dateFilter === 'all' || isDateMatch(item.installedAt, dateFilter);
        return matchesSearch && matchesPlatform && matchesDate;
      })
      .sort((a, b) => new Date(b.installedAt || 0).getTime() - new Date(a.installedAt || 0).getTime());
  })();

  // Filtered events
  const filteredEvents = (stats?.recentEvents ?? []).filter((evt) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      evt.user_email?.toLowerCase().includes(q) ||
      evt.platform?.toLowerCase().includes(q) ||
      evt.event_type?.toLowerCase().includes(q);

    const matchesPlatform =
      platformFilter === 'all' || evt.platform?.toLowerCase() === platformFilter;

    const matchesDate =
      dateFilter === 'all' || isDateMatch(evt.created_at, dateFilter);

    return matchesSearch && matchesPlatform && matchesDate;
  });

  const exportUsersCSV = () => {
    if (filteredUsers.length === 0) return;
    const headers = [
      'Email',
      'Display Name',
      'Business',
      'Phone',
      'Platform',
      'Version',
      'Device ID',
      'Created At',
      'Last Login',
      'Logins',
    ];
    const rows = filteredUsers.map((u) => [
      `"${u.email || ''}"`,
      `"${u.display_name || ''}"`,
      `"${u.business_name || ''}"`,
      `"${u.phone || ''}"`,
      `"${u.platform || ''}"`,
      `"${u.app_version || ''}"`,
      `"${u.device_id || ''}"`,
      `"${u.created_at || ''}"`,
      `"${u.last_login_at || ''}"`,
      u.login_count || 1,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `froshiar_users_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ─── LOGIN SCREEN ──────────────────────────────────────────────────────────
  if (!isAuthenticated) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 ${
          isDarkMode ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-slate-800'
        } ${isKu ? 'font-kurdish' : 'font-sans'}`}
        dir={isKu ? 'rtl' : 'ltr'}
      >
        <div
          className={`w-full max-w-md rounded-2xl sm:rounded-3xl p-5 sm:p-10 transition-all duration-300 border shadow-2xl ${
            isDarkMode
              ? 'bg-[#141C2E] border-slate-800 shadow-black/40'
              : 'bg-white border-slate-200 shadow-slate-200/60'
          }`}
        >
          {/* Logo & Header */}
          <div className="text-center mb-6 sm:mb-8">
            <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-4 rounded-3xl p-1 bg-gradient-to-tr from-[#D4AF37] via-[#F59E0B] to-[#D4AF37] shadow-xl shadow-[#D4AF37]/25 transition-transform duration-300 hover:scale-105">
              <img
                src="/logo-icon.png"
                alt="Froshiar App Store Icon"
                className="w-full h-full object-cover rounded-[20px]"
              />
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight mb-1.5 text-inherit">
              {t.loginTitle}
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-slate-400">
              {t.loginSubtitle}
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-400">
                {t.usernameLabel}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  className={`w-full px-4 py-3 rounded-2xl text-sm transition-all outline-none border ${
                    isDarkMode
                      ? 'bg-[#0E1524] border-slate-700/80 text-white placeholder-slate-500 focus:border-[#D4AF37]'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-900 placeholder-slate-400 focus:border-[#D4AF37]'
                  }`}
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5 text-slate-400">
                {t.passwordLabel}
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className={`w-full px-4 py-3 rounded-2xl text-sm transition-all outline-none border ${
                    isDarkMode
                      ? 'bg-[#0E1524] border-slate-700/80 text-white placeholder-slate-500 focus:border-[#D4AF37]'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-900 placeholder-slate-400 focus:border-[#D4AF37]'
                  }`}
                />
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs text-center font-medium">
                {t.loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 mt-2 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:from-[#C29E2F] hover:to-[#A67807] text-slate-950 font-bold text-sm shadow-lg shadow-[#D4AF37]/20 transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4 text-slate-950" />
              <span>{t.loginButton}</span>
            </button>
          </form>

          {/* Theme & Language Bar at bottom */}
          <div className="mt-8 pt-6 border-t border-slate-200/30 flex items-center justify-between text-xs text-slate-400">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-1.5 hover:text-[#D4AF37] transition cursor-pointer"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span>{isDarkMode ? t.lightMode : t.darkMode}</span>
            </button>

            <button
              type="button"
              onClick={handleLanguageToggle}
              className="flex items-center gap-1.5 hover:text-[#D4AF37] transition cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>{isKu ? 'English' : 'کوردی'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── MAIN DASHBOARD ────────────────────────────────────────────────────────
  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isDarkMode ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-slate-800'
      } ${isKu ? 'font-kurdish' : 'font-sans'}`}
      dir={isKu ? 'rtl' : 'ltr'}
    >
      {/* ── Top Header Navigation Bar ── */}
      <header
        className={`sticky top-0 z-50 border-b transition-colors duration-300 ${
          isDarkMode
            ? 'bg-[#10182B]/95 border-slate-800/80 backdrop-blur'
            : 'bg-white/95 border-slate-200/80 backdrop-blur'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-15 sm:h-18 flex items-center justify-between gap-2 sm:gap-3">
          {/* Start Section: Menu & Dashboard Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setIsDrawerOpen(true)}
              className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer shrink-0 ${
                isDarkMode ? 'hover:bg-slate-800 text-slate-300 active:bg-slate-700' : 'hover:bg-slate-100 text-slate-700 active:bg-slate-200'
              }`}
              title={t.menuTitle}
              aria-label={t.menuTitle}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="w-px h-5 bg-slate-300/40 dark:bg-slate-700/60 shrink-0" />
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 border border-[#D4AF37]/40 shadow-xs">
                <img src="/logo-icon.png" alt="Froshiar" className="w-full h-full object-cover" />
              </div>
              <span className="text-sm sm:text-xl font-extrabold tracking-tight truncate">
                {t.adminTitle}
              </span>
              <span className="text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 shrink-0">
                {t.liveBadge}
              </span>
            </div>
          </div>

          {/* End Section: Notification Bell, Language Switcher, Dark Mode, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Live Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setIsNotifOpen((v) => !v)}
                className={`relative p-1.5 sm:p-2 rounded-full border transition cursor-pointer ${
                  isDarkMode
                    ? 'bg-[#141C2E] border-slate-800 text-slate-200 hover:border-[#D4AF37]/50'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
                title={isKu ? 'ئاگادارکردنەوەکان' : 'Notifications'}
              >
                <Bell className="w-4 h-4 text-[#D4AF37]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center shadow">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <>
                  <div className="fixed inset-0 z-40 bg-black/40 sm:bg-transparent" onClick={() => setIsNotifOpen(false)} />
                  <div
                    className={`fixed inset-x-3 top-16 sm:inset-x-auto sm:absolute sm:top-11 ${isKu ? 'sm:left-0' : 'sm:right-0'} z-50 sm:w-96 max-h-[75vh] overflow-y-auto rounded-2xl border shadow-2xl p-3 sm:p-3.5 space-y-2 ${
                      isDarkMode ? 'bg-[#10182B] border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-slate-700/30">
                      <span className="text-xs font-black text-[#D4AF37]">
                        {isKu ? `ئاگادارکردنەوەکان (${unreadCount} نوێ)` : `Notifications (${unreadCount} new)`}
                      </span>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllNotifsRead}
                            className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 text-[10px] font-bold cursor-pointer"
                          >
                            {isKu ? 'هەمووی خوێنرایەوە' : 'Mark all read'}
                          </button>
                        )}
                        <button
                          onClick={() => setIsNotifOpen(false)}
                          className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {pendingNotifs.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        {isKu ? 'هیچ گۆڕانکاری یان داواکارییەکی نوێ نییە.' : 'No notifications.'}
                      </div>
                    ) : (
                      pendingNotifs.map((n) => {
                        const isRead = readNotifIds.includes(n.id);
                        return (
                          <div
                            key={n.id}
                            onClick={() => {
                              markNotifRead(n.id);
                              setActiveTab(n.targetTab);
                              setIsNotifOpen(false);
                            }}
                            className={`w-full text-start p-2.5 rounded-xl border transition cursor-pointer flex items-start gap-2.5 ${
                              isRead ? 'opacity-55' : ''
                            } ${
                              isDarkMode
                                ? 'bg-[#141C2E]/80 border-slate-800 hover:border-[#D4AF37]/40'
                                : 'bg-slate-50 border-slate-200 hover:border-[#D4AF37]/50'
                            }`}
                          >
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                isRead
                                  ? 'bg-slate-500'
                                  : n.kind === 'campaign'
                                  ? 'bg-amber-400'
                                  : n.kind === 'topup'
                                  ? 'bg-emerald-400'
                                  : n.kind === 'feedback'
                                  ? 'bg-sky-400'
                                  : n.kind === 'install'
                                  ? 'bg-pink-400'
                                  : n.kind === 'user'
                                  ? 'bg-teal-400'
                                  : 'bg-purple-400'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold leading-snug break-words">{n.title}</div>
                              <div className="text-[11px] text-slate-400 leading-snug break-words mt-0.5">{n.subtitle}</div>
                            </div>
                            {!isRead && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markNotifRead(n.id);
                                }}
                                title={isKu ? 'خوێندرایەوە' : 'Mark as read'}
                                className="px-2 py-1 rounded-lg bg-slate-700/40 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 text-[10px] font-bold shrink-0 cursor-pointer"
                              >
                                ✓
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Language Switcher */}
            <button
              onClick={handleLanguageToggle}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                isDarkMode
                  ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-slate-700'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
              title={isKu ? 'Switch to English' : 'گۆڕین بۆ کوردی'}
            >
              <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{isKu ? 'English' : 'کوردی'}</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className={`p-1.5 sm:p-2 rounded-full border transition cursor-pointer ${
                isDarkMode
                  ? 'bg-[#141C2E] border-slate-800 text-amber-400 hover:bg-slate-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Profile Capsule */}
            <div
              className={`flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full border transition ${
                isDarkMode
                  ? 'bg-[#141C2E] border-slate-800'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#F59E0B] flex items-center justify-center text-slate-950 font-bold text-xs shadow-sm shrink-0">
                Z
              </div>
              <div className="hidden sm:block text-start">
                <div className="text-xs font-bold leading-tight">zankoo</div>
                <div className="text-[10px] text-slate-400 leading-none">admin</div>
              </div>
              <button
                onClick={handleLogout}
                className="text-[11px] sm:text-xs text-red-400 hover:text-red-300 font-bold ml-0.5 sm:ml-1 transition cursor-pointer"
                title={t.logout}
              >
                {t.logout}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Slide-over Navigation Drawer ── */}
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          isDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        } bg-slate-950/70 backdrop-blur-sm`}
        onClick={() => setIsDrawerOpen(false)}
      />

      {/* Drawer Panel */}
      <div
        className={`fixed top-0 bottom-0 z-50 w-full max-w-sm sm:max-w-md transition-transform duration-300 ease-out shadow-2xl flex flex-col ${
          isKu ? 'right-0' : 'left-0'
        } ${
          isDrawerOpen
            ? 'translate-x-0'
            : isKu
            ? 'translate-x-full'
            : '-translate-x-full'
        } ${
          isDarkMode
            ? 'bg-[#10182B] border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-800'
        } ${isKu ? 'border-l' : 'border-r'}`}
      >
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl overflow-hidden shadow-md shrink-0 border border-[#D4AF37]/30">
              <img
                src="/logo-icon.png"
                alt="Froshiar"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-inherit truncate">
                {t.menuTitle}
              </h3>
              <p className="text-xs text-slate-400 truncate">
                {t.menuSubtitle}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsDrawerOpen(false)}
            className={`p-2 rounded-xl transition cursor-pointer shrink-0 ${
              isDarkMode ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
            }`}
            title={t.menuClose}
            aria-label={t.menuClose}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Status Bar inside Drawer */}
        <div className={`px-4 sm:px-5 py-3 border-b flex items-center justify-between ${
          isDarkMode ? 'bg-[#0E1524]/60 border-slate-800/60' : 'bg-slate-50 border-slate-100'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#F59E0B] flex items-center justify-center text-slate-950 font-bold text-xs">
              Z
            </div>
            <div>
              <div className="text-xs font-bold leading-tight">zankoo</div>
              <div className="text-[10px] text-slate-400">Super Admin</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 text-[10px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{t.systemOnline}</span>
          </div>
        </div>

        {/* Drawer Body: Scrollable & compact navigation buttons */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-2">
          {/* Button 1: Dashboard (داشبۆرد) */}
          <button
            onClick={() => {
              setActiveTab('users');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab !== 'management' && activeTab !== 'heroBanner' && activeTab !== 'websiteAnalytics' && activeTab !== 'usageLimits' && activeTab !== 'sponsor' && activeTab !== 'feedbacks'
                ? isDarkMode
                  ? 'bg-[#1C2438] border-blue-500/50 text-white shadow-md'
                  : 'bg-blue-50 border-blue-400 text-blue-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-slate-700'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  activeTab !== 'management' && activeTab !== 'heroBanner' && activeTab !== 'websiteAnalytics' && activeTab !== 'usageLimits' && activeTab !== 'sponsor' && activeTab !== 'feedbacks'
                    ? 'bg-blue-500 text-white shadow-sm'
                    : isDarkMode
                    ? 'bg-slate-800 text-slate-400'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate">
                  {isKu ? 'داشبۆرد' : 'Dashboard'}
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'ئامار و بەکارهێنەران و داگرتنەکان' : 'Main stats & active users'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Button: Website Analytics (وێبسایتی فرۆشیار) */}
          <button
            onClick={() => {
              setActiveTab('websiteAnalytics');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab === 'websiteAnalytics'
                ? isDarkMode
                  ? 'bg-[#13222B] border-cyan-400 text-white shadow-md shadow-cyan-500/10'
                  : 'bg-cyan-50 border-cyan-400 text-cyan-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-cyan-500/40'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-500/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-cyan-600 via-teal-500 to-emerald-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-cyan-500/20 shrink-0">
                <Globe className="w-5 h-5 text-slate-950" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate flex items-center gap-2">
                  <span>{isKu ? 'وێبسایتی فرۆشیار' : 'Website Analytics'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-extrabold border border-emerald-500/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'ئامارەکان، لایڤ، داگرتنی ئەپ و بێکسدر' : 'Live visits, app downloads, Bexdre'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Button 2: Management (مەنجمێنت و حسابات) */}
          <button
            onClick={() => {
              setActiveTab('management');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab === 'management'
                ? isDarkMode
                  ? 'bg-[#1C2038] border-purple-500 text-white shadow-md shadow-purple-500/10'
                  : 'bg-purple-50 border-purple-400 text-purple-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-purple-500/40'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-purple-500/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-purple-500/20 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate flex items-center gap-2">
                  <span>{isKu ? 'مەنجمێنت' : 'Management'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 font-extrabold border border-purple-500/30">
                    RBAC
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'بەڕێوەبردنی کارمەندان و دەسەڵاتەکان' : 'Employee & Permission RBAC'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Button 4: Hero Banner & Typewriter (بانەری سەرەکی) */}
          <button
            onClick={() => {
              setActiveTab('heroBanner');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab === 'heroBanner'
                ? isDarkMode
                  ? 'bg-[#221F18] border-amber-500 text-white shadow-md shadow-amber-500/10'
                  : 'bg-amber-50 border-amber-400 text-amber-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-amber-500/40'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-500/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-amber-500 to-amber-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/20 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate flex items-center gap-2">
                  <span>{isKu ? 'بانەری سەرەکی ئەپ' : 'Hero Banner'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-extrabold border border-amber-500/30">
                    Live
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'وێنەی سابتی مۆبایل و ئایپاد و تێکستی تایپینگ' : 'Responsive images & typewriter'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Button 5: Global Usage Limits (کۆنترۆڵی گشتی سنوورەکان) */}
          <button
            onClick={() => {
              setActiveTab('usageLimits');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab === 'usageLimits'
                ? isDarkMode
                  ? 'bg-[#122620] border-emerald-500 text-white shadow-md shadow-emerald-500/10'
                  : 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-emerald-500/40'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-emerald-500/20 shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate flex items-center gap-2">
                  <span>{isKu ? 'کۆنترۆڵی گشتی سنوورەکان' : 'Global Usage Limits'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-extrabold border border-emerald-500/30">
                    ALL
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'دەستکاری لیمیتی هەمووان (بێ نۆتیفیکەیشن)' : 'Manage limits for all silently'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Button 6: Sponsor & Ads Management (سپۆنسەر و ڕیکلام) */}
          <button
            onClick={() => {
              setActiveTab('sponsor');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab === 'sponsor'
                ? isDarkMode
                  ? 'bg-[#221F18] border-amber-500 text-white shadow-md shadow-amber-500/10'
                  : 'bg-amber-50 border-amber-400 text-amber-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-amber-500/40'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-500/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/20 shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate flex items-center gap-2">
                  <span>{isKu ? 'سپۆنسەر و ڕیکلام' : 'Sponsor & Ads'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-extrabold border border-amber-500/30">
                    ADS
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'باڵانس، سکرینشۆت، کەمپەین و فێرکاری' : 'Top-ups, campaigns & tutorials'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Button 7: User Feedbacks & Suggestions */}
          <button
            onClick={() => {
              setActiveTab('feedbacks');
              setIsDrawerOpen(false);
            }}
            className={`w-full p-2.5 sm:p-3 rounded-xl border text-start transition-all flex items-center justify-between gap-2.5 cursor-pointer shrink-0 ${
              activeTab === 'feedbacks'
                ? isDarkMode
                  ? 'bg-[#172033] border-blue-500 text-white shadow-md shadow-blue-500/10'
                  : 'bg-blue-50 border-blue-400 text-blue-950 shadow-sm'
                : isDarkMode
                ? 'bg-[#141C2E] border-slate-800 text-slate-300 hover:border-blue-500/40'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-500/50'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-blue-600 to-sky-400 flex items-center justify-center text-white font-bold shadow-md shadow-blue-500/20 shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-inherit truncate">
                  {isKu ? 'فیدباک و پێشنیارەکان' : 'User Feedbacks'}
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {isKu ? 'پێشنیار و ڕاوبۆچوونی بەکارهێنەران' : 'App feedback & suggestions'}
                </div>
              </div>
            </div>
            {isKu ? (
              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>
        </div>

        {/* Drawer Footer: Button 3: Logout (چوونە دەرەوە لە خوار خوارەوە) */}
        <div className="p-4 sm:p-5 border-t border-slate-200/60 dark:border-slate-800/60 space-y-2.5">
          <button
            onClick={() => {
              setIsDrawerOpen(false);
              handleLogout();
            }}
            className="w-full py-3.5 px-4 rounded-2xl bg-red-500/10 hover:bg-red-500/20 active:bg-red-500/30 text-red-400 text-sm font-bold transition flex items-center justify-center gap-2.5 cursor-pointer border border-red-500/20"
          >
            <LogOut className="w-4 h-4" />
            <span>{isKu ? 'چوونە دەرەوە' : 'Logout'}</span>
          </button>
          <div className="text-[10px] text-center text-slate-500 font-mono">
            Froshiar Management · Google Firebase Live
          </div>
        </div>
      </div>

      {/* ── Main Content Area ── */}
      <main className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {activeTab === 'websiteAnalytics' ? (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── FROSHIAR WEBSITE REALTIME TELEMETRY & ANALYTICS PORTAL ──       */
          /* ═══════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
            <WebsiteAnalyticsManagement
              isDarkMode={isDarkMode}
              language={language}
            />
          </div>
        ) : activeTab === 'management' ? (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── EMPLOYEE, RBAC & ACCOUNTING (حسابات) PORTAL ──                 */
          /* ═══════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
            <EmployeeManagement
              isDarkMode={isDarkMode}
              language={language}
            />
          </div>
        ) : activeTab === 'heroBanner' ? (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── HERO BANNER & ANIMATED TYPEWRITER PORTAL ──                      */
          /* ═══════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
            <HeroBannerManagement
              isDarkMode={isDarkMode}
              language={language}
            />
          </div>
        ) : activeTab === 'usageLimits' ? (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── GLOBAL USAGE LIMITS CONTROL (ALL USERS - SILENT) ──              */
          /* ═══════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
            <GlobalUsageLimitsManagement
              isDarkMode={isDarkMode}
              language={language}
            />
          </div>
        ) : activeTab === 'sponsor' ? (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── SPONSOR & ADS MANAGEMENT PORTAL ──                               */
          /* ═══════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
            <SponsorManagement
              isDarkMode={isDarkMode}
              language={language}
            />
          </div>
        ) : activeTab === 'feedbacks' ? (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── USER FEEDBACKS & SUGGESTIONS PORTAL ──                           */
          /* ═══════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
            <FeedbackManagement
              isDarkMode={isDarkMode}
              language={language}
            />
          </div>
        ) : (
          /* ═══════════════════════════════════════════════════════════════════ */
          /* ── MAIN TELEMETRY DASHBOARD (When not in licenses) ──              */
          /* ═══════════════════════════════════════════════════════════════════ */
          <>
            {/* Top Controls: Page Title + Refresh Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-xl font-bold tracking-tight truncate">
                    {t.adminSubtitle}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-400 line-clamp-1">
                    {t.adminDescription}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 self-start sm:self-auto shrink-0 flex-wrap">
            {/* Manual Refresh Pill Button */}
            <button
              onClick={fetchData}
              disabled={loading}
              className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl border text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer ${
                isDarkMode
                  ? 'bg-[#141C2E] border-slate-800 text-slate-200 hover:border-slate-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D4AF37]' : ''}`} />
              <span>{t.refresh}</span>
            </button>

            {/* Auto Refresh toggle */}
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`px-3 py-1.5 sm:px-3 sm:py-2 rounded-2xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                autoRefresh
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-500/10 border-slate-500/30 text-slate-400'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
              <span>{autoRefresh ? t.autoRefresh : t.paused}</span>
            </button>
          </div>
        </div>

        {/* ── Separate Filter Bar: Date Filter + List Type Filter Side-by-Side ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          {/* Date Filter Card */}
          <div
            dir={isKu ? 'rtl' : 'ltr'}
            className={`xl:col-span-7 p-2.5 sm:p-3 rounded-2xl border shadow-sm transition-colors overflow-hidden ${
              isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-start gap-2 overflow-x-auto no-scrollbar scroll-smooth py-0.5 touch-pan-x">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 shrink-0">
                <Calendar className="w-4 h-4 text-[#D4AF37]" />
                <span className="whitespace-nowrap font-medium">{t.dateFilterLabel}</span>
              </div>
              <div className="w-px h-4 bg-slate-200 dark:bg-slate-800 shrink-0 hidden sm:block" />
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {[
                  { id: 'all', label: t.allTime },
                  { id: 'today', label: t.today },
                  { id: 'yesterday', label: t.yesterday },
                  { id: '7days', label: t.last7Days },
                  { id: '30days', label: t.last30Days },
                  { id: 'month', label: t.thisMonth },
                  { id: 'year', label: t.thisYear },
                  { id: 'custom', label: t.custom, hasChevron: true },
                ].map((pill) => {
                  const isActive = dateFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      onClick={() => setDateFilter(pill.id as any)}
                      className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer flex items-center gap-1 shrink-0 ${
                        isActive
                          ? 'bg-[#3B82F6] text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-500/20'
                          : isDarkMode
                          ? 'bg-[#0E1524] text-slate-300 hover:bg-slate-800 hover:text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                    >
                      <span>{pill.label}</span>
                      {pill.hasChevron && <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 opacity-70" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Separate View/Tab Filter Equal-Sized Grid Card */}
          <div
            dir={isKu ? 'rtl' : 'ltr'}
            className={`xl:col-span-5 p-2 sm:p-2.5 rounded-2xl border shadow-sm transition-colors ${
              isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                {
                  id: 'users',
                  label: isKu ? 'تۆمارکراوەکان' : 'Registered',
                  icon: Users,
                  count: filteredUsers.length,
                },
                {
                  id: 'uniqueDownloads',
                  label: isKu ? 'دابەزێنەران' : 'Downloads',
                  icon: Smartphone,
                  count: uniqueDownloads.length,
                },
                {
                  id: 'installs',
                  label: isKu ? 'ئامێرەکان' : 'Devices',
                  icon: Smartphone,
                  count: installs.length,
                },
                {
                  id: 'feed',
                  label: isKu ? 'چالاکییەکان' : 'Activity',
                  icon: Activity,
                  count: stats?.recentEvents?.length ?? 0,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`w-full px-2 py-2 rounded-xl border text-[11px] font-extrabold flex flex-col items-start justify-between gap-1.5 cursor-pointer transition-all ${
                      isActive
                        ? 'bg-gradient-to-br from-[#D4AF37] to-[#F59E0B] text-slate-950 border-amber-300 shadow-sm'
                        : isDarkMode
                        ? 'bg-[#0E1524] border-slate-800 text-slate-200 hover:border-[#D4AF37]/40'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                          isActive ? 'bg-slate-950 text-[#D4AF37]' : 'bg-[#D4AF37]/15 text-[#D4AF37]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </div>
                    <span className="truncate w-full text-start">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── 5 Big Square KPI Stat Cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div
            className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border min-h-[118px] flex flex-col justify-between transition shadow-sm ${
              isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-500 shrink-0">
                <Activity className="w-5 h-5" />
              </div>
              <span className="text-sm sm:text-lg font-black text-emerald-500">{t.operational}</span>
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-400 mt-3">{t.systemStatus}</div>
          </div>

          {(() => {
            const periodKey = dateFilter === 'all' ? 'today' : dateFilter;
            const seenInst = new Set<string>();
            for (const inst of installs) {
              const ts = inst.first_installed_at || inst.last_seen_at;
              if (ts && isDateMatch(ts, periodKey)) {
                seenInst.add((inst.device_id || inst.id).toLowerCase());
              }
            }
            const dlLabelMap: Record<string, string> = isKu
              ? {
                  today: 'دابەزێنەرانی ئەمڕۆ',
                  yesterday: 'دابەزێنەرانی دوێنێ',
                  '7days': 'دابەزێنەرانی ٧ ڕۆژ',
                  '30days': 'دابەزێنەرانی ٣٠ ڕۆژ',
                  month: 'دابەزێنەرانی ئەم مانگە',
                  year: 'دابەزێنەرانی ئەمساڵ',
                  custom: 'دابەزێنەرانی دیاریکراو',
                }
              : {
                  today: "Today's App Downloads",
                  yesterday: "Yesterday's Downloads",
                  '7days': 'Last 7 Days Downloads',
                  '30days': 'Last 30 Days Downloads',
                  month: 'This Month Downloads',
                  year: 'This Year Downloads',
                  custom: 'Custom Range Downloads',
                };
            return (
              <div
                className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border min-h-[118px] flex flex-col justify-between transition shadow-sm ${
                  isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-500 shrink-0">
                    <Database className="w-5 h-5" />
                  </div>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums">{seenInst.size}</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-400 mt-3">
                  {dlLabelMap[periodKey] || t.totalInstallsTitle}
                </div>
              </div>
            );
          })()}

          {(() => {
            const periodKey = dateFilter === 'all' ? 'today' : dateFilter;
            const seenActive = new Set<string>();
            for (const u of users) {
              const ts = u.last_login_at || u.created_at;
              if (ts && isDateMatch(ts, periodKey)) {
                seenActive.add((u.email || u.id).toLowerCase());
              }
            }
            const periodLabelMap: Record<string, string> = isKu
              ? {
                  today: 'چالاک و لۆگینی ئەمڕۆ',
                  yesterday: 'چالاک و لۆگینی دوێنێ',
                  '7days': 'چالاک و لۆگینی ٧ ڕۆژ',
                  '30days': 'چالاک و لۆگینی ٣٠ ڕۆژ',
                  month: 'چالاک و لۆگینی ئەم مانگە',
                  year: 'چالاک و لۆگینی ئەمساڵ',
                  custom: 'چالاک و لۆگینی دیاریکراو',
                }
              : {
                  today: "Today's Active & Logins",
                  yesterday: "Yesterday's Active & Logins",
                  '7days': 'Last 7 Days Active',
                  '30days': 'Last 30 Days Active',
                  month: 'This Month Active',
                  year: 'This Year Active',
                  custom: 'Custom Range Active',
                };
            return (
              <div
                className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border min-h-[118px] flex flex-col justify-between transition shadow-sm ${
                  isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-500 shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums">{seenActive.size}</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-400 mt-3">
                  {periodLabelMap[periodKey] || t.todayActiveTitle}
                </div>
              </div>
            );
          })()}

          <div
            className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border min-h-[118px] flex flex-col justify-between transition shadow-sm ${
              isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-500 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span className="text-2xl sm:text-3xl font-black tabular-nums">{stats?.totalUsers ?? 0}</span>
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-400 mt-3">{t.registeredUsersTitle}</div>
          </div>

          {/* Card 5: iOS & Android Counts (matching Registered Users) */}
          {(() => {
            const seenU = new Set<string>();
            let iosUsers = 0;
            let androidUsers = 0;
            for (const u of users) {
              const k = (u.email || u.id).toLowerCase();
              if (seenU.has(k)) continue;
              seenU.add(k);
              if ((u.platform || '').toLowerCase() === 'android') {
                androidUsers += 1;
              } else {
                iosUsers += 1;
              }
            }
            return (
              <div
                className={`col-span-2 sm:col-span-1 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border min-h-[118px] flex flex-col justify-between transition shadow-sm ${
                  isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div dir="ltr" className="grid grid-cols-2 gap-2 items-center">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/15 flex items-center justify-center text-sky-400 shrink-0">
                      <Apple className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-400 leading-none">iOS</div>
                      <div className="text-lg sm:text-xl font-black tabular-nums text-sky-400 mt-1">{iosUsers}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 min-w-0 border-l border-slate-700/40 pl-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-400 leading-none truncate">Android</div>
                      <div className="text-lg sm:text-xl font-black tabular-nums text-emerald-400 mt-1">{androidUsers}</div>
                    </div>
                  </div>
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-400 mt-3">
                  {isKu ? 'ئامێری بەکارهێنەران' : 'User Platforms'}
                </div>
              </div>
            );
          })()}
        </div>

        {/* ── Full-Width Main Content Panel ── */}
        <div className="space-y-4 sm:space-y-6">
          <div
            className={`p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-sm transition space-y-4 sm:space-y-5 overflow-hidden ${
              isDarkMode ? 'bg-[#141C2E] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            {/* Header inside main card */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200/60 dark:border-slate-800/60 pb-3.5 sm:pb-5">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-[#D4AF37]/20 to-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] border border-[#D4AF37]/30 shrink-0">
                  {activeTab === 'uniqueDownloads' && <Smartphone className="w-5 h-5" />}
                  {activeTab === 'users' && <Users className="w-5 h-5" />}
                  {activeTab === 'installs' && <Smartphone className="w-5 h-5" />}
                  {activeTab === 'feed' && <Activity className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm sm:text-base font-extrabold text-inherit truncate">
                    {activeTab === 'uniqueDownloads' && (isKu ? 'دابەزێنەرە نوێیەکان (بێ دووبارە)' : 'Unique App Downloads')}
                    {activeTab === 'users' && t.usersTableTitle}
                    {activeTab === 'installs' && t.installsTableTitle}
                    {activeTab === 'feed' && t.feedTableTitle}
                  </h4>
                  <p className="text-[10px] sm:text-xs text-slate-400 line-clamp-1">
                    {t.usersTableSub}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={exportUsersCSV}
                  className="px-3 py-2 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{t.exportCsv}</span>
                </button>
            {/* Platform Selector Filter */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value as any)}
                  className={`w-full sm:w-auto px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold outline-none border transition cursor-pointer ${
                    isDarkMode
                      ? 'bg-[#0E1524] border-slate-700 text-slate-200 focus:border-[#D4AF37]'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-700 focus:border-[#D4AF37]'
                  }`}
                >
                  <option value="all">{t.allPlatforms}</option>
                  <option value="ios">Apple (iOS)</option>
                  <option value="android">Android</option>
                </select>
              </div>
              </div>
            </div>

            {/* Search Input Bar */}
            <div className="relative">
                <Search
                  className={`w-4 h-4 text-slate-400 absolute top-3 sm:top-3.5 ${
                    isKu ? 'right-3.5 sm:right-4' : 'left-3.5 sm:left-4'
                  } pointer-events-none`}
                />
                <input
                  type="text"
                  placeholder={t.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full py-2.5 sm:py-3 rounded-xl sm:rounded-2xl text-xs font-medium outline-none border transition ${
                    isKu ? 'pr-10 sm:pr-11 pl-3 sm:pl-4' : 'pl-10 sm:pl-11 pr-3 sm:pr-4'
                  } ${
                    isDarkMode
                      ? 'bg-[#0E1524] border-slate-700 text-white placeholder-slate-500 focus:border-[#D4AF37]'
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-900 placeholder-slate-400 focus:border-[#D4AF37]'
                  }`}
                />
              </div>

            {/* ─── TAB 0: UNIQUE APP DOWNLOADS (DEDUPLICATED, NEWEST FIRST) ── */}
            {activeTab === 'uniqueDownloads' && (
              <div className="overflow-x-auto rounded-2xl border border-slate-700/30">
                {uniqueDownloads.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 text-xs">
                    {t.noInstallsFound}
                  </div>
                ) : (
                  <table className="w-full text-xs">
                    <thead className={isDarkMode ? 'bg-slate-900/70 text-slate-400' : 'bg-slate-100 text-slate-600'}>
                      <tr className="text-start">
                        <th className="px-3 py-2.5 font-bold">#</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'بەکارهێنەر / ئیمەیڵ' : 'User / Email'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'پلاتفۆرم / ئامێر' : 'Platform / Device'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'کاتی دابەزاندن' : 'Installed At'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/30">
                      {uniqueDownloads
                        .slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
                        .map((item, idx) => (
                        <tr key={item.key} className={idx % 2 === 0 ? 'bg-slate-800/15' : ''}>
                          <td dir="ltr" className="px-3 py-2.5 font-mono font-black text-[#D4AF37]">
                            -{uniqueDownloads.length - ((currentPage - 1) * PAGE_SIZE + idx)}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-bold">{item.name || item.email || (isKu ? 'میوان (بێ هەژمار)' : 'Guest Device')}</div>
                            {item.email && <div className="text-[11px] text-slate-400">{item.email}</div>}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                item.platform.toLowerCase() === 'ios'
                                  ? 'bg-sky-500/15 text-sky-400'
                                  : 'bg-emerald-500/15 text-emerald-400'
                              }`}
                            >
                              {item.platform.toUpperCase()}
                            </span>
                            <span className="text-[11px] text-slate-400 ms-2">{item.device}</span>
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-400 whitespace-nowrap">
                            {item.installedAt ? new Date(item.installedAt).toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {uniqueDownloads.length > PAGE_SIZE && (
                  <div className="p-3 border-t border-slate-700/30 flex items-center justify-between gap-2 text-xs">
                    <button
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-xl border border-slate-700/50 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      {isKu ? 'پێشوو' : 'Previous'}
                    </button>
                    <span className="font-mono text-slate-400">
                      {isKu
                        ? `پەڕەی ${currentPage} لە ${Math.ceil(uniqueDownloads.length / PAGE_SIZE)}`
                        : `Page ${currentPage} of ${Math.ceil(uniqueDownloads.length / PAGE_SIZE)}`}
                    </span>
                    <button
                      disabled={currentPage >= Math.ceil(uniqueDownloads.length / PAGE_SIZE)}
                      onClick={() => setCurrentPage((p) => Math.min(Math.ceil(uniqueDownloads.length / PAGE_SIZE), p + 1))}
                      className="px-3 py-1.5 rounded-xl bg-[#D4AF37] text-slate-950 font-black disabled:opacity-40 cursor-pointer"
                    >
                      {isKu ? 'دواتر (Next)' : 'Next'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ─── TAB 1: USERS LIST ──────────────────────────────────────── */}
            {activeTab === 'users' && (
              <div className="space-y-3">
                {filteredUsers.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 text-xs">
                    {t.noUsersFound}
                  </div>
                ) : (
                  filteredUsers
                    .slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
                    .map((u, idx) => (
                    <div
                      key={u.id}
                      className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${
                        isDarkMode
                          ? 'bg-[#0E1524] border-slate-800 hover:border-slate-700'
                          : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* User Info */}
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span
                          dir="ltr"
                          className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] font-mono text-xs font-black shrink-0"
                        >
                          -{filteredUsers.length - ((currentPage - 1) * PAGE_SIZE + idx)}
                        </span>
                        {/* Avatar / Profile Picture */}
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-[#D4AF37]/20 to-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] font-bold text-xs sm:text-sm shrink-0 overflow-hidden border border-[#D4AF37]/30 shadow-2xs">
                          {u.photo_url || (u as any).avatar_url || (u as any).photoURL || (u as any).picture ? (
                            <img
                              src={u.photo_url || (u as any).avatar_url || (u as any).photoURL || (u as any).picture}
                              alt={u.display_name || u.email || 'User'}
                              className="w-full h-full object-cover rounded-xl"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <span>{u.display_name?.charAt(0) || u.email?.charAt(0).toUpperCase() || 'U'}</span>
                          )}
                        </div>
                        <div className="text-start min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-inherit flex items-center gap-1.5 sm:gap-2">
                            <span className="truncate">{u.display_name || u.email?.split('@')[0] || t.user}</span>
                            <span
                              className={`text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full font-bold uppercase shrink-0 ${
                                u.platform?.toLowerCase() === 'ios'
                                  ? 'bg-sky-500/15 text-sky-400'
                                  : 'bg-emerald-500/15 text-emerald-400'
                              }`}
                            >
                              {u.platform || 'IOS'}
                            </span>
                            {u.provider && (
                              <span
                                className={`text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full font-bold shrink-0 ${
                                  u.provider === 'google'
                                    ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                                    : u.provider === 'apple'
                                    ? 'bg-slate-500/15 text-slate-300 border border-slate-500/30'
                                    : u.provider === 'employee'
                                    ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                                    : 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                                }`}
                              >
                                {u.provider === 'google' ? 'Google G' : u.provider === 'apple' ? 'Apple ' : u.provider === 'employee' ? 'کارمەند' : 'Email'}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-400 mt-0.5 sm:mt-1">
                            {u.email && (
                              <span className="flex items-center gap-1 font-mono text-[10px] sm:text-xs break-all">
                                <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                                <span>{u.email}</span>
                              </span>
                            )}
                            {u.phone && (
                              <span className="flex items-center gap-1 font-mono text-[10px] sm:text-xs">
                                <Phone className="w-3 h-3 text-slate-500 shrink-0" />
                                <span>{u.phone}</span>
                              </span>
                            )}
                            {u.business_name && (
                              <span className="flex items-center gap-1 text-[#D4AF37] font-medium text-[10px] sm:text-xs truncate">
                                <Building2 className="w-3 h-3 shrink-0" />
                                <span className="truncate">{u.business_name}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Timestamps & Login count */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 text-start pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/40 dark:border-slate-800/60 shrink-0">
                        <div className="text-start">
                          <div className="text-[11px] sm:text-xs font-semibold text-emerald-500">
                            {t.lastLogin}{' '}
                            {u.last_login_at && !isNaN(new Date(u.last_login_at).getTime())
                              ? new Date(u.last_login_at).toLocaleDateString()
                              : u.created_at && !isNaN(new Date(u.created_at).getTime())
                              ? new Date(u.created_at).toLocaleDateString()
                              : '—'}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {u.last_login_at && !isNaN(new Date(u.last_login_at).getTime())
                              ? new Date(u.last_login_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
                              : u.created_at && !isNaN(new Date(u.created_at).getTime())
                              ? new Date(u.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
                              : '—'}
                          </div>
                        </div>

                        <div className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-200/60 dark:bg-slate-800 text-center shrink-0">
                          <div className="text-[9px] sm:text-[10px] text-slate-400">{t.loginsCount}</div>
                          <div className="text-xs font-bold font-mono">{u.login_count || 1}</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
                {filteredUsers.length > PAGE_SIZE && (
                  <div className="pt-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3.5 py-2 rounded-xl border border-slate-700/50 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      {isKu ? 'پێشوو' : 'Previous'}
                    </button>
                    <span className="font-mono text-slate-400">
                      {isKu
                        ? `پەڕەی ${currentPage} لە ${Math.ceil(filteredUsers.length / PAGE_SIZE)}`
                        : `Page ${currentPage} of ${Math.ceil(filteredUsers.length / PAGE_SIZE)}`}
                    </span>
                    <button
                      disabled={currentPage >= Math.ceil(filteredUsers.length / PAGE_SIZE)}
                      onClick={() => setCurrentPage((p) => Math.min(Math.ceil(filteredUsers.length / PAGE_SIZE), p + 1))}
                      className="px-3.5 py-2 rounded-xl bg-[#D4AF37] text-slate-950 font-black disabled:opacity-40 cursor-pointer"
                    >
                      {isKu ? 'دواتر (Next)' : 'Next'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ─── TAB 2: INSTALLS LIST ───────────────────────────────────── */}
            {activeTab === 'installs' && (
              <div className="space-y-3">
                {filteredInstalls.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 text-xs">
                    {t.noInstallsFound}
                  </div>
                ) : (
                  filteredInstalls.map((inst) => (
                    <div
                      key={inst.id}
                      className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${
                        isDarkMode
                          ? 'bg-[#0E1524] border-slate-800 hover:border-slate-700'
                          : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-200/60 dark:bg-slate-800 flex items-center justify-center shrink-0">
                          {inst.platform?.toLowerCase() === 'ios' ? (
                            <Apple className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                          ) : (
                            <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
                          )}
                        </div>

                        <div className="text-start min-w-0">
                          <div className="text-xs sm:text-sm font-bold font-mono text-[#D4AF37] break-all">
                            {inst.device_id}
                          </div>
                          <div className="text-[11px] sm:text-xs text-slate-400 flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5">
                            <span className="font-semibold">{inst.model_name || inst.brand || t.device}</span>
                            <span>·</span>
                            <span>{t.appVersion} v{inst.app_version || '1.0.0'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 text-start pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/40 dark:border-slate-800/60 shrink-0">
                        <div className="text-start">
                          <div className="text-[11px] sm:text-xs text-inherit font-medium">
                            {t.lastSeen} {new Date(inst.last_seen_at).toLocaleDateString()}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {t.firstInstall} {new Date(inst.first_installed_at).toLocaleDateString()}
                          </div>
                        </div>

                        <div className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-200/60 dark:bg-slate-800 text-center shrink-0">
                          <div className="text-[9px] sm:text-[10px] text-slate-400">{t.opensCount}</div>
                          <div className="text-xs font-bold font-mono">{inst.open_count}</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* ─── TAB 3: LIVE FEED ───────────────────────────────────────── */}
            {activeTab === 'feed' && (
              <div className="space-y-2.5">
                {filteredEvents.length > 0 ? (
                  filteredEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className={`p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border transition flex items-center justify-between gap-2 sm:gap-3 ${
                        isDarkMode
                          ? 'bg-[#0E1524] border-slate-800'
                          : 'bg-[#F8FAFC] border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <div
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
                            evt.event_type === 'login'
                              ? 'bg-emerald-500/20 text-emerald-500'
                              : 'bg-sky-500/20 text-sky-500'
                          }`}
                        >
                          {evt.event_type === 'login' ? (
                            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          ) : (
                            <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          )}
                        </div>

                        <div className="text-start min-w-0">
                          <div className="text-xs font-bold text-inherit truncate">
                            {evt.event_type === 'login'
                              ? t.userLoginEvent
                              : t.appOpenEvent}
                          </div>
                          <div className="text-[10px] sm:text-[11px] text-slate-400 font-mono truncate">
                            {evt.user_email || evt.platform?.toUpperCase() || t.device}
                          </div>
                        </div>
                      </div>

                      <div className="text-end text-[10px] sm:text-[11px] text-slate-400 shrink-0">
                        <div>{new Date(evt.created_at).toLocaleDateString()}</div>
                        <div className="font-mono">{new Date(evt.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-16 text-center text-slate-400 text-xs">
                    {t.noEventsFound}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </>
    )}
  </main>
</div>
);
}
