'use client';

import React, { useState, useEffect } from 'react';
import {
  Megaphone,
  Wallet,
  CreditCard,
  PlayCircle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Copy,
  Save,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Bot,
  KeyRound,
  Loader2,
  X,
  Sparkles,
  Activity,
  RotateCcw,
  AlertTriangle,
  Search,
} from 'lucide-react';
import { getClientFirestore } from '@/lib/firebase';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  runTransaction,
} from 'firebase/firestore';

type PaymentMethodId = 'fib' | 'qi' | 'fastpay' | 'asiapay';
type CampaignStatus = 'pending' | 'active' | 'completed' | 'rejected';

interface PaymentMethodCfg {
  id: PaymentMethodId;
  name: string;
  nameKu: string;
  nameAr: string;
  enabled: boolean;
  accountNumber: string;
  accountName: string;
  qrImageUrl: string;
  instructionsKu: string;
  instructionsEn: string;
  instructionsAr: string;
}

interface TutorialItem {
  id: string;
  titleKu: string;
  titleEn: string;
  titleAr: string;
  descKu: string;
  descEn: string;
  descAr: string;
  platform: 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube';
  videoUrl: string;
  duration?: string;
  createdAt: string;
}

interface SponsorSettings {
  enabledIOS: boolean;
  enabledAndroid: boolean;
  commissionPercent: number;
  minFeeUSD: number;
  minBudgetUSD: number;
  exchangeRateIQD: number;
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
  globalTopUpNote?: string;
  metaPartnerBusinessId?: string;
  metaAdAccountId?: string;
  metaMarketingToken?: string;
  paymentMethods: Record<PaymentMethodId, PaymentMethodCfg>;
  tutorials: TutorialItem[];
  botTutorials?: TutorialItem[];
  dashboardTutorials?: TutorialItem[];
  botTutorialPlatforms?: Partial<Record<TutorialItem['platform'], boolean>>;
  botOAuthConfig?: {
    metaAppId?: string;
    metaAppSecret?: string;
    tiktokClientKey?: string;
    tiktokClientSecret?: string;
    youtubeClientId?: string;
    youtubeClientSecret?: string;
  };
  updatedAt?: string;
}

interface TopUpItem {
  id: string;
  email: string;
  displayName?: string;
  businessName?: string;
  amountIQD: number;
  amountUSD: number;
  method: PaymentMethodId;
  screenshotUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt: string;
}

interface CampaignItem {
  id: string;
  email: string;
  businessName?: string;
  platform: string;
  objective: string;
  postUrl: string;
  sparkCode?: string;
  targetCities: string[];
  ageRange: string;
  gender: string;
  notes?: string;
  budgetUSD: number;
  feeUSD: number;
  totalUSD: number;
  durationDays: number;
  status: CampaignStatus;
  messageChannel?: string;
  metaCampaignId?: string;
  metricsSyncedAt?: string;
  metrics: { spent: number; reach: number; views: number; clicks: number; messages: number };
  adminNote?: string;
  createdAt: string;
}

const DEFAULT_SETTINGS: SponsorSettings = {
  enabledIOS: true,
  enabledAndroid: true,
  commissionPercent: 10,
  minFeeUSD: 3,
  minBudgetUSD: 10,
  exchangeRateIQD: 1310,
  aiProvider: 'gemini',
  aiApiKey: '',
  aiModel: 'gemini-3.5-flash-lite',
  globalTopUpNote: 'تکایە دڵنیا بەرەوە لە ناردنی ژمارەکە و داواکارییەکەت.',
  metaPartnerBusinessId: '416069375474086',
  metaAdAccountId: '',
  metaMarketingToken: '',
  paymentMethods: {
    fib: {
      id: 'fib',
      name: 'FIB',
      nameKu: 'بانکی ئێف ئای بی (FIB)',
      nameAr: 'بنك FIB',
      enabled: true,
      accountNumber: '',
      accountName: 'Froshiar Ads',
      qrImageUrl: '',
      instructionsKu: 'بڕە پارەکە بنێرە بۆ ئەم ژمارە یان QR کۆدە، پاشان سکرینشۆتی پارەدانەکە باربکە.',
      instructionsEn: 'Transfer the exact amount to this FIB number or QR code, then upload the receipt screenshot.',
      instructionsAr: 'قم بتحويل المبلغ إلى رقم FIB أو رمز QR هذا، ثم ارفع لقطة شاشة للإيصال.',
    },
    qi: {
      id: 'qi',
      name: 'Qi Card',
      nameKu: 'کی کارد (Qi Card)',
      nameAr: 'كي كارد (Qi Card)',
      enabled: true,
      accountNumber: '',
      accountName: 'Froshiar Ads',
      qrImageUrl: '',
      instructionsKu: 'بڕە پارەکە بنێرە بۆ ئەم کارتی کی کاردە یان QR کۆدە و سکرینشۆتەکە باربکە.',
      instructionsEn: 'Send the amount to this Qi Card or QR code, then upload the screenshot.',
      instructionsAr: 'أرسل المبلغ إلى بطاقة كي كارد أو رمز QR هذا، ثم ارفع صورة الإيصال.',
    },
    fastpay: {
      id: 'fastpay',
      name: 'FastPay',
      nameKu: 'فاست پەی (FastPay)',
      nameAr: 'فاست باي (FastPay)',
      enabled: true,
      accountNumber: '',
      accountName: 'Froshiar Ads',
      qrImageUrl: '',
      instructionsKu: 'پارەکە لە ڕێگەی FastPay بنێرە بۆ ئەم ژمارەیە یان QR کۆدە و سکرینشۆتی وەسڵەکە باربکە.',
      instructionsEn: 'Transfer via FastPay to this number or QR code, then upload the confirmation screenshot.',
      instructionsAr: 'قم بالتحويل عبر FastPay إلى هذا الرقم أو رمز QR، ثم ارفع لقطة شاشة التحويل.',
    },
    asiapay: {
      id: 'asiapay',
      name: 'AsiaPay',
      nameKu: 'ئاسیا پەی (AsiaPay)',
      nameAr: 'آسيا باي (AsiaPay)',
      enabled: true,
      accountNumber: '',
      accountName: 'Froshiar Ads',
      qrImageUrl: '',
      instructionsKu: 'پارەکە لە ڕێگەی AsiaPay بنێرە بۆ ئەم ژمارەیە یان QR کۆدە و سکرینشۆتەکە باربکە.',
      instructionsEn: 'Transfer via AsiaPay to this number or QR code, then upload the receipt screenshot.',
      instructionsAr: 'قم بالتحويل عبر AsiaPay إلى هذا الرقم أو رمز QR، ثم ارفع لقطة شاشة الإيصال.',
    },
  },
  tutorials: [],
  botTutorials: [],
  dashboardTutorials: [],
  botTutorialPlatforms: {
    general: true,
    tiktok: true,
    instagram: true,
    facebook: true,
    youtube: true,
  },
  botOAuthConfig: {
    metaAppId: '',
    metaAppSecret: '',
    tiktokClientKey: '',
    tiktokClientSecret: '',
    youtubeClientId: '',
    youtubeClientSecret: '',
  },
};

function cleanEmailDocId(email: string) {
  return email.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
}

interface AiLogEntry {
  id: string;
  status: 'ok' | 'error';
  provider: 'gemini' | 'openai';
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  errorMessage?: string;
  userEmail?: string;
  createdAt: string;
}

interface AiStatsDoc {
  totalRequests: number;
  successCount: number;
  errorCount: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  lastStatus?: 'ok' | 'error';
  lastError?: string;
  lastProvider?: string;
  lastModel?: string;
  lastUsedAt?: string;
  recentLogs: AiLogEntry[];
}

const EMPTY_AI_STATS: AiStatsDoc = {
  totalRequests: 0,
  successCount: 0,
  errorCount: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  recentLogs: [],
};

export default function SponsorManagement({ isDarkMode, language }: { isDarkMode: boolean; language: 'ku' | 'en' }) {
  const isKu = language === 'ku';
  const [subTab, setSubTab] = useState<'topups' | 'campaigns' | 'payments' | 'meta_sync' | 'tutorials' | 'bot_tutorials' | 'dashboard_tutorials' | 'bot_oauth' | 'ai'>('topups');
  const [aiStats, setAiStats] = useState<AiStatsDoc>(EMPTY_AI_STATS);
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [topups, setTopups] = useState<TopUpItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [settings, setSettings] = useState<SponsorSettings>(DEFAULT_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [editingMetricsId, setEditingMetricsId] = useState<string | null>(null);
  const [metricsDraft, setMetricsDraft] = useState({ spent: 0, reach: 0, views: 0, clicks: 0, messages: 0, adminNote: '' });
  const [syncingMeta, setSyncingMeta] = useState(false);
  const [showMetaToken, setShowMetaToken] = useState(false);
  const [metaIdDrafts, setMetaIdDrafts] = useState<Record<string, string>>({});
  const [detailsCmp, setDetailsCmp] = useState<CampaignItem | null>(null);
  const [topupSearch, setTopupSearch] = useState('');
  const [topupStatusFilter, setTopupStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [cmpSearch, setCmpSearch] = useState('');
  const [cmpStatusFilter, setCmpStatusFilter] = useState<'all' | CampaignStatus>('all');
  const [cmpPlatformFilter, setCmpPlatformFilter] = useState<'all' | 'tiktok' | 'instagram' | 'facebook_instagram' | 'facebook' | 'youtube'>('all');
  const [newTut, setNewTut] = useState<Omit<TutorialItem, 'id' | 'createdAt'>>({
    titleKu: '',
    titleEn: '',
    titleAr: '',
    descKu: '',
    descEn: '',
    descAr: '',
    platform: 'general',
    videoUrl: '',
    duration: '',
  });
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const db = getClientFirestore();
    if (!db) return;

    const u1 = onSnapshot(doc(db, 'app_config', 'sponsor_settings'), (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<SponsorSettings>;
        setSettings({
          ...DEFAULT_SETTINGS,
          ...d,
          paymentMethods: {
            fib: { ...DEFAULT_SETTINGS.paymentMethods.fib, ...(d.paymentMethods?.fib || {}) },
            qi: { ...DEFAULT_SETTINGS.paymentMethods.qi, ...(d.paymentMethods?.qi || {}) },
            fastpay: { ...DEFAULT_SETTINGS.paymentMethods.fastpay, ...(d.paymentMethods?.fastpay || {}) },
            asiapay: { ...DEFAULT_SETTINGS.paymentMethods.asiapay, ...(d.paymentMethods?.asiapay || {}) },
          },
          tutorials: Array.isArray(d.tutorials) ? d.tutorials : [],
          botTutorials: Array.isArray(d.botTutorials) ? d.botTutorials : [],
          dashboardTutorials: Array.isArray(d.dashboardTutorials) ? d.dashboardTutorials : [],
          botTutorialPlatforms: {
            ...DEFAULT_SETTINGS.botTutorialPlatforms,
            ...(d.botTutorialPlatforms || {}),
          },
          botOAuthConfig: {
            ...DEFAULT_SETTINGS.botOAuthConfig,
            ...(d.botOAuthConfig || {}),
          },
        });
      }
    });

    const u2 = onSnapshot(collection(db, 'sponsor_topups'), (snap) => {
      const list: TopUpItem[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<TopUpItem, 'id'>) }));
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setTopups(list);
    });

    const u3 = onSnapshot(collection(db, 'sponsor_campaigns'), (snap) => {
      const list: CampaignItem[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<CampaignItem, 'id'>) }));
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setCampaigns(list);
    });

    const u4 = onSnapshot(doc(db, 'app_config', 'sponsor_ai_stats'), (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<AiStatsDoc>;
        setAiStats({
          ...EMPTY_AI_STATS,
          ...d,
          recentLogs: Array.isArray(d.recentLogs) ? d.recentLogs : [],
        });
      }
    });

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const handleApproveTopUp = async (item: TopUpItem) => {
    const db = getClientFirestore();
    if (!db || item.status === 'approved') return;
    const nowIso = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const topupRef = doc(db, 'sponsor_topups', item.id);
        const topupSnap = await tx.get(topupRef);
        if (!topupSnap.exists() || topupSnap.data()?.status === 'approved') return;

        const walletRef = doc(db, 'sponsor_wallets', cleanEmailDocId(item.email));
        const walletSnap = await tx.get(walletRef);
        const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
        const d = walletSnap.exists() ? walletSnap.data() : null;
        const curBalUSD = d ? Number(d.balanceUSD ?? 0) : 0;
        const curBalIQD = d && typeof d.balanceIQD === 'number' ? d.balanceIQD : Math.round(curBalUSD * rate);
        const curTopUSD = d ? Number(d.totalTopUpUSD ?? 0) : 0;
        const curTopIQD = d && typeof d.totalTopUpIQD === 'number' ? d.totalTopUpIQD : Math.round(curTopUSD * rate);
        const curSpentUSD = d ? Number(d.totalSpentUSD ?? 0) : 0;
        const curSpentIQD = d && typeof d.totalSpentIQD === 'number' ? d.totalSpentIQD : Math.round(curSpentUSD * rate);

        const nextBalIQD = curBalIQD + item.amountIQD;
        tx.set(
          walletRef,
          {
            email: item.email.toLowerCase(),
            balanceIQD: nextBalIQD,
            balanceUSD: Number((nextBalIQD / rate).toFixed(2)),
            totalTopUpIQD: curTopIQD + item.amountIQD,
            totalTopUpUSD: Number((curTopUSD + item.amountUSD).toFixed(2)),
            totalSpentIQD: curSpentIQD,
            totalSpentUSD: curSpentUSD,
            updatedAt: nowIso,
          },
          { merge: true }
        );
        tx.update(topupRef, { status: 'approved', updatedAt: nowIso });
      });
      setMsg(isKu ? `باڵانسی $${item.amountUSD.toFixed(2)} زیادکرا بۆ ${item.email}` : `Approved $${item.amountUSD.toFixed(2)} for ${item.email}`);
    } catch (e) {
      console.error(e);
      alert('Failed to approve top-up');
    }
  };

  const handleRejectTopUp = async (item: TopUpItem) => {
    const db = getClientFirestore();
    if (!db) return;
    const reason = prompt(isKu ? 'هۆکاری ڕەتکردنەوە (ئارەزوومەندانە):' : 'Rejection reason (optional):') || '';
    await updateDoc(doc(db, 'sponsor_topups', item.id), {
      status: 'rejected',
      adminNote: reason,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCampaignStatus = async (cmp: CampaignItem, nextStatus: CampaignStatus) => {
    const db = getClientFirestore();
    if (!db) return;
    const nowIso = new Date().toISOString();
    await runTransaction(db, async (tx) => {
      const cmpRef = doc(db, 'sponsor_campaigns', cmp.id);
      const cmpSnap = await tx.get(cmpRef);
      if (!cmpSnap.exists()) return;
      const prevStatus = cmpSnap.data()?.status as CampaignStatus;

      if (nextStatus === 'rejected' && prevStatus !== 'rejected') {
        const walletRef = doc(db, 'sponsor_wallets', cleanEmailDocId(cmp.email));
        const walletSnap = await tx.get(walletRef);
        const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
        const d = walletSnap.exists() ? walletSnap.data() : null;
        const curBalUSD = d ? Number(d.balanceUSD ?? 0) : 0;
        const curBalIQD = d && typeof d.balanceIQD === 'number' ? d.balanceIQD : Math.round(curBalUSD * rate);
        const curSpentUSD = d ? Number(d.totalSpentUSD ?? 0) : 0;
        const curSpentIQD = d && typeof d.totalSpentIQD === 'number' ? d.totalSpentIQD : Math.round(curSpentUSD * rate);
        const refundIQD = Number((cmp as any).totalIQD ?? Math.round(cmp.totalUSD * rate));
        const nextBalIQD = curBalIQD + refundIQD;
        tx.set(
          walletRef,
          {
            email: cmp.email.toLowerCase(),
            balanceIQD: nextBalIQD,
            balanceUSD: Number((nextBalIQD / rate).toFixed(2)),
            totalSpentIQD: Math.max(0, curSpentIQD - refundIQD),
            totalSpentUSD: Number(Math.max(0, curSpentUSD - cmp.totalUSD).toFixed(2)),
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }

      tx.update(cmpRef, { status: nextStatus, updatedAt: nowIso });
    });
  };

  const handleSaveMetrics = async (cmpId: string) => {
    const db = getClientFirestore();
    if (!db) return;
    await updateDoc(doc(db, 'sponsor_campaigns', cmpId), {
      metrics: {
        spent: Number(metricsDraft.spent) || 0,
        reach: Number(metricsDraft.reach) || 0,
        views: Number(metricsDraft.views) || 0,
        clicks: Number(metricsDraft.clicks) || 0,
        messages: Number(metricsDraft.messages) || 0,
      },
      adminNote: metricsDraft.adminNote,
      updatedAt: new Date().toISOString(),
    });
    setEditingMetricsId(null);
    setMsg(isKu ? 'ئامارەکانی کەمپەین نوێکرانەوە.' : 'Campaign metrics updated.');
  };

  const handleTestAiConnection = async () => {
    const key = settings.aiApiKey?.trim();
    if (!key) {
      setAiTestResult({
        ok: false,
        text: isKu ? 'تکایە سەرەتا API Key دابنێ.' : 'Please enter an API Key first.',
      });
      return;
    }
    setTestingAi(true);
    setAiTestResult(null);
    const t0 = Date.now();
    try {
      const provider = settings.aiProvider || (key.startsWith('sk-') ? 'openai' : 'gemini');
      const model = settings.aiModel?.trim() || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite');

      if (provider === 'openai') {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            max_tokens: 30,
            messages: [{ role: 'user', content: 'Say OK in Kurdish Sorani' }],
          }),
        });
        const j = await res.json();
        if (!res.ok) {
          setAiTestResult({ ok: false, text: `HTTP ${res.status}: ${j?.error?.message || 'Error'}` });
        } else {
          const ms = Date.now() - t0;
          const toks = j?.usage?.total_tokens || 0;
          setAiTestResult({
            ok: true,
            text: `${model} • ${ms}ms • ${toks} tokens: ${j?.choices?.[0]?.message?.content || 'OK'}`,
          });
        }
      } else {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'بە کورتی بڵێ سڵاو و ئامادەم' }] }],
            }),
          }
        );
        const j = await res.json();
        if (!res.ok) {
          setAiTestResult({ ok: false, text: `HTTP ${res.status}: ${j?.error?.message || 'Error'}` });
        } else {
          const ms = Date.now() - t0;
          const toks = j?.usageMetadata?.totalTokenCount || 0;
          const reply = j?.candidates?.[0]?.content?.parts?.[0]?.text || 'OK';
          setAiTestResult({ ok: true, text: `${model} • ${ms}ms • ${toks} tokens: ${reply}` });
        }
      }
    } catch (e: any) {
      setAiTestResult({ ok: false, text: e?.message || 'Network error' });
    } finally {
      setTestingAi(false);
    }
  };

  const handleResetAiStats = async () => {
    const db = getClientFirestore();
    if (!db) return;
    await setDoc(doc(db, 'app_config', 'sponsor_ai_stats'), EMPTY_AI_STATS);
    setMsg(isKu ? 'ئامارەکانی AI سفر کرانەوە.' : 'AI stats reset.');
  };

  const saveSettingsToFirestore = async (nextSettings: SponsorSettings) => {
    const db = getClientFirestore();
    if (!db) return;
    setSavingSettings(true);
    try {
      await setDoc(
        doc(db, 'app_config', 'sponsor_settings'),
        { ...nextSettings, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      setMsg(isKu ? 'ڕێکخستنەکانی سپۆنسەر پاشەکەوت کران.' : 'Sponsor settings saved.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleQrFileUpload = (methodId: PaymentMethodId, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setSettings((prev) => ({
        ...prev,
        paymentMethods: {
          ...prev.paymentMethods,
          [methodId]: { ...prev.paymentMethods[methodId], qrImageUrl: dataUrl },
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleAddTutorial = async () => {
    if (!newTut.titleKu.trim() || !newTut.videoUrl.trim()) return;
    const nextItem: TutorialItem = {
      id: `tut_${Date.now()}`,
      ...newTut,
      createdAt: new Date().toISOString(),
    };
    const nextSettings: SponsorSettings = {
      ...settings,
      tutorials: [nextItem, ...settings.tutorials],
    };
    setSettings(nextSettings);
    await saveSettingsToFirestore(nextSettings);
    setNewTut({
      titleKu: '',
      titleEn: '',
      titleAr: '',
      descKu: '',
      descEn: '',
      descAr: '',
      platform: 'general',
      videoUrl: '',
      duration: '',
    });
  };

  const handleAddBotTutorial = async () => {
    if (!newTut.titleKu.trim() || !newTut.videoUrl.trim()) return;
    const nextItem: TutorialItem = {
      id: `btut_${Date.now()}`,
      ...newTut,
      createdAt: new Date().toISOString(),
    };
    const nextSettings: SponsorSettings = {
      ...settings,
      botTutorials: [nextItem, ...(settings.botTutorials || [])],
      botTutorialPlatforms: {
        ...(settings.botTutorialPlatforms || DEFAULT_SETTINGS.botTutorialPlatforms),
        [newTut.platform]: true,
      },
    };
    setSettings(nextSettings);
    await saveSettingsToFirestore(nextSettings);
    setNewTut({
      titleKu: '',
      titleEn: '',
      titleAr: '',
      descKu: '',
      descEn: '',
      descAr: '',
      platform: newTut.platform,
      videoUrl: '',
      duration: '',
    });
  };

  const handleAddDashboardTutorial = async () => {
    if (!newTut.titleKu.trim() || !newTut.videoUrl.trim()) return;
    const nextItem: TutorialItem = {
      id: `dtut_${Date.now()}`,
      ...newTut,
      platform: 'general',
      createdAt: new Date().toISOString(),
    };
    const nextSettings: SponsorSettings = {
      ...settings,
      dashboardTutorials: [nextItem, ...(settings.dashboardTutorials || [])],
    };
    setSettings(nextSettings);
    await saveSettingsToFirestore(nextSettings);
    setNewTut({
      titleKu: '',
      titleEn: '',
      titleAr: '',
      descKu: '',
      descEn: '',
      descAr: '',
      platform: newTut.platform,
      videoUrl: '',
      duration: '',
    });
  };

  const pendingTopUpsCount = topups.filter((t) => t.status === 'pending').length;
  const pendingCampaignsCount = campaigns.filter((c) => c.status === 'pending').length;
  const cardBg = isDarkMode ? 'bg-[#12192A] border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header & Sub-tabs */}
      <div className={`p-4 sm:p-6 rounded-3xl border shadow-sm ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-slate-950 shadow-md">
              <Megaphone className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black">{isKu ? 'بەڕێوەبردنی سپۆنسەر و ڕیکلام' : 'Sponsor & Ads Management'}</h2>
              <p className="text-xs text-slate-400">
                {isKu ? 'باڵانس، سکرینشۆتەکان (FIB / Qi / FastPay / AsiaPay)، کەمپەین و فێرکارییەکان' : 'Wallets, Top-ups, Campaigns, Payments & Tutorials'}
              </p>
            </div>
          </div>

          {msg && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-bold">
              {msg}
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {[
            {
              id: 'topups' as const,
              label: isKu ? 'پارە سەرخستن' : 'Top-ups',
              count: pendingTopUpsCount,
              total: topups.length,
              icon: <Wallet className="w-5 h-5" />,
            },
            {
              id: 'campaigns' as const,
              label: isKu ? 'کەمپینەکان' : 'Campaigns',
              count: pendingCampaignsCount,
              total: campaigns.length,
              icon: <Megaphone className="w-5 h-5" />,
            },
            {
              id: 'payments' as const,
              label: isKu ? 'پەیمێنت و کۆمیشن' : 'Payments & Commission',
              count: Object.values(settings.paymentMethods).filter((m) => m.enabled).length,
              icon: <CreditCard className="w-5 h-5" />,
            },
            {
              id: 'meta_sync' as const,
              label: isKu ? 'ڕەبتی مێتا و هاوکاتکردن' : 'Meta Partner & Sync',
              icon: <Activity className="w-5 h-5" />,
            },
            {
              id: 'tutorials' as const,
              label: isKu ? 'فێرکاری سپۆنسەر' : 'Sponsor Tutorials',
              count: (settings.tutorials || []).length,
              icon: <PlayCircle className="w-5 h-5" />,
            },
            {
              id: 'bot_tutorials' as const,
              label: isKu ? 'فێرکاری بۆتەکەم' : 'Bot Tutorials',
              count: (settings.botTutorials || []).length,
              icon: <Bot className="w-5 h-5" />,
            },
            {
              id: 'dashboard_tutorials' as const,
              label: isKu ? 'فێرکاری فرۆشیار' : 'Froshiar Tutorials',
              count: (settings.dashboardTutorials || []).length,
              icon: <PlayCircle className="w-5 h-5" />,
            },
            {
              id: 'bot_oauth' as const,
              label: isKu ? 'ڕەبتی پلاتفۆرمەکان' : 'Social OAuth API',
              icon: <KeyRound className="w-5 h-5" />,
            },
            {
              id: 'ai' as const,
              label: isKu ? 'زیرەکی دەستکرد (AI)' : 'AI Monitor & API',
              icon: <Sparkles className="w-5 h-5" />,
            },
          ].map((t) => {
            const isActive = subTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`p-3.5 sm:p-4 rounded-2xl border min-h-[104px] flex flex-col justify-between text-start cursor-pointer transition-all duration-150 ${
                  isActive
                    ? 'bg-gradient-to-br from-amber-500 to-yellow-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/20 scale-[1.01]'
                    : isDarkMode
                    ? 'bg-slate-800/80 border-slate-700/80 text-slate-100 hover:border-amber-500/40 hover:bg-slate-800'
                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-amber-500/50 hover:bg-white'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-slate-950/15 text-slate-950'
                        : isDarkMode
                        ? 'bg-slate-900/80 text-amber-400'
                        : 'bg-amber-500/15 text-amber-600'
                    }`}
                  >
                    {t.icon}
                  </div>
                  {typeof t.count === 'number' && (
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs sm:text-sm font-black tabular-nums ${
                        isActive
                          ? 'bg-slate-950 text-amber-400'
                          : t.count > 0 && (t.id === 'topups' || t.id === 'campaigns')
                          ? 'bg-red-500 text-white shadow-sm'
                          : isDarkMode
                          ? 'bg-slate-900 text-amber-400 border border-slate-700'
                          : 'bg-white text-slate-800 border border-slate-200'
                      }`}
                    >
                      {typeof t.total === 'number' ? `${t.count} / ${t.total}` : t.count}
                    </span>
                  )}
                </div>
                <span className="text-xs sm:text-sm font-extrabold leading-snug mt-3 block">
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: TOP-UPS */}
      {subTab === 'topups' && (() => {
        const q = topupSearch.trim().toLowerCase();
        const filteredTopups = topups.filter((item) => {
          if (topupStatusFilter !== 'all' && item.status !== topupStatusFilter) return false;
          if (!q) return true;
          return (
            item.email.toLowerCase().includes(q) ||
            (item.businessName || '').toLowerCase().includes(q) ||
            item.method.toLowerCase().includes(q) ||
            String(item.amountIQD).includes(q) ||
            String(item.amountUSD).includes(q)
          );
        });
        return (
          <div className="space-y-3">
            {/* Compact Search & Filter Bar */}
            <div className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${cardBg}`}>
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
                <input
                  type="text"
                  value={topupSearch}
                  onChange={(e) => setTopupSearch(e.target.value)}
                  placeholder={isKu ? 'گەڕان بە ئیمەیڵ، ناو، بڕ یان جۆر...' : 'Search email, method, amount...'}
                  className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-700/40 bg-transparent text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all' as const, label: isKu ? `هەموو (${topups.length})` : `All (${topups.length})` },
                    { id: 'pending' as const, label: isKu ? `چاوەڕوان (${pendingTopUpsCount})` : `Pending (${pendingTopUpsCount})` },
                    { id: 'approved' as const, label: isKu ? 'پەسەندکراو' : 'Approved' },
                    { id: 'rejected' as const, label: isKu ? 'ڕەتکراو' : 'Rejected' },
                  ]
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setTopupStatusFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                      topupStatusFilter === f.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : isDarkMode
                        ? 'bg-slate-800/70 border-slate-700 text-slate-300'
                        : 'bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredTopups.length === 0 ? (
              <div className={`p-10 rounded-3xl border text-center text-sm text-slate-400 ${cardBg}`}>
                {isKu ? 'هیچ داواکارییەک نەدۆزرایەوە.' : 'No matching top-up requests.'}
              </div>
            ) : (
              <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className={isDarkMode ? 'bg-slate-900/70 text-slate-400' : 'bg-slate-100 text-slate-600'}>
                      <tr className="text-start">
                        <th className="px-3 py-2.5 font-bold">#</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'کڕیار / ئیمەیڵ' : 'Client'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'شێواز' : 'Method'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'بڕ' : 'Amount'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'دۆخ' : 'Status'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'بەروار' : 'Date'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'کردارەکان' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/30">
                      {filteredTopups.map((item, idx) => (
                        <tr key={item.id} className={idx % 2 === 0 ? 'bg-slate-800/15' : ''}>
                          <td className="px-3 py-2.5 font-mono text-slate-400">{idx + 1}</td>
                          <td className="px-3 py-2.5">
                            <div className="font-bold text-xs">{item.email}</div>
                            {item.businessName && <div className="text-[11px] text-slate-400">{item.businessName}</div>}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-400">
                              {item.method.toUpperCase()}
                            </span>
                          </td>
                          <td dir="ltr" className="px-3 py-2.5 font-black text-emerald-400 whitespace-nowrap">
                            {item.amountIQD.toLocaleString()} IQD (${item.amountUSD.toFixed(2)})
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                item.status === 'approved'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : item.status === 'rejected'
                                  ? 'bg-red-500/15 text-red-400'
                                  : 'bg-sky-500/15 text-sky-400'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-400 whitespace-nowrap">
                            {new Date(item.createdAt).toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.screenshotUrl && (
                                <button
                                  onClick={() => setPreviewImg(item.screenshotUrl)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-700/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>{isKu ? 'سکرینشۆت' : 'Proof'}</span>
                                </button>
                              )}
                              {item.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => handleApproveTopUp(item)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isKu ? 'پەسەند' : 'Approve'}</span>
                                  </button>
                                  <button
                                    onClick={() => handleRejectTopUp(item)}
                                    className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-400 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>{isKu ? 'ڕەت' : 'Reject'}</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 2: CAMPAIGNS */}
      {subTab === 'campaigns' && (() => {
        const q = cmpSearch.trim().toLowerCase();
        const filteredCampaigns = campaigns.filter((cmp) => {
          if (cmpStatusFilter !== 'all' && cmp.status !== cmpStatusFilter) return false;
          if (cmpPlatformFilter !== 'all' && cmp.platform !== cmpPlatformFilter) return false;
          if (!q) return true;
          return (
            cmp.id.toLowerCase().includes(q) ||
            cmp.email.toLowerCase().includes(q) ||
            (cmp.businessName || '').toLowerCase().includes(q) ||
            cmp.targetCities.join(',').toLowerCase().includes(q) ||
            cmp.postUrl.toLowerCase().includes(q) ||
            (cmp.metaCampaignId || '').toLowerCase().includes(q)
          );
        });
        return (
          <div className="space-y-3">
            {/* Sync Bar */}
            <div className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${cardBg}`}>
              <span className="text-xs text-slate-400">
                {isKu
                  ? 'ئاماری کەمپینە چالاکەکانی مێتا هەموو ١٥ خولەک جارێک خۆکار نوێ دەبنەوە، یان ئێستا هاوکاتی بکە:'
                  : 'Active Meta campaign insights auto-sync every 15m, or sync manually now:'}
              </span>
              <button
                disabled={syncingMeta}
                onClick={async () => {
                  setSyncingMeta(true);
                  try {
                    const res = await fetch('https://www.froshiar.store/api/sponsor/sync-meta', { method: 'POST' });
                    const json = (await res.json()) as { ok?: boolean; syncedCount?: number; checkedCount?: number; error?: string };
                    if (json.ok) {
                      setMsg(
                        isKu
                          ? `${json.syncedCount ?? 0} کەمپین لە مێتاوە هاوکات کران (لە کۆی ${json.checkedCount ?? 0}).`
                          : `Synced ${json.syncedCount ?? 0} of ${json.checkedCount ?? 0} active Meta campaigns.`
                      );
                    } else {
                      setMsg(json.error || 'Sync failed');
                    }
                  } catch {
                    setMsg(isKu ? 'هەڵە لە پەیوەندی بە سێرڤەری هاوکاتکردن.' : 'Failed to reach sync server.');
                  } finally {
                    setSyncingMeta(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {syncingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                <span>{isKu ? 'هاوکاتکردن لە مێتاوە ئێستا' : 'Sync Meta Now'}</span>
              </button>
            </div>

            {/* Compact Search & Filter Bar */}
            <div className={`p-3 rounded-2xl border space-y-2.5 ${cardBg}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 right-3" />
                  <input
                    type="text"
                    value={cmpSearch}
                    onChange={(e) => setCmpSearch(e.target.value)}
                    placeholder={isKu ? 'گەڕان بە کۆد (#1234)، ئیمەیڵ، ناو، شار یان لینک...' : 'Search code, email, city, URL...'}
                    className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-700/40 bg-transparent text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all' as const, label: isKu ? `هەموو (${campaigns.length})` : `All (${campaigns.length})` },
                      { id: 'pending' as const, label: `pending (${pendingCampaignsCount})` },
                      { id: 'active' as const, label: 'active' },
                      { id: 'completed' as const, label: 'completed' },
                      { id: 'rejected' as const, label: 'rejected' },
                    ]
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setCmpStatusFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                        cmpStatusFilter === f.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : isDarkMode
                          ? 'bg-slate-800/70 border-slate-700 text-slate-300'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all' as const, label: isKu ? 'هەموو پلاتفۆرمەکان' : 'All Platforms' },
                    { id: 'tiktok' as const, label: 'TikTok' },
                    { id: 'instagram' as const, label: 'Instagram' },
                    { id: 'facebook_instagram' as const, label: 'FB & IG' },
                    { id: 'facebook' as const, label: 'Facebook' },
                    { id: 'youtube' as const, label: 'YouTube' },
                  ]
                ).map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() => setCmpPlatformFilter(pl.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                      cmpPlatformFilter === pl.id
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : isDarkMode
                        ? 'bg-slate-800/50 border-slate-700 text-slate-400'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    {pl.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCampaigns.length === 0 ? (
              <div className={`p-10 rounded-3xl border text-center text-sm text-slate-400 ${cardBg}`}>
                {isKu ? 'هیچ کەمپەینێک نەدۆزرایەوە.' : 'No matching campaigns.'}
              </div>
            ) : (
              <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className={isDarkMode ? 'bg-slate-900/70 text-slate-400' : 'bg-slate-100 text-slate-600'}>
                      <tr className="text-start">
                        <th className="px-3 py-2.5 font-bold">#</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'کۆد' : 'Code'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'کڕیار و شار' : 'Client & Cities'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'پلاتفۆرم / ئامانج' : 'Platform / Goal'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'بودجە / ماوە' : 'Budget / Days'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'دۆخ' : 'Status'}</th>
                        <th className="px-3 py-2.5 font-bold">{isKu ? 'کردارەکان' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/30">
                      {filteredCampaigns.map((cmp, idx) => (
                        <React.Fragment key={cmp.id}>
                          <tr className={idx % 2 === 0 ? 'bg-slate-800/15' : ''}>
                            <td className="px-3 py-3 font-mono text-slate-400 align-top">{idx + 1}</td>
                            <td className="px-3 py-3 align-top">
                              <button
                                onClick={() => {
                                  navigator.clipboard?.writeText(cmp.id);
                                  setMsg(isKu ? `کۆدی #${cmp.id} کۆپی کرا.` : `Copied #${cmp.id}`);
                                }}
                                className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono text-xs font-black cursor-pointer flex items-center gap-1 whitespace-nowrap"
                              >
                                <Copy className="w-3 h-3" />
                                <span>#{cmp.id}</span>
                              </button>
                            </td>
                            <td className="px-3 py-3 align-top min-w-[170px]">
                              <div className="font-bold">{cmp.email}</div>
                              {cmp.businessName && <div className="text-[11px] text-amber-400/90">{cmp.businessName}</div>}
                              <div className="text-[11px] text-slate-400 mt-0.5">{cmp.targetCities.join('، ')}</div>
                            </td>
                            <td className="px-3 py-3 align-top">
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[10px] font-extrabold inline-block">
                                {cmp.platform.toUpperCase()}
                              </span>
                              <div className="text-[11px] text-slate-300 mt-1">{cmp.objective}</div>
                              {cmp.sparkCode && (
                                <div className="text-[10px] font-mono text-pink-400 mt-0.5">Code: {cmp.sparkCode}</div>
                              )}
                            </td>
                            <td className="px-3 py-3 align-top whitespace-nowrap">
                              <div dir="ltr" className="font-black text-emerald-400">
                                ${cmp.totalUSD.toFixed(2)} <span className="text-[10px] text-slate-400 font-normal">(${cmp.budgetUSD.toFixed(0)} + ${cmp.feeUSD.toFixed(2)})</span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {cmp.durationDays} {isKu ? 'ڕۆژ' : 'd'} • {cmp.ageRange}
                              </div>
                            </td>
                            <td className="px-3 py-3 align-top">
                              <div className="flex flex-wrap gap-1 max-w-[180px]">
                                {(['pending', 'active', 'completed', 'rejected'] as CampaignStatus[]).map((st) => (
                                  <button
                                    key={st}
                                    onClick={() => handleCampaignStatus(cmp, st)}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                      cmp.status === st
                                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                        : isDarkMode
                                        ? 'bg-slate-800 border-slate-700 text-slate-400'
                                        : 'bg-slate-100 border-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="px-3 py-3 align-top">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  onClick={() => setDetailsCmp(cmp)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>{isKu ? 'خشتەی زانیاری' : 'Details'}</span>
                                </button>
                                <button
                                  onClick={() => {
                                    if (editingMetricsId === cmp.id) {
                                      setEditingMetricsId(null);
                                    } else {
                                      setEditingMetricsId(cmp.id);
                                      setMetricsDraft({ ...cmp.metrics, adminNote: cmp.adminNote || '' });
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-400 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                  {isKu ? 'ئامار / Meta ID' : 'Metrics / Meta'}
                                </button>
                                <a
                                  href={cmp.postUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 rounded-lg border border-slate-700/40 text-sky-400 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{isKu ? 'لینک' : 'Post'}</span>
                                </a>
                              </div>
                            </td>
                          </tr>

                          {editingMetricsId === cmp.id && (
                            <tr className={isDarkMode ? 'bg-slate-900/50' : 'bg-slate-50'}>
                              <td colSpan={7} className="p-3 space-y-2.5">
                                {(cmp.platform === 'facebook' || cmp.platform === 'instagram' || cmp.platform === 'facebook_instagram') && (
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <input
                                      type="text"
                                      dir="ltr"
                                      value={metaIdDrafts[cmp.id] ?? cmp.metaCampaignId ?? ''}
                                      onChange={(e) => setMetaIdDrafts((p) => ({ ...p, [cmp.id]: e.target.value }))}
                                      placeholder={isKu ? 'Meta Campaign ID (ئارەزوومەندانە ئەگەر ناوەکە کۆدەکەی تێدابێت)' : 'Meta Campaign ID'}
                                      className="flex-1 min-w-[220px] px-2.5 py-1.5 rounded-lg border border-slate-700/40 bg-transparent text-xs font-mono"
                                    />
                                    <button
                                      onClick={async () => {
                                        const db = getClientFirestore();
                                        if (!db) return;
                                        const val = (metaIdDrafts[cmp.id] ?? cmp.metaCampaignId ?? '').trim();
                                        await updateDoc(doc(db, 'sponsor_campaigns', cmp.id), {
                                          metaCampaignId: val,
                                          updatedAt: new Date().toISOString(),
                                        });
                                        setMsg(isKu ? 'Meta Campaign ID پاشەکەوت کرا.' : 'Meta Campaign ID saved.');
                                      }}
                                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-400 font-bold cursor-pointer"
                                    >
                                      {isKu ? 'پاشەکەوتی Meta ID' : 'Save Meta ID'}
                                    </button>
                                  </div>
                                )}
                                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                                  {(['spent', 'views', 'reach', 'clicks', 'messages'] as const).map((k) => (
                                    <div key={k}>
                                      <label className="text-[10px] uppercase text-slate-400 block mb-1">{k}</label>
                                      <input
                                        type="number"
                                        value={metricsDraft[k]}
                                        onChange={(e) => setMetricsDraft((p) => ({ ...p, [k]: Number(e.target.value) }))}
                                        className="w-full px-2 py-1.5 rounded-lg border border-slate-700/40 bg-transparent text-xs font-mono"
                                      />
                                    </div>
                                  ))}
                                  <button
                                    onClick={() => handleSaveMetrics(cmp.id)}
                                    className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 3: PAYMENTS & COMMISSION */}
      {subTab === 'payments' && (
        <div className="space-y-4">
          <div className={`p-4 sm:p-5 rounded-3xl border grid grid-cols-1 sm:grid-cols-4 gap-3 ${cardBg}`}>
            <div>
              <label className="text-xs text-slate-400 block mb-1">{isKu ? 'ڕێژەی کۆمیشن (%)' : 'Commission (%)'}</label>
              <input
                type="number"
                value={settings.commissionPercent}
                onChange={(e) => setSettings((p) => ({ ...p, commissionPercent: Number(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">{isKu ? 'کەمترین کرێ ($)' : 'Min Fee ($)'}</label>
              <input
                type="number"
                value={settings.minFeeUSD}
                onChange={(e) => setSettings((p) => ({ ...p, minFeeUSD: Number(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">{isKu ? 'کەمترین بودجە ($)' : 'Min Budget ($)'}</label>
              <input
                type="number"
                value={settings.minBudgetUSD}
                onChange={(e) => setSettings((p) => ({ ...p, minBudgetUSD: Number(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">
                {isKu ? 'نرخی ١٠٠ دۆلار بە دینار ($100 = IQD)' : '$100 Rate (IQD)'}
              </label>
              <input
                type="number"
                step={500}
                value={Math.round((settings.exchangeRateIQD || 1310) * 100)}
                onChange={(e) => {
                  const per100 = Number(e.target.value);
                  setSettings((p) => ({
                    ...p,
                    exchangeRateIQD: per100 > 0 ? Number((per100 / 100).toFixed(2)) : 1310,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm font-bold"
              />
              <span className="text-[11px] text-amber-400 mt-1 block">
                $1 = {(settings.exchangeRateIQD || 1310).toLocaleString()} IQD
              </span>
            </div>
          </div>

          {/* Global Top-up Note */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-2 ${cardBg}`}>
            <label className="text-xs font-bold block">
              {isKu ? 'تێبینیی گشتی بۆ هەموو پەیمێنتەکان (لە ژێر ژمارەکە دەردەکەوێت)' : 'Global Top-Up Note (Shown on all payment methods)'}
            </label>
            <textarea
              rows={2}
              value={settings.globalTopUpNote ?? ''}
              onChange={(e) => setSettings((p) => ({ ...p, globalTopUpNote: e.target.value }))}
              placeholder="تکایە دڵنیا بەرەوە لە ناردنی ژمارەکە و داواکارییەکەت."
              className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['fib', 'qi', 'fastpay', 'asiapay'] as PaymentMethodId[]).map((id) => {
              const pm = settings.paymentMethods[id];
              return (
                <div key={id} className={`p-4 rounded-3xl border space-y-3 ${cardBg}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm">{pm.name}</span>
                    <button
                      onClick={() =>
                        setSettings((p) => ({
                          ...p,
                          paymentMethods: {
                            ...p.paymentMethods,
                            [id]: { ...pm, enabled: !pm.enabled },
                          },
                        }))
                      }
                      className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                        pm.enabled ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {pm.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <input
                    type="text"
                    placeholder={isKu ? 'ژمارەی مۆبایل / کارت' : 'Account / Phone Number'}
                    value={pm.accountNumber}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        paymentMethods: { ...p.paymentMethods, [id]: { ...pm, accountNumber: e.target.value } },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                  />

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      {isKu ? 'ناوی ئەکاونت (لە ژێر ژمارەکە دەردەکەوێت)' : 'Account Name'}
                    </label>
                    <input
                      type="text"
                      placeholder={isKu ? 'ناوی ئەکاونت...' : 'Account Name'}
                      value={pm.accountName}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          paymentMethods: { ...p.paymentMethods, [id]: { ...pm, accountName: e.target.value } },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      {isKu ? 'تێبینیی تایبەت بەم پەیمێنتە (ئارەزوومەندانە)' : 'Note for this method (Optional)'}
                    </label>
                    <textarea
                      rows={2}
                      placeholder={isKu ? 'تێبینیی تایبەت بەم پەیمێنتە...' : 'Custom note for this payment method...'}
                      value={pm.instructionsKu || ''}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          paymentMethods: {
                            ...p.paymentMethods,
                            [id]: {
                              ...pm,
                              instructionsKu: e.target.value,
                              instructionsEn: e.target.value,
                              instructionsAr: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="px-3 py-2 rounded-xl border border-slate-700/40 text-xs font-bold cursor-pointer">
                      {isKu ? 'بارکردنی QR Code' : 'Upload QR Image'}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleQrFileUpload(id, e.target.files?.[0])} />
                    </label>
                    {pm.qrImageUrl && <img src={pm.qrImageUrl} alt="QR" className="w-12 h-12 rounded-lg bg-white p-1 object-contain" />}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={() => saveSettingsToFirestore(settings)}
            disabled={savingSettings}
            className="px-5 py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm flex items-center gap-2 cursor-pointer"
          >
            {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isKu ? 'پاشەکەوتکردنی ڕێکخستنەکان' : 'Save Sponsor Settings'}</span>
          </button>
        </div>
      )}

      {/* TAB 5: AI MONITOR & API */}
      {subTab === 'ai' && (
        <div className="space-y-4">
          {/* Live Status Banner + Test Button */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-sm">
                      {isKu ? 'دۆخی زیرەکی دەستکرد (AI Status)' : 'AI Live Status'}
                    </h3>
                    {!settings.aiApiKey?.trim() ? (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400">
                        {isKu ? 'کلیل دانەنراوە' : 'No API Key'}
                      </span>
                    ) : aiStats.lastStatus === 'error' ? (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-400">
                        {isKu ? 'کێشە هەیە' : 'Error'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400">
                        {isKu ? 'چالاکە و ئامادەیە' : 'Active'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {(settings.aiProvider || 'gemini').toUpperCase()} • {settings.aiModel || 'gemini-3.5-flash-lite'}
                    {aiStats.lastUsedAt ? ` • ${new Date(aiStats.lastUsedAt).toLocaleString()}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleTestAiConnection}
                  disabled={testingAi}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {testingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
                  <span>{isKu ? 'تاقیکردنەوەی پەیوەندی' : 'Test AI'}</span>
                </button>
                <button
                  onClick={handleResetAiStats}
                  className="px-3 py-2 rounded-xl border border-slate-700/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isKu ? 'سفرکردنەوە' : 'Reset'}</span>
                </button>
              </div>
            </div>

            {aiStats.lastStatus === 'error' && aiStats.lastError && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiStats.lastError}</span>
              </div>
            )}

            {aiTestResult && (
              <div
                className={`p-3 rounded-2xl border text-xs ${
                  aiTestResult.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {aiTestResult.text}
              </div>
            )}
          </div>

          {/* Token & Usage KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={`p-4 rounded-2xl border ${cardBg}`}>
              <span className="text-xs text-slate-400 block">{isKu ? 'کۆی داواکارییەکان' : 'Total Requests'}</span>
              <strong className="text-xl font-black mt-1 block">{aiStats.totalRequests.toLocaleString()}</strong>
              <span className="text-[11px] text-emerald-400">
                {aiStats.totalRequests > 0
                  ? `${Math.round((aiStats.successCount / aiStats.totalRequests) * 100)}% ${isKu ? 'سەرکەوتوو' : 'success'}`
                  : '—'}
              </span>
            </div>
            <div className={`p-4 rounded-2xl border ${cardBg}`}>
              <span className="text-xs text-slate-400 block">{isKu ? 'تۆکەنی هاتوو (Input)' : 'Prompt Tokens'}</span>
              <strong className="text-xl font-black mt-1 block">{aiStats.promptTokens.toLocaleString()}</strong>
              <span className="text-[11px] text-slate-400">{isKu ? 'پرسیاری بەکارهێنەر' : 'Input'}</span>
            </div>
            <div className={`p-4 rounded-2xl border ${cardBg}`}>
              <span className="text-xs text-slate-400 block">{isKu ? 'تۆکەنی دەرچوو (Output)' : 'Output Tokens'}</span>
              <strong className="text-xl font-black mt-1 block">{aiStats.completionTokens.toLocaleString()}</strong>
              <span className="text-[11px] text-slate-400">{isKu ? 'وەڵامی AI' : 'Output'}</span>
            </div>
            <div className={`p-4 rounded-2xl border ${cardBg}`}>
              <span className="text-xs text-slate-400 block">{isKu ? 'کۆی گشتی تۆکەنەکان' : 'Total Tokens'}</span>
              <strong className="text-xl font-black text-purple-400 mt-1 block">{aiStats.totalTokens.toLocaleString()}</strong>
              <span className="text-[11px] text-rose-400">
                {aiStats.errorCount > 0 ? `${aiStats.errorCount} ${isKu ? 'هەڵە' : 'errors'}` : isKu ? 'بێ هەڵە' : '0 errors'}
              </span>
            </div>
          </div>

          {/* API Key & Model Config */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">
              {isKu ? 'ڕێکخستنی زیرەکی دەستکرد (ChatGPT / Gemini API)' : 'AI Provider & Model Settings'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">{isKu ? 'جۆری AI' : 'AI Provider'}</label>
                <select
                  value={settings.aiProvider || 'gemini'}
                  onChange={(e) => {
                    const nextProv = e.target.value as 'gemini' | 'openai';
                    setSettings((p) => ({
                      ...p,
                      aiProvider: nextProv,
                      aiModel: nextProv === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite',
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI (ChatGPT)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">API Key</label>
                <input
                  type="password"
                  value={settings.aiApiKey || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, aiApiKey: e.target.value }))}
                  placeholder={settings.aiProvider === 'openai' ? 'sk-...' : 'AQ... / AIza...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">{isKu ? 'مۆدێل' : 'Model'}</label>
                <select
                  value={
                    settings.aiModel ||
                    (settings.aiProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite')
                  }
                  onChange={(e) => setSettings((p) => ({ ...p, aiModel: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                >
                  {(settings.aiProvider || 'gemini') === 'openai' ? (
                    <>
                      <option value="gpt-4o-mini">gpt-4o-mini (پێشنیارکراو)</option>
                      <option value="gpt-4o">gpt-4o</option>
                      <option value="gpt-4.1-mini">gpt-4.1-mini</option>
                    </>
                  ) : (
                    <>
                      <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (پێشنیارکراو)</option>
                      <option value="gemini-flash-latest">gemini-flash-latest</option>
                      <option value="gemini-3-flash-preview">gemini-3-flash-preview</option>
                      <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <button
              onClick={() => saveSettingsToFirestore(settings)}
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isKu ? 'پاشەکەوتکردن' : 'Save AI Settings'}</span>
            </button>
          </div>

          {/* Recent Logs & Errors */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">
              {isKu ? 'دوایین داواکاری و کێشەکان (Recent AI Logs)' : 'Recent AI Requests & Errors'}
            </h3>
            {aiStats.recentLogs.length === 0 ? (
              <p className="text-xs text-slate-400">
                {isKu ? 'هێشتا هیچ داواکارییەک تۆمار نەکراوە.' : 'No AI requests logged yet.'}
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {aiStats.recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-2xl border border-slate-700/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === 'ok'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {log.status === 'ok' ? (isKu ? 'سەرکەوتوو' : 'OK') : isKu ? 'هەڵە' : 'ERROR'}
                        </span>
                        <span className="font-bold">{log.model}</span>
                        {log.userEmail && <span className="text-slate-400">{log.userEmail}</span>}
                      </div>
                      {log.errorMessage ? (
                        <p className="text-rose-400 text-[11px]">{log.errorMessage}</p>
                      ) : null}
                    </div>
                    <div className="text-slate-400 text-[11px] shrink-0 text-end">
                      <div>
                        {log.totalTokens} tokens ({log.promptTokens} in / {log.completionTokens} out)
                      </div>
                      <div>{new Date(log.createdAt).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: BOT TUTORIALS (SEPARATE FROM SPONSOR) */}
      {subTab === 'bot_tutorials' && (
        <div className="space-y-4">
          {/* Platform Visibility Toggles */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm">
                  {isKu ? 'پیشاندان یان شاردنەوەی ئایکۆنەکانی فێرکاری بۆتەکەم' : 'Bot Tutorial Platform Icons Visibility'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isKu
                    ? 'ئەو پلاتفۆرمانەی ڤیدیۆت تێدا دانەناوە یان ناتەوێ دەربکەون بیکوژێنەرەوە'
                    : 'Hide any platform icon you have not added videos for'}
                </p>
              </div>
              <button
                onClick={async () => {
                  const list = settings.botTutorials || [];
                  const platforms: TutorialItem['platform'][] = ['general', 'tiktok', 'instagram', 'facebook', 'youtube'];
                  const nextMap: Partial<Record<TutorialItem['platform'], boolean>> = {};
                  platforms.forEach((pl) => {
                    nextMap[pl] = list.some((t) => t.platform === pl);
                  });
                  const next = { ...settings, botTutorialPlatforms: nextMap };
                  setSettings(next);
                  await saveSettingsToFirestore(next);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 font-bold text-xs cursor-pointer"
              >
                {isKu ? 'شاردنەوەی ئەوانەی ڤیدیۆیان نییە' : 'Hide Empty Platforms'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'general', label: isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar' },
                  { id: 'tiktok', label: 'TikTok' },
                  { id: 'instagram', label: 'Instagram' },
                  { id: 'facebook', label: 'Facebook' },
                  { id: 'youtube', label: 'YouTube' },
                ] as { id: TutorialItem['platform']; label: string }[]
              ).map((pl) => {
                const isVisible = settings.botTutorialPlatforms?.[pl.id] !== false;
                const count = (settings.botTutorials || []).filter((t) => t.platform === pl.id).length;
                return (
                  <button
                    key={pl.id}
                    onClick={async () => {
                      const next = {
                        ...settings,
                        botTutorialPlatforms: {
                          ...(settings.botTutorialPlatforms || DEFAULT_SETTINGS.botTutorialPlatforms),
                          [pl.id]: !isVisible,
                        },
                      };
                      setSettings(next);
                      await saveSettingsToFirestore(next);
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                      isVisible
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 opacity-70'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{pl.label}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-black/20 text-[10px]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add New Bot Tutorial */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">{isKu ? 'زیادکردنی فێرکاری نوێ بۆ بۆتەکەم' : 'Add New Bot Tutorial'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={isKu ? 'ناونیشان بە کوردی' : 'Title (Kurdish)'}
                value={newTut.titleKu}
                onChange={(e) => setNewTut((p) => ({ ...p, titleKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder="Video URL (YouTube / Link)"
                value={newTut.videoUrl}
                onChange={(e) => setNewTut((p) => ({ ...p, videoUrl: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder={isKu ? 'کورتە باس بە کوردی' : 'Description (Kurdish)'}
                value={newTut.descKu}
                onChange={(e) => setNewTut((p) => ({ ...p, descKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <select
                value={newTut.platform}
                onChange={(e) => setNewTut((p) => ({ ...p, platform: e.target.value as TutorialItem['platform'] }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              >
                <option value="general">{isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar'}</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="youtube">YouTube</option>
              </select>
            </div>
            <button
              onClick={handleAddBotTutorial}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKu ? 'زیادکردنی فێرکاری بۆتەکەم' : 'Add Bot Tutorial'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {(settings.botTutorials || []).map((tut) => (
              <div key={tut.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${cardBg}`}>
                <div>
                  <div className="font-bold text-sm">{tut.titleKu}</div>
                  <div className="text-xs text-slate-400">{tut.platform.toUpperCase()} • {tut.videoUrl}</div>
                </div>
                <button
                  onClick={async () => {
                    const next = {
                      ...settings,
                      botTutorials: (settings.botTutorials || []).filter((x) => x.id !== tut.id),
                    };
                    setSettings(next);
                    await saveSettingsToFirestore(next);
                  }}
                  className="p-2 rounded-xl bg-red-500/15 text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: DASHBOARD / FROSHIAR TUTORIALS */}
      {subTab === 'dashboard_tutorials' && (
        <div className="space-y-4">
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">
              {isKu ? 'زیادکردنی فێرکاری نوێ بۆ سیتینگی فرۆشیار (داشبۆرد)' : 'Add New Froshiar Dashboard Tutorial'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={isKu ? 'ناونیشان بە کوردی' : 'Title (Kurdish)'}
                value={newTut.titleKu}
                onChange={(e) => setNewTut((p) => ({ ...p, titleKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder="Video URL (YouTube / Link)"
                value={newTut.videoUrl}
                onChange={(e) => setNewTut((p) => ({ ...p, videoUrl: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder={isKu ? 'کورتە باس بە کوردی (ئارەزوومەندانە)' : 'Description (Kurdish)'}
                value={newTut.descKu}
                onChange={(e) => setNewTut((p) => ({ ...p, descKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm sm:col-span-2"
              />
            </div>
            <button
              onClick={handleAddDashboardTutorial}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKu ? 'زیادکردنی فێرکاری فرۆشیار' : 'Add Froshiar Tutorial'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {(settings.dashboardTutorials || []).map((tut) => (
              <div key={tut.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${cardBg}`}>
                <div>
                  <div className="font-bold text-sm">{tut.titleKu}</div>
                  {tut.descKu && <div className="text-xs text-slate-400 mt-0.5">{tut.descKu}</div>}
                  <div className="text-[11px] text-amber-400/80 mt-0.5">{tut.videoUrl}</div>
                </div>
                <button
                  onClick={async () => {
                    const next = {
                      ...settings,
                      dashboardTutorials: (settings.dashboardTutorials || []).filter((x) => x.id !== tut.id),
                    };
                    setSettings(next);
                    await saveSettingsToFirestore(next);
                  }}
                  className="p-2 rounded-xl bg-red-500/15 text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: META PARTNER & AUTO-SYNC */}
      {subTab === 'meta_sync' && (
        <div className="space-y-4">
          {/* 1. Partner Business ID */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-black">
                  {isKu ? '١. کۆدی پارتنەری مێتا (Meta Partner Business ID)' : '1. Meta Partner Business ID'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isKu
                    ? 'ئەم کۆدە لەناو ئەپی فرۆشیار (بەشی دروستکردنی سپۆنسەر و فێرکارییەکان) پێشانی کڕیاران دەدرێت تا تۆ بکەن بە پارتنەر.'
                    : 'Shown inside the Froshiar mobile app so clients can add your Business Manager as Partner.'}
                </p>
              </div>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 font-bold">
                {isKu ? 'ڕاستەوخۆ لە ئەپەکە نوێ دەبێتەوە' : 'Live in App'}
              </span>
            </div>
            <input
              type="text"
              dir="ltr"
              value={settings.metaPartnerBusinessId ?? '416069375474086'}
              onChange={(e) => setSettings((p) => ({ ...p, metaPartnerBusinessId: e.target.value }))}
              placeholder="416069375474086"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700/40 bg-transparent text-sm font-mono font-bold"
            />
          </div>

          {/* 2. Ad Account ID & Marketing Token */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-black text-emerald-400">
                  {isKu ? '٢. ڕەبتی هاوکاتکردنی خۆکار (Meta Marketing API Auto-Sync)' : '2. Meta Marketing API Auto-Sync'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isKu
                    ? 'بەم ڕەبتە هەموو ١٥ خولەک جارێک ئامارەکانی ڕیکلام لە مێتاوە خۆکارانە دەچنەوە ئەپی کڕیار بێ ئەوەی هیچ داخڵ بکەیت.'
                    : 'Syncs spend, views, reach, clicks, and messages automatically every 15 minutes.'}
                </p>
              </div>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
                {isKu ? 'خۆکار / هەموو ١٥ خولەک' : 'Auto every 15m'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1.5">
                  {isKu ? 'Meta Ad Account ID' : 'Meta Ad Account ID'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={settings.metaAdAccountId ?? ''}
                  onChange={(e) => setSettings((p) => ({ ...p, metaAdAccountId: e.target.value }))}
                  placeholder="act_123456789012345"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700/40 bg-transparent text-xs font-mono"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {isKu ? 'دەبێت بە act_ دەستپێبکات (نموونە: act_123456789)' : 'Must start with act_'}
                </span>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1.5">
                  {isKu ? 'Meta Marketing Token (System User Token)' : 'Meta Marketing Token (ads_read)'}
                </label>
                <div className="relative">
                  <input
                    type={showMetaToken ? 'text' : 'password'}
                    dir="ltr"
                    value={settings.metaMarketingToken ?? ''}
                    onChange={(e) => setSettings((p) => ({ ...p, metaMarketingToken: e.target.value }))}
                    placeholder="EAA..."
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-700/40 bg-transparent text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMetaToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showMetaToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {isKu ? 'تۆکینی System User کە مۆڵەتی ads_read هەبێت' : 'System User token with ads_read permission'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                disabled={savingSettings}
                onClick={() => saveSettingsToFirestore(settings)}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? (isKu ? 'پاشەکەوت دەکرێت...' : 'Saving...') : (isKu ? 'پاشەکەوتکردنی ڕەبتی مێتا' : 'Save Meta Settings')}</span>
              </button>

              <button
                disabled={syncingMeta}
                onClick={async () => {
                  setSyncingMeta(true);
                  try {
                    const res = await fetch('https://www.froshiar.store/api/sponsor/sync-meta', { method: 'POST' });
                    const json = (await res.json()) as { ok?: boolean; syncedCount?: number; checkedCount?: number; error?: string };
                    if (json.ok) {
                      setMsg(
                        isKu
                          ? `تاقیکردنەوە سەرکەوتوو بوو: ${json.syncedCount ?? 0} کەمپین هاوکات کران (لە کۆی ${json.checkedCount ?? 0}).`
                          : `Synced ${json.syncedCount ?? 0} of ${json.checkedCount ?? 0} active campaigns.`
                      );
                    } else {
                      setMsg(json.error || 'Sync failed');
                    }
                  } catch {
                    setMsg(isKu ? 'هەڵە لە پەیوەندی بە سێرڤەری هاوکاتکردن.' : 'Failed to reach sync server.');
                  } finally {
                    setSyncingMeta(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {syncingMeta ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                <span>{isKu ? 'تاقیکردنەوە و هاوکاتکردنی ئێستا' : 'Test & Sync Now'}</span>
              </button>
            </div>
          </div>

          {/* 3. Step-by-Step Guide */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="text-sm font-black text-amber-400">
              {isKu ? 'فێرکاریی هەنگاو بە هەنگاو — چۆن ئەمانە بهێنم؟' : 'Step-by-Step Setup Guide'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed">
              <div className="p-3.5 rounded-2xl border border-slate-700/40 space-y-1.5">
                <span className="font-black text-amber-400 block">
                  {isKu ? 'هەنگاوی ١: هێنانی Ad Account ID' : 'Step 1: Get Ad Account ID'}
                </span>
                <p className="text-slate-300">
                  {isKu
                    ? 'بچۆ بۆ business.facebook.com ← Business Settings ← Accounts ← Ad Accounts. ژمارەی ئەکاونتەکە کۆپی بکە و وشەی act_ لە پێشی بنووسە (بۆ نموونە: act_123456789).'
                    : 'Go to business.facebook.com → Business Settings → Accounts → Ad Accounts, copy the numeric ID, and prefix it with act_.'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl border border-slate-700/40 space-y-1.5">
                <span className="font-black text-emerald-400 block">
                  {isKu ? 'هەنگاوی ٢: دروستکردنی System User Token' : 'Step 2: Create System User Token'}
                </span>
                <p className="text-slate-300">
                  {isKu
                    ? 'لە Business Settings ← Users ← System Users یەکێک دروست بکە (Admin)، دواتر Assign Assets بکە و Ad Accountـەکەت هەڵبژێرە، پاشان Generate New Token بکە بە مۆڵەتی ads_read و کۆپیی بکە.'
                    : 'In Business Settings → Users → System Users, create an Admin user, Assign Assets (your Ad Account), then Generate New Token with ads_read.'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl border border-slate-700/40 space-y-1.5">
                <span className="font-black text-sky-400 block">
                  {isKu ? 'هەنگاوی ٣: بەستنەوەی هەر کەمپینێک' : 'Step 3: Link Each Campaign'}
                </span>
                <p className="text-slate-300">
                  {isKu
                    ? 'کاتێک کەمپین لە مێتا دروست دەکەیت و لە ئەدمین پانێڵ دەیکەیت بە active، یان IDـی کەمپینە فرۆشیارییەکە بخە ناو ناوی کەمپینەکە لە مێتا، یان Meta Campaign ID لەسەر کارتەکە دابنێ.'
                    : 'Include the Froshiar Campaign ID in your Meta campaign name or paste the Meta Campaign ID on the campaign card and set status to active.'}
                </p>
              </div>
            </div>
          </div>

          {/* 4. Do's and Don'ts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 rounded-3xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
              <h4 className="text-sm font-black text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isKu ? 'چی بکەم؟ (ڕێنمایی دروست)' : 'What to Do'}</span>
              </h4>
              <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside leading-relaxed">
                <li>{isKu ? 'تەنها System User Token بەکاربهێنە چونکە قەت بەسەرناچێت (Never Expires).' : 'Use a System User Token so it never expires.'}</li>
                <li>{isKu ? 'دڵنیابە System Userـەکە دەسەڵاتی Ad Accountـەکەی پێدراوە لە Assign Assets.' : 'Make sure the Ad Account is assigned to the System User.'}</li>
                <li>{isKu ? 'هەمیشە act_ لە پێش ژمارەی Ad Account دابنێ.' : 'Always prefix Ad Account ID with act_.'}</li>
                <li>{isKu ? 'دوای پاشەکەوتکردن کلیک لە «تاقیکردنەوە و هاوکاتکردنی ئێستا» بکە بۆ دڵنیابوون.' : 'Click Test & Sync Now after saving to verify connection.'}</li>
              </ul>
            </div>

            <div className="p-4 sm:p-5 rounded-3xl border border-red-500/30 bg-red-500/5 space-y-2">
              <h4 className="text-sm font-black text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>{isKu ? 'چی نەکەم؟ (هەڵە باوەکان)' : 'What NOT to Do'}</span>
              </h4>
              <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside leading-relaxed">
                <li>{isKu ? 'تۆکینی کاتی Graph API Explorer دامەنێ؛ دوای ١ کاتژمێر کارناکات.' : 'Do not use short-lived Graph API Explorer tokens (they expire in 1 hour).'}</li>
                <li>{isKu ? 'تەنها ژمارە بێ act_ دامەنێ لە خانەی Ad Account ID.' : 'Do not omit the act_ prefix in Ad Account ID.'}</li>
                <li>{isKu ? 'تۆکینی Meta Marketing Token لەگەڵ کەسی تر هاوبەش مەکە.' : 'Never share your Meta Marketing Token publicly.'}</li>
                <li>{isKu ? 'کەمپین مەهێڵەرەوە لەسەر pending ئەگەر ڕیکلامەکە دەستیپێکردووە (بیکە active تا هاوکات بکرێت).' : 'Do not leave live ads on pending; set status to active so auto-sync runs.'}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TUTORIALS */}
      {subTab === 'tutorials' && (
        <div className="space-y-4">
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">{isKu ? 'زیادکردنی فێرکاری نوێ' : 'Add New Tutorial'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={isKu ? 'ناونیشان بە کوردی' : 'Title (Kurdish)'}
                value={newTut.titleKu}
                onChange={(e) => setNewTut((p) => ({ ...p, titleKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder="Video URL (YouTube / Link)"
                value={newTut.videoUrl}
                onChange={(e) => setNewTut((p) => ({ ...p, videoUrl: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder={isKu ? 'کورتە باس بە کوردی' : 'Description (Kurdish)'}
                value={newTut.descKu}
                onChange={(e) => setNewTut((p) => ({ ...p, descKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <select
                value={newTut.platform}
                onChange={(e) => setNewTut((p) => ({ ...p, platform: e.target.value as TutorialItem['platform'] }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              >
                <option value="general">{isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar'}</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="youtube">YouTube</option>
              </select>
            </div>
            <button
              onClick={handleAddTutorial}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKu ? 'زیادکردنی فێرکاری' : 'Add Tutorial'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {settings.tutorials.map((tut) => (
              <div key={tut.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${cardBg}`}>
                <div>
                  <div className="font-bold text-sm">{tut.titleKu}</div>
                  <div className="text-xs text-slate-400">{tut.platform.toUpperCase()} • {tut.videoUrl}</div>
                </div>
                <button
                  onClick={async () => {
                    const next = { ...settings, tutorials: settings.tutorials.filter((x) => x.id !== tut.id) };
                    setSettings(next);
                    await saveSettingsToFirestore(next);
                  }}
                  className="p-2 rounded-xl bg-red-500/15 text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: BOT TUTORIALS (SEPARATE FROM SPONSOR) */}
      {subTab === 'bot_tutorials' && (
        <div className="space-y-4">
          {/* Platform Visibility Toggles */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm">
                  {isKu ? 'پیشاندان یان شاردنەوەی ئایکۆنەکانی فێرکاری بۆتەکەم' : 'Bot Tutorial Platform Icons Visibility'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isKu
                    ? 'ئەو پلاتفۆرمانەی ڤیدیۆت تێدا دانەناوە یان ناتەوێ دەربکەون بیکوژێنەرەوە'
                    : 'Hide any platform icon you have not added videos for'}
                </p>
              </div>
              <button
                onClick={async () => {
                  const list = settings.botTutorials || [];
                  const platforms: TutorialItem['platform'][] = ['general', 'tiktok', 'instagram', 'facebook', 'youtube'];
                  const nextMap: Partial<Record<TutorialItem['platform'], boolean>> = {};
                  platforms.forEach((pl) => {
                    nextMap[pl] = list.some((t) => t.platform === pl);
                  });
                  const next = { ...settings, botTutorialPlatforms: nextMap };
                  setSettings(next);
                  await saveSettingsToFirestore(next);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 font-bold text-xs cursor-pointer"
              >
                {isKu ? 'شاردنەوەی ئەوانەی ڤیدیۆیان نییە' : 'Hide Empty Platforms'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'general', label: isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar' },
                  { id: 'tiktok', label: 'TikTok' },
                  { id: 'instagram', label: 'Instagram' },
                  { id: 'facebook', label: 'Facebook' },
                  { id: 'youtube', label: 'YouTube' },
                ] as { id: TutorialItem['platform']; label: string }[]
              ).map((pl) => {
                const isVisible = settings.botTutorialPlatforms?.[pl.id] !== false;
                const count = (settings.botTutorials || []).filter((t) => t.platform === pl.id).length;
                return (
                  <button
                    key={pl.id}
                    onClick={async () => {
                      const next = {
                        ...settings,
                        botTutorialPlatforms: {
                          ...(settings.botTutorialPlatforms || DEFAULT_SETTINGS.botTutorialPlatforms),
                          [pl.id]: !isVisible,
                        },
                      };
                      setSettings(next);
                      await saveSettingsToFirestore(next);
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                      isVisible
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 opacity-70'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{pl.label}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-black/20 text-[10px]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add New Bot Tutorial */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">{isKu ? 'زیادکردنی فێرکاری نوێ بۆ بۆتەکەم' : 'Add New Bot Tutorial'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={isKu ? 'ناونیشان بە کوردی' : 'Title (Kurdish)'}
                value={newTut.titleKu}
                onChange={(e) => setNewTut((p) => ({ ...p, titleKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder="Video URL (YouTube / Link)"
                value={newTut.videoUrl}
                onChange={(e) => setNewTut((p) => ({ ...p, videoUrl: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder={isKu ? 'کورتە باس بە کوردی' : 'Description (Kurdish)'}
                value={newTut.descKu}
                onChange={(e) => setNewTut((p) => ({ ...p, descKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <select
                value={newTut.platform}
                onChange={(e) => setNewTut((p) => ({ ...p, platform: e.target.value as TutorialItem['platform'] }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              >
                <option value="general">{isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar'}</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="youtube">YouTube</option>
              </select>
            </div>
            <button
              onClick={handleAddBotTutorial}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKu ? 'زیادکردنی فێرکاری بۆتەکەم' : 'Add Bot Tutorial'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {(settings.botTutorials || []).map((tut) => (
              <div key={tut.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${cardBg}`}>
                <div>
                  <div className="font-bold text-sm">{tut.titleKu}</div>
                  <div className="text-xs text-slate-400">{tut.platform.toUpperCase()} • {tut.videoUrl}</div>
                </div>
                <button
                  onClick={async () => {
                    const next = {
                      ...settings,
                      botTutorials: (settings.botTutorials || []).filter((x) => x.id !== tut.id),
                    };
                    setSettings(next);
                    await saveSettingsToFirestore(next);
                  }}
                  className="p-2 rounded-xl bg-red-500/15 text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: SOCIAL OAUTH & API KEYS */}
      {subTab === 'bot_oauth' && (
        <div className="space-y-4">
          {/* Meta (Instagram & Facebook) */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm">Instagram & Facebook (Meta Graph API)</h3>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                  settings.botOAuthConfig?.metaAppId && settings.botOAuthConfig?.metaAppSecret
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-slate-700/40 text-slate-400'
                }`}
              >
                {settings.botOAuthConfig?.metaAppId && settings.botOAuthConfig?.metaAppSecret
                  ? isKu ? 'کلیل دانراوە' : 'Configured'
                  : isKu ? 'کلیل دانەنراوە' : 'Not Configured'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/40 text-xs font-mono space-y-1">
              <div className="text-slate-400">Redirect URIs:</div>
              <div className="text-amber-400 select-all">https://www.froshiar.store/api/bot/oauth/instagram/callback</div>
              <div className="text-amber-400 select-all">https://www.froshiar.store/api/bot/oauth/facebook/callback</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Meta App ID</label>
                <input
                  type="text"
                  placeholder="123456789012345"
                  value={settings.botOAuthConfig?.metaAppId || ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      botOAuthConfig: { ...(p.botOAuthConfig || {}), metaAppId: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Meta App Secret</label>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={settings.botOAuthConfig?.metaAppSecret || ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      botOAuthConfig: { ...(p.botOAuthConfig || {}), metaAppSecret: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
            </div>
          </div>

          {/* TikTok */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm">TikTok (Content Posting API)</h3>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                  settings.botOAuthConfig?.tiktokClientKey && settings.botOAuthConfig?.tiktokClientSecret
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-slate-700/40 text-slate-400'
                }`}
              >
                {settings.botOAuthConfig?.tiktokClientKey && settings.botOAuthConfig?.tiktokClientSecret
                  ? isKu ? 'کلیل دانراوە' : 'Configured'
                  : isKu ? 'کلیل دانەنراوە' : 'Not Configured'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/40 text-xs font-mono space-y-1">
              <div className="text-slate-400">Redirect URI:</div>
              <div className="text-amber-400 select-all">https://www.froshiar.store/api/bot/oauth/tiktok/callback</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">TikTok Client Key</label>
                <input
                  type="text"
                  placeholder="aw..."
                  value={settings.botOAuthConfig?.tiktokClientKey || ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      botOAuthConfig: { ...(p.botOAuthConfig || {}), tiktokClientKey: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">TikTok Client Secret</label>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={settings.botOAuthConfig?.tiktokClientSecret || ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      botOAuthConfig: { ...(p.botOAuthConfig || {}), tiktokClientSecret: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
            </div>
          </div>

          {/* YouTube */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm">YouTube (Google OAuth 2.0 / Data API v3)</h3>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                  settings.botOAuthConfig?.youtubeClientId && settings.botOAuthConfig?.youtubeClientSecret
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-slate-700/40 text-slate-400'
                }`}
              >
                {settings.botOAuthConfig?.youtubeClientId && settings.botOAuthConfig?.youtubeClientSecret
                  ? isKu ? 'کلیل دانراوە' : 'Configured'
                  : isKu ? 'کلیل دانەنراوە' : 'Not Configured'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/40 text-xs font-mono space-y-1">
              <div className="text-slate-400">Redirect URI:</div>
              <div className="text-amber-400 select-all">https://www.froshiar.store/api/bot/oauth/youtube/callback</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Google Client ID</label>
                <input
                  type="text"
                  placeholder="...apps.googleusercontent.com"
                  value={settings.botOAuthConfig?.youtubeClientId || ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      botOAuthConfig: { ...(p.botOAuthConfig || {}), youtubeClientId: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Google Client Secret</label>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={settings.botOAuthConfig?.youtubeClientSecret || ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      botOAuthConfig: { ...(p.botOAuthConfig || {}), youtubeClientSecret: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
                />
              </div>
            </div>
          </div>

          <button
            onClick={() => saveSettingsToFirestore(settings)}
            disabled={savingSettings}
            className="px-5 py-2.5 rounded-2xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer"
          >
            {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isKu ? 'پاشەکەوتکردنی کلیلەکان' : 'Save OAuth Keys'}</span>
          </button>
        </div>
      )}

      {/* Screenshot Preview Modal */}
      {/* Campaign Full Details Table Modal */}
      {detailsCmp && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailsCmp(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl border shadow-2xl p-5 sm:p-6 space-y-4 ${
              isDarkMode ? 'bg-[#10182B] border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-700/30 pb-3">
              <div>
                <h3 className="text-base font-black text-amber-400">
                  {isKu ? 'خشتەی زانیاری تەواوی داواکاری سپۆنسەر' : 'Sponsor Campaign Full Details'}
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">#{detailsCmp.id}</p>
              </div>
              <button
                onClick={() => setDetailsCmp(null)}
                className="p-2 rounded-xl bg-slate-800/60 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-700/40">
              <table className="w-full text-xs sm:text-sm">
                <tbody className="divide-y divide-slate-700/30">
                  {[
                    { label: isKu ? 'ئیمەیڵ' : 'Email', value: detailsCmp.email },
                    { label: isKu ? 'ناوی بازرگانی' : 'Business Name', value: detailsCmp.businessName || '—' },
                    { label: isKu ? 'پلاتفۆرم' : 'Platform', value: detailsCmp.platform.toUpperCase() },
                    { label: isKu ? 'ئامانجی سپۆنسەر' : 'Objective', value: detailsCmp.objective },
                    ...(detailsCmp.messageChannel
                      ? [{ label: isKu ? 'کەناڵی نامە' : 'Message Channel', value: detailsCmp.messageChannel }]
                      : []),
                    { label: isKu ? 'شارەکان' : 'Target Cities', value: detailsCmp.targetCities.join('، ') || '—' },
                    { label: isKu ? 'تەمەن' : 'Age Range', value: detailsCmp.ageRange || '—' },
                    { label: isKu ? 'ڕەگەز' : 'Gender', value: detailsCmp.gender || '—' },
                    { label: isKu ? 'ماوە' : 'Duration', value: `${detailsCmp.durationDays} ${isKu ? 'ڕۆژ' : 'days'}` },
                    { label: isKu ? 'بودجەی ڕیکلام' : 'Budget', value: `$${detailsCmp.budgetUSD.toFixed(2)}` },
                    { label: isKu ? 'کرێی خزمەتگوزاری' : 'Service Fee', value: `$${detailsCmp.feeUSD.toFixed(2)}` },
                    { label: isKu ? 'کۆی گشتی' : 'Total', value: `$${detailsCmp.totalUSD.toFixed(2)}` },
                    { label: isKu ? 'کۆدی سپارک / پارتنەر' : 'Spark / Partnership Code', value: detailsCmp.sparkCode || '—', copy: detailsCmp.sparkCode },
                    { label: isKu ? 'لینکی پۆست' : 'Post URL', value: detailsCmp.postUrl, link: detailsCmp.postUrl, copy: detailsCmp.postUrl },
                    { label: isKu ? 'تێبینیی کڕیار' : 'Client Notes', value: detailsCmp.notes || '—' },
                    { label: isKu ? 'دۆخ' : 'Status', value: detailsCmp.status.toUpperCase() },
                    {
                      label: isKu ? 'کاتی ناردن' : 'Submitted At',
                      value: detailsCmp.createdAt ? new Date(detailsCmp.createdAt).toLocaleString() : '—',
                    },
                  ].map((row, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-slate-800/20' : ''}>
                      <td className="px-3.5 py-2.5 font-bold text-slate-400 w-40 sm:w-48 align-top">{row.label}</td>
                      <td className="px-3.5 py-2.5 font-semibold break-all">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          {row.link ? (
                            <a href={row.link} target="_blank" rel="noreferrer" className="text-sky-400 underline flex items-center gap-1">
                              <span>{row.value}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span>{row.value}</span>
                          )}
                          {row.copy && (
                            <button
                              onClick={() => {
                                navigator.clipboard?.writeText(row.copy!);
                                setMsg(isKu ? 'کۆپی کرا.' : 'Copied.');
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-700/40 hover:bg-slate-700/70 text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {previewImg && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPreviewImg(null)}>
          <div className="relative max-w-lg w-full bg-slate-900 rounded-2xl p-3" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setPreviewImg(null)} className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <img src={previewImg} alt="Receipt Proof" className="w-full max-h-[75vh] object-contain rounded-xl" />
          </div>
        </div>
      )}


      {/* TAB 5: BOT TUTORIALS (SEPARATE FROM SPONSOR) */}
      {subTab === 'bot_tutorials' && (
        <div className="space-y-4">
          {/* Platform Visibility Toggles */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm">
                  {isKu ? 'پیشاندان یان شاردنەوەی ئایکۆنەکانی فێرکاری بۆتەکەم' : 'Bot Tutorial Platform Icons Visibility'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isKu
                    ? 'ئەو پلاتفۆرمانەی ڤیدیۆت تێدا دانەناوە یان ناتەوێ دەربکەون بیکوژێنەرەوە'
                    : 'Hide any platform icon you have not added videos for'}
                </p>
              </div>
              <button
                onClick={async () => {
                  const list = settings.botTutorials || [];
                  const platforms: TutorialItem['platform'][] = ['general', 'tiktok', 'instagram', 'facebook', 'youtube'];
                  const nextMap: Partial<Record<TutorialItem['platform'], boolean>> = {};
                  platforms.forEach((pl) => {
                    nextMap[pl] = list.some((t) => t.platform === pl);
                  });
                  const next = { ...settings, botTutorialPlatforms: nextMap };
                  setSettings(next);
                  await saveSettingsToFirestore(next);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 font-bold text-xs cursor-pointer"
              >
                {isKu ? 'شاردنەوەی ئەوانەی ڤیدیۆیان نییە' : 'Hide Empty Platforms'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'general', label: isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar' },
                  { id: 'tiktok', label: 'TikTok' },
                  { id: 'instagram', label: 'Instagram' },
                  { id: 'facebook', label: 'Facebook' },
                  { id: 'youtube', label: 'YouTube' },
                ] as { id: TutorialItem['platform']; label: string }[]
              ).map((pl) => {
                const isVisible = settings.botTutorialPlatforms?.[pl.id] !== false;
                const count = (settings.botTutorials || []).filter((t) => t.platform === pl.id).length;
                return (
                  <button
                    key={pl.id}
                    onClick={async () => {
                      const next = {
                        ...settings,
                        botTutorialPlatforms: {
                          ...(settings.botTutorialPlatforms || DEFAULT_SETTINGS.botTutorialPlatforms),
                          [pl.id]: !isVisible,
                        },
                      };
                      setSettings(next);
                      await saveSettingsToFirestore(next);
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                      isVisible
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 opacity-70'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{pl.label}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-black/20 text-[10px]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add New Bot Tutorial */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBg}`}>
            <h3 className="font-bold text-sm">{isKu ? 'زیادکردنی فێرکاری نوێ بۆ بۆتەکەم' : 'Add New Bot Tutorial'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={isKu ? 'ناونیشان بە کوردی' : 'Title (Kurdish)'}
                value={newTut.titleKu}
                onChange={(e) => setNewTut((p) => ({ ...p, titleKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder="Video URL (YouTube / Link)"
                value={newTut.videoUrl}
                onChange={(e) => setNewTut((p) => ({ ...p, videoUrl: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <input
                type="text"
                placeholder={isKu ? 'کورتە باس بە کوردی' : 'Description (Kurdish)'}
                value={newTut.descKu}
                onChange={(e) => setNewTut((p) => ({ ...p, descKu: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              />
              <select
                value={newTut.platform}
                onChange={(e) => setNewTut((p) => ({ ...p, platform: e.target.value as TutorialItem['platform'] }))}
                className="px-3 py-2 rounded-xl border border-slate-700/40 bg-transparent text-sm"
              >
                <option value="general">{isKu ? 'فرۆشیار (Froshiar)' : 'Froshiar'}</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="youtube">YouTube</option>
              </select>
            </div>
            <button
              onClick={handleAddBotTutorial}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKu ? 'زیادکردنی فێرکاری بۆتەکەم' : 'Add Bot Tutorial'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {(settings.botTutorials || []).map((tut) => (
              <div key={tut.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${cardBg}`}>
                <div>
                  <div className="font-bold text-sm">{tut.titleKu}</div>
                  <div className="text-xs text-slate-400">{tut.platform.toUpperCase()} • {tut.videoUrl}</div>
                </div>
                <button
                  onClick={async () => {
                    const next = {
                      ...settings,
                      botTutorials: (settings.botTutorials || []).filter((x) => x.id !== tut.id),
                    };
                    setSettings(next);
                    await saveSettingsToFirestore(next);
                  }}
                  className="p-2 rounded-xl bg-red-500/15 text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
