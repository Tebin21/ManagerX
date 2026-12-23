import type { SponsorObjective, SponsorPlatform } from './types';

export interface SponsorForecastResult {
  reachMin: number;
  reachMax: number;
  viewsMin: number;
  viewsMax: number;
  primaryMin: number;
  primaryMax: number;
  primaryLabelKu: string;
  primaryLabelAr: string;
  primaryLabelEn: string;
  primaryColor: string;
  primaryIcon: string;
  dailyBudgetUSD: number;
  platformSourceKu: string;
  platformSourceAr: string;
  platformSourceEn: string;
}

interface PlatformBenchmark {
  /** Base CPM in USD for Iraq/Kurdistan market */
  cpmMin: number;
  cpmMax: number;
  /** Video/post view rate relative to impressions */
  viewRateMin: number;
  viewRateMax: number;
  sourceKu: string;
  sourceAr: string;
  sourceEn: string;
}

const PLATFORM_BENCHMARKS: Record<SponsorPlatform, PlatformBenchmark> = {
  instagram: {
    cpmMin: 0.7,
    cpmMax: 1.25,
    viewRateMin: 0.65,
    viewRateMax: 0.85,
    sourceKu: 'بەپێی پێشبینییەکانی Meta (ئینستاگرام)',
    sourceAr: 'وفق توقعات Meta (إنستغرام)',
    sourceEn: 'Based on Meta (Instagram) estimates',
  },
  facebook: {
    cpmMin: 0.55,
    cpmMax: 1.05,
    viewRateMin: 0.6,
    viewRateMax: 0.82,
    sourceKu: 'بەپێی پێشبینییەکانی Meta (فەیسبووک)',
    sourceAr: 'وفق توقعات Meta (فيسبوك)',
    sourceEn: 'Based on Meta (Facebook) estimates',
  },
  facebook_instagram: {
    cpmMin: 0.6,
    cpmMax: 1.12,
    viewRateMin: 0.64,
    viewRateMax: 0.84,
    sourceKu: 'بەپێی پێشبینییەکانی Meta (FB & IG)',
    sourceAr: 'وفق توقعات Meta (FB & IG)',
    sourceEn: 'Based on Meta (FB & IG) estimates',
  },
  tiktok: {
    cpmMin: 0.35,
    cpmMax: 0.72,
    viewRateMin: 0.82,
    viewRateMax: 0.96,
    sourceKu: 'بەپێی پێشبینییەکانی TikTok Ads',
    sourceAr: 'وفق توقعات TikTok Ads',
    sourceEn: 'Based on TikTok Ads estimates',
  },
  youtube: {
    cpmMin: 0.85,
    cpmMax: 1.55,
    viewRateMin: 0.45,
    viewRateMax: 0.68,
    sourceKu: 'بەپێی پێشبینییەکانی Google / YouTube Ads',
    sourceAr: 'وفق توقعات Google / YouTube Ads',
    sourceEn: 'Based on Google / YouTube Ads estimates',
  },
};

interface ObjectiveConfig {
  /** Cost per primary result in USD (Iraq/Kurdistan market) */
  cprMin: number;
  cprMax: number;
  labelKu: string;
  labelAr: string;
  labelEn: string;
  color: string;
  icon: string;
}

const OBJECTIVE_CONFIG: Record<SponsorObjective, ObjectiveConfig> = {
  views: {
    cprMin: 0.0007,
    cprMax: 0.0014,
    labelKu: 'بینین (ڤیو)',
    labelAr: 'المشاهدات',
    labelEn: 'Video Views',
    color: '#EC4899',
    icon: 'play-circle',
  },
  reach: {
    cprMin: 0.0009,
    cprMax: 0.0017,
    labelKu: 'گەیشتن (ڕیچ)',
    labelAr: 'الوصول',
    labelEn: 'Reach',
    color: '#06B6D4',
    icon: 'globe',
  },
  engagement: {
    cprMin: 0.006,
    cprMax: 0.015,
    labelKu: 'کارلێک و لایک',
    labelAr: 'التفاعل',
    labelEn: 'Engagements',
    color: '#F43F5E',
    icon: 'heart',
  },
  messages: {
    cprMin: 0.22,
    cprMax: 0.55,
    labelKu: 'نامە (مەسج)',
    labelAr: 'الرسائل',
    labelEn: 'Messages',
    color: '#10B981',
    icon: 'chatbubble-ellipses',
  },
  profile_visits: {
    cprMin: 0.025,
    cprMax: 0.065,
    labelKu: 'سەردانی پڕۆفایل',
    labelAr: 'زيارة الملف',
    labelEn: 'Profile Visits',
    color: '#8B5CF6',
    icon: 'person-circle',
  },
  page_likes: {
    cprMin: 0.04,
    cprMax: 0.11,
    labelKu: 'لایکی پەیج',
    labelAr: 'إعجابات الصفحة',
    labelEn: 'Page Likes',
    color: '#3B82F6',
    icon: 'thumbs-up',
  },
  followers: {
    cprMin: 0.035,
    cprMax: 0.09,
    labelKu: 'فۆڵۆوەر',
    labelAr: 'المتابعين',
    labelEn: 'Followers',
    color: '#8B5CF6',
    icon: 'person-add',
  },
  traffic: {
    cprMin: 0.03,
    cprMax: 0.08,
    labelKu: 'کلیک و سەردان',
    labelAr: 'النقرات',
    labelEn: 'Link Clicks',
    color: '#3B82F6',
    icon: 'link',
  },
  leads: {
    cprMin: 0.35,
    cprMax: 0.85,
    labelKu: 'کڕیاری ئامانجدار',
    labelAr: 'العملاء المحتملين',
    labelEn: 'Leads',
    color: '#F59E0B',
    icon: 'document-text',
  },
  sales: {
    cprMin: 0.45,
    cprMax: 1.15,
    labelKu: 'داواکاری کڕین',
    labelAr: 'المبيعات',
    labelEn: 'Conversions',
    color: '#10B981',
    icon: 'cart',
  },
  subscribers: {
    cprMin: 0.12,
    cprMax: 0.32,
    labelKu: 'سەبسکرایب',
    labelAr: 'المشتركين',
    labelEn: 'Subscribers',
    color: '#EF4444',
    icon: 'notifications',
  },
};

/**
 * Estimates reach, views, and primary campaign results using platform CPM/CPR benchmarks
 * adjusted for audience breadth (age span, gender, selected cities) and campaign objective.
 */
export function estimateSponsorForecast(params: {
  platform: SponsorPlatform;
  objective: SponsorObjective;
  budgetUSD: number;
  durationDays: number;
  minAge: number;
  maxAge: number;
  gender: 'all' | 'male' | 'female';
  citiesCount: number;
}): SponsorForecastResult {
  const bench = PLATFORM_BENCHMARKS[params.platform] || PLATFORM_BENCHMARKS.instagram;
  const objCfg = OBJECTIVE_CONFIG[params.objective] || OBJECTIVE_CONFIG.engagement;

  const budget = Math.max(0, params.budgetUSD);
  const days = Math.max(1, params.durationDays);

  // Audience specificity multiplier: narrower targeting increases CPM slightly (0.95 - 1.22)
  const ageSpan = Math.max(5, params.maxAge - params.minAge);
  const ageFactor = ageSpan < 15 ? 1.12 : ageSpan < 25 ? 1.04 : 0.96;
  const genderFactor = params.gender === 'all' ? 0.97 : 1.06;
  const cityFactor =
    params.citiesCount === 0
      ? 0.96
      : params.citiesCount === 1
      ? 1.1
      : params.citiesCount <= 3
      ? 1.03
      : 0.98;
  const targetingCostMultiplier = ageFactor * genderFactor * cityFactor;

  // Objective delivery shift: conversion/message campaigns optimize for higher-intent users (higher CPM, lower raw views)
  const intentMultiplier =
    params.objective === 'messages' || params.objective === 'leads' || params.objective === 'sales'
      ? 1.28
      : params.objective === 'views' || params.objective === 'reach'
      ? 0.85
      : 1.0;

  const effectiveCpmMin = bench.cpmMin * targetingCostMultiplier * intentMultiplier;
  const effectiveCpmMax = bench.cpmMax * targetingCostMultiplier * intentMultiplier;

  const impressionsMin = Math.round((budget / effectiveCpmMax) * 1000);
  const impressionsMax = Math.round((budget / effectiveCpmMin) * 1000);

  // Reach is ~76%-88% of total impressions (accounting for ~1.15-1.30 frequency)
  const reachMin = Math.max(0, Math.round(impressionsMin * 0.76));
  const reachMax = Math.max(reachMin, Math.round(impressionsMax * 0.88));

  const viewsMin = Math.max(0, Math.round(impressionsMin * bench.viewRateMin));
  const viewsMax = Math.max(viewsMin, Math.round(impressionsMax * bench.viewRateMax));

  // Platform adjustment on cost-per-result (TikTok typically cheaper per view/engage; Meta stronger for messages)
  const platformCprFactor =
    params.platform === 'tiktok'
      ? params.objective === 'messages'
        ? 1.15
        : 0.78
      : params.platform === 'youtube'
      ? 1.25
      : params.platform === 'facebook'
      ? 0.94
      : 1.0;

  let primaryMin = 0;
  let primaryMax = 0;
  if (params.objective === 'views') {
    primaryMin = viewsMin;
    primaryMax = viewsMax;
  } else if (params.objective === 'reach') {
    primaryMin = reachMin;
    primaryMax = reachMax;
  } else {
    const cprLow = objCfg.cprMin * targetingCostMultiplier * platformCprFactor;
    const cprHigh = objCfg.cprMax * targetingCostMultiplier * platformCprFactor;
    primaryMin = Math.max(1, Math.round(budget / cprHigh));
    primaryMax = Math.max(primaryMin, Math.round(budget / cprLow));
  }

  return {
    reachMin,
    reachMax,
    viewsMin,
    viewsMax,
    primaryMin,
    primaryMax,
    primaryLabelKu: objCfg.labelKu,
    primaryLabelAr: objCfg.labelAr,
    primaryLabelEn: objCfg.labelEn,
    primaryColor: objCfg.color,
    primaryIcon: objCfg.icon,
    dailyBudgetUSD: Number((budget / days).toFixed(2)),
    platformSourceKu: bench.sourceKu,
    platformSourceAr: bench.sourceAr,
    platformSourceEn: bench.sourceEn,
  };
}

export function formatForecastRange(minVal: number, maxVal: number): string {
  const fmt = (n: number): string => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return n.toLocaleString('en-US');
  };
  return `${fmt(minVal)} – ${fmt(maxVal)}`;
}
