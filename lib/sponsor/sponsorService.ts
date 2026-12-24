import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getFirebaseFirestore,
  doc,
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  runTransaction,
} from '@/lib/firebase';
import type {
  PaymentMethodId,
  SponsorCampaign,
  SponsorMessageChannel,
  SponsorObjective,
  SponsorPlatform,
  SponsorSettings,
  SponsorTopUp,
  SponsorWallet,
} from './types';

const SETTINGS_CACHE_KEY = '@froshiar_sponsor_settings';
const WALLET_CACHE_PREFIX = '@froshiar_sponsor_wallet_';

export const DEFAULT_SPONSOR_SETTINGS: SponsorSettings = {
  enabledIOS: true,
  enabledAndroid: true,
  commissionPercent: 10,
  minFeeUSD: 3,
  minBudgetUSD: 10,
  exchangeRateIQD: 1310,
  metaPartnerBusinessId: '416069375474086',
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
      instructionsEn: 'Send the amount to this Qi Card / account or QR code, then upload the screenshot.',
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
};

export function cleanEmailDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
}

export function getSponsorFeePercent(budgetUSD: number): number {
  if (!Number.isFinite(budgetUSD) || budgetUSD <= 0) return 25;
  return budgetUSD >= 50 ? 20 : 25;
}

export function calculateSponsorFee(budgetUSD: number, _settings?: SponsorSettings): number {
  if (!Number.isFinite(budgetUSD) || budgetUSD <= 0) return 0;
  // $2.5 per $10 (25%) below $50; automatic discount to 20% at $50+ ($10 for $50, $20 for $100)
  const pct = getSponsorFeePercent(budgetUSD);
  return Number(((budgetUSD * pct) / 100).toFixed(2));
}

export function mergeSponsorSettings(raw?: Partial<SponsorSettings> | null): SponsorSettings {
  if (!raw) return DEFAULT_SPONSOR_SETTINGS;
  return {
    enabledIOS: raw.enabledIOS !== false,
    enabledAndroid: raw.enabledAndroid !== false,
    commissionPercent: typeof raw.commissionPercent === 'number' ? raw.commissionPercent : DEFAULT_SPONSOR_SETTINGS.commissionPercent,
    minFeeUSD: typeof raw.minFeeUSD === 'number' ? raw.minFeeUSD : DEFAULT_SPONSOR_SETTINGS.minFeeUSD,
    minBudgetUSD: typeof raw.minBudgetUSD === 'number' ? raw.minBudgetUSD : DEFAULT_SPONSOR_SETTINGS.minBudgetUSD,
    exchangeRateIQD: typeof raw.exchangeRateIQD === 'number' && raw.exchangeRateIQD > 0 ? raw.exchangeRateIQD : DEFAULT_SPONSOR_SETTINGS.exchangeRateIQD,
    aiProvider: raw.aiProvider === 'openai' ? 'openai' : 'gemini',
    aiApiKey: typeof raw.aiApiKey === 'string' ? raw.aiApiKey.trim() : '',
    aiModel: typeof raw.aiModel === 'string' ? raw.aiModel.trim() : '',
    globalTopUpNote:
      typeof raw.globalTopUpNote === 'string'
        ? raw.globalTopUpNote
        : 'تکایە دڵنیا بەرەوە لە ناردنی ژمارەکە و داواکارییەکەت.',
    metaPartnerBusinessId:
      typeof raw.metaPartnerBusinessId === 'string' && raw.metaPartnerBusinessId.trim()
        ? raw.metaPartnerBusinessId.trim()
        : DEFAULT_SPONSOR_SETTINGS.metaPartnerBusinessId,
    paymentMethods: {
      fib: { ...DEFAULT_SPONSOR_SETTINGS.paymentMethods.fib, ...(raw.paymentMethods?.fib || {}) },
      qi: { ...DEFAULT_SPONSOR_SETTINGS.paymentMethods.qi, ...(raw.paymentMethods?.qi || {}) },
      fastpay: { ...DEFAULT_SPONSOR_SETTINGS.paymentMethods.fastpay, ...(raw.paymentMethods?.fastpay || {}) },
      asiapay: { ...DEFAULT_SPONSOR_SETTINGS.paymentMethods.asiapay, ...(raw.paymentMethods?.asiapay || {}) },
    },
    tutorials: Array.isArray(raw.tutorials) ? raw.tutorials : [],
    botTutorials: Array.isArray(raw.botTutorials) ? raw.botTutorials : [],
    dashboardTutorials: Array.isArray(raw.dashboardTutorials) ? raw.dashboardTutorials : [],
    botTutorialPlatforms: {
      ...DEFAULT_SPONSOR_SETTINGS.botTutorialPlatforms,
      ...(raw.botTutorialPlatforms || {}),
    },
    updatedAt: raw.updatedAt,
  };
}

export function subscribeSponsorSettings(onUpdate: (settings: SponsorSettings) => void): () => void {
  AsyncStorage.getItem(SETTINGS_CACHE_KEY)
    .then((raw) => {
      if (raw) {
        try {
          onUpdate(mergeSponsorSettings(JSON.parse(raw)));
        } catch {}
      }
    })
    .catch(() => {});

  try {
    const db = getFirebaseFirestore();
    return onSnapshot(
      doc(db, 'app_config', 'sponsor_settings'),
      (snap) => {
        const merged = snap.exists()
          ? mergeSponsorSettings(snap.data() as Partial<SponsorSettings>)
          : DEFAULT_SPONSOR_SETTINGS;
        onUpdate(merged);
        AsyncStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(merged)).catch(() => {});
      },
      (err) => {
        console.warn('[Sponsor] settings snapshot error:', err);
      }
    );
  } catch (err) {
    console.warn('[Sponsor] settings subscribe error:', err);
    return () => {};
  }
}

export function subscribeSponsorWallet(email: string, onUpdate: (wallet: SponsorWallet) => void): () => void {
  const cleanEmail = email.trim().toLowerCase();
  const docId = cleanEmailDocId(cleanEmail);
  const emptyWallet: SponsorWallet = {
    email: cleanEmail,
    balanceIQD: 0,
    balanceUSD: 0,
    totalTopUpIQD: 0,
    totalTopUpUSD: 0,
    totalSpentIQD: 0,
    totalSpentUSD: 0,
    updatedAt: new Date().toISOString(),
  };

  AsyncStorage.getItem(WALLET_CACHE_PREFIX + docId)
    .then((raw) => {
      if (raw) {
        try {
          onUpdate(JSON.parse(raw));
        } catch {}
      }
    })
    .catch(() => {});

  try {
    const db = getFirebaseFirestore();
    return onSnapshot(
      doc(db, 'sponsor_wallets', docId),
      (snap) => {
        const d = snap.data();
        const balUSD = Number(d?.balanceUSD ?? 0);
        const balIQD = typeof d?.balanceIQD === 'number' ? d.balanceIQD : Math.round(balUSD * DEFAULT_SPONSOR_SETTINGS.exchangeRateIQD);
        const topUSD = Number(d?.totalTopUpUSD ?? 0);
        const topIQD = typeof d?.totalTopUpIQD === 'number' ? d.totalTopUpIQD : Math.round(topUSD * DEFAULT_SPONSOR_SETTINGS.exchangeRateIQD);
        const spUSD = Number(d?.totalSpentUSD ?? 0);
        const spIQD = typeof d?.totalSpentIQD === 'number' ? d.totalSpentIQD : Math.round(spUSD * DEFAULT_SPONSOR_SETTINGS.exchangeRateIQD);
        const wallet: SponsorWallet = snap.exists()
          ? {
              email: cleanEmail,
              balanceIQD: balIQD,
              balanceUSD: balUSD,
              totalTopUpIQD: topIQD,
              totalTopUpUSD: topUSD,
              totalSpentIQD: spIQD,
              totalSpentUSD: spUSD,
              updatedAt: d?.updatedAt || new Date().toISOString(),
            }
          : emptyWallet;
        onUpdate(wallet);
        AsyncStorage.setItem(WALLET_CACHE_PREFIX + docId, JSON.stringify(wallet)).catch(() => {});
      },
      (err) => {
        console.warn('[Sponsor] wallet snapshot error:', err);
      }
    );
  } catch {
    return () => {};
  }
}

export function subscribeUserTopUps(email: string, onUpdate: (items: SponsorTopUp[]) => void): () => void {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const db = getFirebaseFirestore();
    const q = query(collection(db, 'sponsor_topups'), where('email', '==', cleanEmail));
    return onSnapshot(
      q,
      (snap) => {
        const items: SponsorTopUp[] = [];
        snap.forEach((d) => {
          items.push({ id: d.id, ...(d.data() as Omit<SponsorTopUp, 'id'>) });
        });
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        onUpdate(items);
      },
      (err) => {
        console.warn('[Sponsor] topups snapshot error:', err);
      }
    );
  } catch {
    return () => {};
  }
}

export function subscribeUserCampaigns(email: string, onUpdate: (items: SponsorCampaign[]) => void): () => void {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const db = getFirebaseFirestore();
    const q = query(collection(db, 'sponsor_campaigns'), where('email', '==', cleanEmail));
    return onSnapshot(
      q,
      (snap) => {
        const items: SponsorCampaign[] = [];
        snap.forEach((d) => {
          const data = d.data() as Omit<SponsorCampaign, 'id'>;
          items.push({
            id: d.id,
            ...data,
            metrics: {
              spent: Number(data.metrics?.spent ?? 0),
              reach: Number(data.metrics?.reach ?? 0),
              views: Number(data.metrics?.views ?? 0),
              clicks: Number(data.metrics?.clicks ?? 0),
              messages: Number(data.metrics?.messages ?? 0),
            },
          });
        });
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        onUpdate(items);
      },
      (err) => {
        console.warn('[Sponsor] campaigns snapshot error:', err);
      }
    );
  } catch {
    return () => {};
  }
}

export async function submitTopUpRequest(params: {
  email: string;
  displayName?: string;
  businessName?: string;
  amountIQD: number;
  amountUSD: number;
  method: PaymentMethodId;
  screenshotUrl: string;
}): Promise<string> {
  const db = getFirebaseFirestore();
  const id = `topup_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = new Date().toISOString();
  const payload: Omit<SponsorTopUp, 'id'> = {
    email: params.email.trim().toLowerCase(),
    displayName: params.displayName || '',
    businessName: params.businessName || '',
    amountIQD: params.amountIQD,
    amountUSD: Number(params.amountUSD.toFixed(2)),
    method: params.method,
    screenshotUrl: params.screenshotUrl,
    status: 'pending',
    createdAt,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/managerx-bac3a/databases/(default)/documents/sponsor_topups/${id}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          fields: {
            email: { stringValue: payload.email },
            displayName: { stringValue: payload.displayName || '' },
            businessName: { stringValue: payload.businessName || '' },
            amountIQD: { integerValue: String(Math.round(payload.amountIQD)) },
            amountUSD: { doubleValue: payload.amountUSD },
            method: { stringValue: payload.method },
            screenshotUrl: { stringValue: payload.screenshotUrl },
            status: { stringValue: 'pending' },
            createdAt: { stringValue: createdAt },
          },
        }),
      }
    );
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`REST_${res.status}: ${text}`);
    }
    return id;
  } catch (restErr) {
    console.warn('[Sponsor] REST top-up failed, trying SDK setDoc:', restErr);
    await setDoc(doc(db, 'sponsor_topups', id), payload);
    return id;
  } finally {
    clearTimeout(timer);
  }
}

export async function submitSponsorCampaign(params: {
  email: string;
  businessName?: string;
  platform: SponsorPlatform;
  objective: SponsorObjective;
  messageChannel?: SponsorMessageChannel;
  postUrl: string;
  sparkCode?: string;
  targetCities: string[];
  ageRange: string;
  gender: 'all' | 'male' | 'female';
  notes?: string;
  budgetUSD: number;
  feeUSD: number;
  exchangeRateIQD?: number;
  durationDays: number;
}): Promise<string> {
  const db = getFirebaseFirestore();
  const cleanEmail = params.email.trim().toLowerCase();
  const walletId = cleanEmailDocId(cleanEmail);
  let campaignId = '';
  const rate = params.exchangeRateIQD && params.exchangeRateIQD > 0 ? params.exchangeRateIQD : DEFAULT_SPONSOR_SETTINGS.exchangeRateIQD;
  const totalUSD = Number((params.budgetUSD + params.feeUSD).toFixed(2));
  const totalIQD = Math.round(totalUSD * rate);
  const nowIso = new Date().toISOString();

  await runTransaction(db, async (tx) => {
    const walletRef = doc(db, 'sponsor_wallets', walletId);
    const walletSnap = await tx.get(walletRef);
    const d = walletSnap.exists() ? walletSnap.data() : null;
    const curBalUSD = d ? Number(d.balanceUSD ?? 0) : 0;
    const curBalIQD = d && typeof d.balanceIQD === 'number' ? d.balanceIQD : Math.round(curBalUSD * rate);
    const curTopUpUSD = d ? Number(d.totalTopUpUSD ?? 0) : 0;
    const curTopUpIQD = d && typeof d.totalTopUpIQD === 'number' ? d.totalTopUpIQD : Math.round(curTopUpUSD * rate);
    const curSpentUSD = d ? Number(d.totalSpentUSD ?? 0) : 0;
    const curSpentIQD = d && typeof d.totalSpentIQD === 'number' ? d.totalSpentIQD : Math.round(curSpentUSD * rate);

    if (curBalIQD < totalIQD) {
      throw new Error('INSUFFICIENT_BALANCE');
    }

    // Generate unique 4-digit random code (fallback to 5 digits if crowded)
    let pickedId = '';
    for (let i = 0; i < 6; i++) {
      const candidate = String(Math.floor(1000 + Math.random() * 9000));
      const snap = await tx.get(doc(db, 'sponsor_campaigns', candidate));
      if (!snap.exists()) {
        pickedId = candidate;
        break;
      }
    }
    if (!pickedId) {
      for (let i = 0; i < 6; i++) {
        const candidate = String(Math.floor(10000 + Math.random() * 90000));
        const snap = await tx.get(doc(db, 'sponsor_campaigns', candidate));
        if (!snap.exists()) {
          pickedId = candidate;
          break;
        }
      }
    }
    campaignId = pickedId || String(Math.floor(10000 + Math.random() * 90000));

    const nextBalanceIQD = Math.max(0, curBalIQD - totalIQD);
    const nextBalanceUSD = Number((nextBalanceIQD / rate).toFixed(2));
    const nextSpentIQD = curSpentIQD + totalIQD;
    const nextSpentUSD = Number((curSpentUSD + totalUSD).toFixed(2));

    tx.set(
      walletRef,
      {
        email: cleanEmail,
        balanceIQD: nextBalanceIQD,
        balanceUSD: nextBalanceUSD,
        totalTopUpIQD: curTopUpIQD,
        totalTopUpUSD: curTopUpUSD,
        totalSpentIQD: nextSpentIQD,
        totalSpentUSD: nextSpentUSD,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    const campaignRef = doc(db, 'sponsor_campaigns', campaignId);
    const campaignDoc: Omit<SponsorCampaign, 'id'> = {
      email: cleanEmail,
      businessName: params.businessName || '',
      platform: params.platform,
      objective: params.objective,
      ...(params.objective === 'messages' && params.messageChannel
        ? { messageChannel: params.messageChannel }
        : {}),
      postUrl: params.postUrl.trim(),
      sparkCode: params.sparkCode?.trim() || '',
      targetCities: params.targetCities,
      ageRange: params.ageRange,
      gender: params.gender,
      notes: params.notes?.trim() || '',
      budgetUSD: Number(params.budgetUSD.toFixed(2)),
      feeUSD: Number(params.feeUSD.toFixed(2)),
      totalUSD,
      totalIQD,
      durationDays: params.durationDays,
      status: 'pending',
      metrics: {
        spent: 0,
        reach: 0,
        views: 0,
        clicks: 0,
        messages: 0,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    tx.set(campaignRef, campaignDoc);
  });

  return campaignId;
}
