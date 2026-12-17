import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirebaseFirestore, doc, runTransaction } from '@/lib/firebase';
import type { SponsorMessageChannel, SponsorObjective, SponsorPlatform } from './types';

export interface AiCampaignPlan {
  platform: SponsorPlatform;
  objective: SponsorObjective;
  messageChannel?: SponsorMessageChannel;
  targetCities: string[];
  minAge: number;
  maxAge: number;
  gender: 'all' | 'male' | 'female';
  budgetUSD: number;
  durationDays: number;
  headline: string;
  strategySummary: string;
  adCopySuggestion: string;
  tips: string[];
}

interface GenerateAiParams {
  prompt: string;
  lang: 'ku' | 'ar' | 'en';
}

const CITY_MATCHERS: Array<{ id: string; patterns: string[] }> = [
  { id: 'erbil', patterns: ['هەولێر', 'اربيل', 'أربيل', 'erbil', 'hawler'] },
  { id: 'sulaymaniyah', patterns: ['سلێمانی', 'سليمانية', 'sulaymaniyah', 'slemani', 'suli'] },
  { id: 'duhok', patterns: ['دهۆک', 'دهوك', 'duhok', 'dohuk'] },
  { id: 'kirkuk', patterns: ['کەرکووک', 'كركوك', 'کەرکوک', 'kirkuk'] },
  { id: 'halabja', patterns: ['هەڵەبجە', 'حلبجة', 'halabja'] },
  { id: 'baghdad', patterns: ['بەغدا', 'بغداد', 'baghdad'] },
  { id: 'basra', patterns: ['بەسڕە', 'بصرة', 'البصرة', 'basra'] },
  { id: 'nineveh', patterns: ['موسڵ', 'موصل', 'نينوى', 'mosul', 'nineveh'] },
  { id: 'zakho', patterns: ['زاخۆ', 'زاخو', 'zakho'] },
  { id: 'soran', patterns: ['سۆران', 'سوران', 'soran'] },
  { id: 'ranya', patterns: ['ڕانیە', 'رانية', 'ranya'] },
  { id: 'kalar', patterns: ['کەلار', 'كلار', 'kalar'] },
  { id: 'chamchamal', patterns: ['چەمچەماڵ', 'جمجمال', 'chamchamal'] },
  { id: 'koya', patterns: ['کۆیە', 'كوية', 'koya'] },
  { id: 'akre', patterns: ['ئاکرێ', 'عقرة', 'akre'] },
];

function extractCities(text: string): string[] {
  const lower = text.toLowerCase();
  if (lower.includes('هەموو عێراق') || lower.includes('كل العراق') || lower.includes('all iraq')) {
    return ['erbil', 'sulaymaniyah', 'duhok', 'kirkuk', 'baghdad', 'basra', 'nineveh'];
  }
  if (lower.includes('کوردستان') || lower.includes('كردستان') || lower.includes('kurdistan')) {
    return ['erbil', 'sulaymaniyah', 'duhok', 'halabja'];
  }
  const found: string[] = [];
  for (const c of CITY_MATCHERS) {
    if (c.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      found.push(c.id);
    }
  }
  return found.length > 0 ? found : ['erbil', 'sulaymaniyah', 'duhok'];
}

function extractBudgetAndDays(text: string): { budgetUSD: number; durationDays: number } {
  let budgetUSD = 25;
  let durationDays = 5;

  const budgetMatch = text.match(/(\d{1,3})\s*(?:\$|دۆلار|دولار|usd|dollar)/i);
  if (budgetMatch) {
    const val = parseInt(budgetMatch[1], 10);
    if (!Number.isNaN(val)) {
      budgetUSD = Math.max(5, Math.min(150, val));
    }
  }

  const daysMatch = text.match(/(\d{1,2})\s*(?:ڕۆژ|رۆژ|يوم|أيام|ايام|day|days)/i);
  if (daysMatch) {
    const d = parseInt(daysMatch[1], 10);
    if (!Number.isNaN(d)) {
      durationDays = Math.max(1, Math.min(40, d));
    }
  } else {
    // Recommend ~ $5/day so Meta & TikTok delivery stays optimal
    durationDays = Math.max(2, Math.min(14, Math.round(budgetUSD / 5)));
  }

  return { budgetUSD, durationDays };
}

function detectPlatform(text: string): SponsorPlatform {
  const lower = text.toLowerCase();
  const hasIg = lower.includes('ئینستا') || lower.includes('انستا') || lower.includes('instagram') || lower.includes('ig');
  const hasFb = lower.includes('فەیسبووک') || lower.includes('فيسبوك') || lower.includes('facebook') || lower.includes('fb');
  const hasTt = lower.includes('تیکتۆک') || lower.includes('تيكتوك') || lower.includes('تيك توك') || lower.includes('tiktok');
  const hasYt = lower.includes('یوتیوب') || lower.includes('يوتيوب') || lower.includes('youtube');

  if (hasIg && hasFb) return 'facebook_instagram';
  if (hasTt) return 'tiktok';
  if (hasYt) return 'youtube';
  if (hasIg) return 'instagram';
  if (hasFb) return 'facebook';

  // Smart default: if video/reel/viral mentioned -> instagram, otherwise facebook_instagram combo
  if (lower.includes('ڕیڵز') || lower.includes('ريلز') || lower.includes('ڤیدیۆ') || lower.includes('فيديو') || lower.includes('video')) {
    return 'instagram';
  }
  return 'facebook_instagram';
}

function detectObjectiveAndChannel(
  text: string,
  platform: SponsorPlatform
): { objective: SponsorObjective; messageChannel?: SponsorMessageChannel } {
  const lower = text.toLowerCase();

  let messageChannel: SponsorMessageChannel =
    platform === 'facebook' ? 'messenger' : 'instagram';
  if (lower.includes('واتس') || lower.includes('whatsapp')) {
    messageChannel = 'whatsapp';
  } else if (lower.includes('مەسنجەر') || lower.includes('ماسنجر') || lower.includes('messenger')) {
    messageChannel = 'messenger';
  } else if (lower.includes('ئینستا') || lower.includes('انستا') || lower.includes('instagram')) {
    messageChannel = 'instagram';
  }

  if (
    lower.includes('نامە') ||
    lower.includes('رسائل') ||
    lower.includes('فرۆش') ||
    lower.includes('مبيعات') ||
    lower.includes('کڕیار') ||
    lower.includes('مشتري') ||
    lower.includes('واتس') ||
    lower.includes('مەسنجەر') ||
    lower.includes('message') ||
    lower.includes('sale')
  ) {
    if (platform === 'youtube') {
      return { objective: 'traffic' };
    }
    return { objective: 'messages', messageChannel };
  }

  if (lower.includes('لایک') || lower.includes('لايك') || lower.includes('پەیج') || lower.includes('صفحة') || lower.includes('like')) {
    if (platform === 'facebook' || platform === 'facebook_instagram') {
      return { objective: 'page_likes' };
    }
    if (platform === 'instagram') return { objective: 'profile_visits' };
    if (platform === 'tiktok') return { objective: 'followers' };
  }

  if (lower.includes('پرۆفایل') || lower.includes('ملف') || lower.includes('فۆڵۆو') || lower.includes('متابع')) {
    if (platform === 'instagram') return { objective: 'profile_visits' };
    if (platform === 'tiktok') return { objective: 'followers' };
    if (platform === 'youtube') return { objective: 'subscribers' };
  }

  if (lower.includes('ئەکتیڤ') || lower.includes('تفاعل') || lower.includes('کۆمێنت') || lower.includes('engage')) {
    if (platform !== 'youtube') return { objective: 'engagement' };
  }

  return { objective: 'views' };
}

function detectAudience(text: string): {
  gender: 'all' | 'male' | 'female';
  minAge: number;
  maxAge: number;
  category: 'fashion_women' | 'fashion_men' | 'food' | 'beauty' | 'tech' | 'realestate' | 'general';
} {
  const lower = text.toLowerCase();

  if (
    lower.includes('ئافرەت') ||
    lower.includes('ئافرەتان') ||
    lower.includes('ژن') ||
    lower.includes('میکیاج') ||
    lower.includes('جوانکاری') ||
    lower.includes('نسائ') ||
    lower.includes('تجميل') ||
    lower.includes('women') ||
    lower.includes('beauty')
  ) {
    const isBeauty = lower.includes('میکیاج') || lower.includes('جوانکاری') || lower.includes('تجميل') || lower.includes('beauty');
    return {
      gender: 'female',
      minAge: 18,
      maxAge: 38,
      category: isBeauty ? 'beauty' : 'fashion_women',
    };
  }

  if (
    lower.includes('پیاو') ||
    lower.includes('پیاوان') ||
    lower.includes('سەرتاش') ||
    lower.includes('رجال') ||
    lower.includes('men')
  ) {
    return { gender: 'male', minAge: 20, maxAge: 42, category: 'fashion_men' };
  }

  if (
    lower.includes('خواردن') ||
    lower.includes('ڕێستۆرانت') ||
    lower.includes('کافێ') ||
    lower.includes('مطعم') ||
    lower.includes('كافيه') ||
    lower.includes('restaurant') ||
    lower.includes('cafe')
  ) {
    return { gender: 'all', minAge: 18, maxAge: 42, category: 'food' };
  }

  if (
    lower.includes('خانوو') ||
    lower.includes('عەقار') ||
    lower.includes('شوقە') ||
    lower.includes('عقار') ||
    lower.includes('بيت') ||
    lower.includes('real estate')
  ) {
    return { gender: 'all', minAge: 25, maxAge: 55, category: 'realestate' };
  }

  if (
    lower.includes('مۆبایل') ||
    lower.includes('لاپتۆپ') ||
    lower.includes('ئەلیکترۆنی') ||
    lower.includes('موبايل') ||
    lower.includes('إلكترون') ||
    lower.includes('tech')
  ) {
    return { gender: 'all', minAge: 18, maxAge: 40, category: 'tech' };
  }

  return { gender: 'all', minAge: 18, maxAge: 45, category: 'general' };
}

export function generateAiCampaignPlan({ prompt, lang }: GenerateAiParams): AiCampaignPlan {
  const cleanPrompt = prompt.trim();
  const platform = detectPlatform(cleanPrompt);
  const { objective, messageChannel } = detectObjectiveAndChannel(cleanPrompt, platform);
  const targetCities = extractCities(cleanPrompt);
  const { budgetUSD, durationDays } = extractBudgetAndDays(cleanPrompt);
  const { gender, minAge, maxAge, category } = detectAudience(cleanPrompt);

  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const platformNames: Record<SponsorPlatform, string> = {
    instagram: isAr ? 'إنستغرام' : isKu ? 'ئینستاگرام' : 'Instagram',
    facebook: isAr ? 'فيسبوك' : isKu ? 'فەیسبووک' : 'Facebook',
    facebook_instagram: isAr ? 'فيسبوك وإنستغرام' : isKu ? 'فەیسبووک و ئینستاگرام' : 'Facebook & Instagram',
    tiktok: isAr ? 'تيك توك' : isKu ? 'تیکتۆک' : 'TikTok',
    youtube: isAr ? 'يوتيوب' : isKu ? 'یوتیوب' : 'YouTube',
  };

  const objectiveNames: Record<string, string> = {
    messages: isAr ? 'الرسائل والمبيعات' : isKu ? 'نامە و کڕیار' : 'Messages & Sales',
    views: isAr ? 'المشاهدات' : isKu ? 'ڤیو و بینەر' : 'Views',
    engagement: isAr ? 'التفاعل' : isKu ? 'ئەکتیڤ و کارلێک' : 'Active Engagement',
    profile_visits: isAr ? 'زيارة الملف' : isKu ? 'سەردانی پرۆفایل' : 'Profile Visits',
    page_likes: isAr ? 'إعجابات الصفحة' : isKu ? 'لایکی پەیج' : 'Page Likes',
    followers: isAr ? 'المتابعين' : isKu ? 'فۆڵۆو' : 'Followers',
    traffic: isAr ? 'الزيارات' : isKu ? 'سەردانی لینک' : 'Traffic',
    subscribers: isAr ? 'المشتركين' : isKu ? 'سەبسکرایب' : 'Subscribers',
  };

  const headline = isAr
    ? `خطة AI مقترحة: ${platformNames[platform]} (${objectiveNames[objective] || objective})`
    : isKu
    ? `پلانی پێشنیارکراوی AI: ${platformNames[platform]} (${objectiveNames[objective] || objective})`
    : `AI Strategy: ${platformNames[platform]} (${objectiveNames[objective] || objective})`;

  const dailyUSD = (budgetUSD / durationDays).toFixed(1);

  const strategySummary = isAr
    ? `تم اختيار ${platformNames[platform]} بهدف ${objectiveNames[objective] || objective} بميزانية $${budgetUSD} لمدة ${durationDays} أيام (≈ $${dailyUSD}/يومياً) لاستهداف الفئة العمرية ${minAge}-${maxAge} سنة.`
    : isKu
    ? `بە پێی داواکارییەکەت، ${platformNames[platform]} بە ئامانجی ${objectiveNames[objective] || objective} باشترین ئەنجام دەدات. بودجەی $${budgetUSD} بۆ ${durationDays} ڕۆژ (ڕۆژانە نزیکەی $${dailyUSD}) دابەشکراوە بۆ تەمەنی ${minAge}-${maxAge} ساڵ.`
    : `Selected ${platformNames[platform]} with ${objectiveNames[objective] || objective} for $${budgetUSD} over ${durationDays} days (~$${dailyUSD}/day) targeting ages ${minAge}-${maxAge}.`;

  const adCopyMap: Record<typeof category, string> = {
    fashion_women: isAr
      ? '✨ تشكيلة جديدة ومميزة وصلت الآن! جودة عالية وأسعار مناسبة مع توصيل سريع لجميع المحافظات. راسلينا الآن للطلب قبل نفاد الكمية 💬'
      : isKu
      ? '✨ نوێترین مۆدێل و کوالێتی نایاب گەیشت! گەیاندنمان هەیە بۆ هەموو شارەکان 🚚 بۆ داواکردن و زانینی نرخ نامە بنێرە 💬'
      : '✨ New collection just arrived! Fast delivery available. Message us now to order 💬',
    fashion_men: isAr
      ? '🔥 أناقة وجودة تليق بك! اطلب الآن واحصل على توصيل سريع لباب البيت. تواصل معنا عبر الرسائل 💬'
      : isKu
      ? '🔥 کوالێتی و شیکی جیاواز بە گونجاوترین نرخ! گەیاندنی خێرا بۆ هەموو شوێنێک. ئێستا نامە بنێرە 💬'
      : '🔥 Premium quality & style with fast delivery. Message us today to order 💬',
    beauty: isAr
      ? '💖 اعتني بجمالك مع منتجاتنا الأصلية 100%! احجزي طلبك الآن عبر الرسائل واستفيدي من العرض ✨'
      : isKu
      ? '💖 جوانییەکەت بپارێزە بە بەرهەمە ئەسڵییەکانمان! ئێستا نامە بنێرە بۆ ڕاوێژ و داواکردن ✨'
      : '💖 100% authentic beauty products. Message us now for consultation & orders ✨',
    food: isAr
      ? '🍽️ الطعم الأصلي والأجواء الهادئة بانتظاركم! زورونا اليوم أو اطلبوا الآن عبر الرسائل 😋'
      : isKu
      ? '🍽️ تامێکی جیاواز و کەشێکی خۆش چاوەڕێتانە! ئەمڕۆ سەردانمان بکەن یان بۆ داواکاری نامە بنێرن 😋'
      : '🍽️ Fresh taste and great atmosphere waiting for you! Visit us or message to order 😋',
    realestate: isAr
      ? '🏡 فرصتك الذهبية لامتلاك عقار بموقع مميز وتسهيلات مريحة. راسلنا الآن لمعرفة التفاصيل والأسعار 📞'
      : isKu
      ? '🏡 باشترین هەلی خاوەندارێتی لە ناوچەیەکی نایاب! بۆ زانیاری زیاتر و بینین ئێستا نامە بنێرە 📞'
      : '🏡 Prime real estate opportunity with flexible options. Message us for full details 📞',
    tech: isAr
      ? '📱 أحدث الأجهزة الأصلية مع ضمان حقيقي وأفضل سعر في السوق! راسلنا الآن للطلب ⚡'
      : isKu
      ? '📱 نوێترین ئامێرە ئەسڵییەکان بە گەرەنتی و گونجاوترین نرخ! بۆ داواکردن نامە بنێرە ⚡'
      : '📱 Latest genuine devices with warranty and best prices. Message us to order ⚡',
    general: isAr
      ? '🌟 عروض خاصة وجودة مضمونة! تواصل معنا الآن عبر الرسائل وسنرد عليك فوراً بأفضل التفاصيل 💬'
      : isKu
      ? '🌟 باشترین کوالێتی و ئۆفەری تایبەت! ئێستا نامە بنێرە و هەموو زانیارییەکان بەدەست بهێنە 💬'
      : '🌟 Special offers & guaranteed quality! Send us a message now for full details 💬',
  };

  const tips = isAr
    ? [
        'استخدم أول 3 ثوانٍ في الفيديو لجذب الانتباه بصورة واضحة أو عرض قوي.',
        'الرد السريع على الرسائل يقلل تكلفة العميل ويزيد المبيعات بنسبة كبيرة.',
        'حافظ على ميزانية لا تقل عن $5 يومياً للحصول على نتائج مستقرة.',
      ]
    : isKu
    ? [
        '٣ چرکەی یەکەمی ڤیدیۆ یان وێنەکە زۆر گرنگە؛ بە داشکاندن یان شتێکی سەرنجڕاکێش دەست پێ بکە.',
        'وەڵامدانەوەی خێرای نامەکان نرخی هەر کڕیارێک کەم دەکاتەوە و فرۆش زیاد دەکات.',
        'بۆ باشترین ئەنجام، بودجەی ڕۆژانە بە لایەنی کەمەوە لە دەوروبەری $5 بێت.',
      ]
    : [
        'Hook viewers in the first 3 seconds with a clear offer or strong visual.',
        'Fast message replies significantly lower cost-per-lead and boost conversions.',
        'Aim for around $5/day minimum for stable delivery optimization.',
      ];

  return {
    platform,
    objective,
    messageChannel,
    targetCities,
    minAge,
    maxAge,
    gender,
    budgetUSD,
    durationDays,
    headline,
    strategySummary,
    adCopySuggestion: adCopyMap[category],
    tips,
  };
}

const VALID_PLATFORMS: SponsorPlatform[] = [
  'instagram',
  'facebook',
  'facebook_instagram',
  'tiktok',
  'youtube',
];

const VALID_OBJECTIVES: SponsorObjective[] = [
  'views',
  'reach',
  'engagement',
  'messages',
  'profile_visits',
  'page_likes',
  'followers',
  'traffic',
  'subscribers',
];

function sanitizeAiPlan(raw: any, fallback: AiCampaignPlan): AiCampaignPlan {
  if (!raw || typeof raw !== 'object') return fallback;

  const platform: SponsorPlatform = VALID_PLATFORMS.includes(raw.platform)
    ? raw.platform
    : fallback.platform;

  const objective: SponsorObjective = VALID_OBJECTIVES.includes(raw.objective)
    ? raw.objective
    : fallback.objective;

  const messageChannel: SponsorMessageChannel | undefined =
    objective === 'messages'
      ? raw.messageChannel === 'whatsapp' ||
        raw.messageChannel === 'messenger' ||
        raw.messageChannel === 'instagram'
        ? raw.messageChannel
        : fallback.messageChannel || 'instagram'
      : undefined;

  const minAge = Math.max(18, Math.min(65, Number(raw.minAge) || fallback.minAge));
  const maxAge = Math.max(minAge, Math.min(70, Number(raw.maxAge) || fallback.maxAge));
  const gender: 'all' | 'male' | 'female' =
    raw.gender === 'male' || raw.gender === 'female' || raw.gender === 'all'
      ? raw.gender
      : fallback.gender;

  const budgetUSD = Math.max(5, Math.min(150, Math.round(Number(raw.budgetUSD) || fallback.budgetUSD)));
  const durationDays = Math.max(1, Math.min(40, Math.round(Number(raw.durationDays) || fallback.durationDays)));

  const targetCities =
    Array.isArray(raw.targetCities) && raw.targetCities.length > 0
      ? raw.targetCities.filter((c: unknown) => typeof c === 'string')
      : fallback.targetCities;

  const tips =
    Array.isArray(raw.tips) && raw.tips.length > 0
      ? raw.tips.filter((t: unknown) => typeof t === 'string').slice(0, 4)
      : fallback.tips;

  return {
    platform,
    objective,
    messageChannel,
    targetCities: targetCities.length > 0 ? targetCities : fallback.targetCities,
    minAge,
    maxAge,
    gender,
    budgetUSD,
    durationDays,
    headline: typeof raw.headline === 'string' && raw.headline.trim() ? raw.headline.trim() : fallback.headline,
    strategySummary:
      typeof raw.strategySummary === 'string' && raw.strategySummary.trim()
        ? raw.strategySummary.trim()
        : fallback.strategySummary,
    adCopySuggestion:
      typeof raw.adCopySuggestion === 'string' && raw.adCopySuggestion.trim()
        ? raw.adCopySuggestion.trim()
        : fallback.adCopySuggestion,
    tips,
  };
}

export async function generateAiCampaignPlanAsync(params: {
  prompt: string;
  lang: 'ku' | 'ar' | 'en';
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
}): Promise<AiCampaignPlan> {
  const fallback = generateAiCampaignPlan({ prompt: params.prompt, lang: params.lang });
  const apiKey = params.aiApiKey?.trim();
  if (!apiKey) return fallback;

  const provider = params.aiProvider || (apiKey.startsWith('sk-') ? 'openai' : 'gemini');
  const langName = params.lang === 'ar' ? 'Arabic' : params.lang === 'en' ? 'English' : 'Kurdish Sorani';

  const systemInstruction = `You are an expert Meta (Instagram/Facebook), TikTok, and YouTube Ads strategist in Iraq & Kurdistan.
Return ONLY valid JSON matching this exact shape (no markdown, no code fences):
{
  "platform": "instagram" | "facebook" | "facebook_instagram" | "tiktok" | "youtube",
  "objective": "views" | "engagement" | "messages" | "profile_visits" | "page_likes" | "followers" | "traffic" | "subscribers",
  "messageChannel": "instagram" | "whatsapp" | "messenger" (only if objective is "messages"),
  "targetCities": array of city IDs from ["erbil","sulaymaniyah","duhok","kirkuk","halabja","baghdad","basra","nineveh","zakho","soran","ranya","kalar"],
  "minAge": number (18-65),
  "maxAge": number (18-70),
  "gender": "all" | "male" | "female",
  "budgetUSD": number (5-150),
  "durationDays": number (1-40),
  "headline": string in ${langName},
  "strategySummary": string in ${langName},
  "adCopySuggestion": string in ${langName},
  "tips": array of 3 short strings in ${langName}
}`;

  try {
    if (provider === 'openai') {
      const model = params.aiModel?.trim() || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.5,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: params.prompt.trim() },
          ],
        }),
      });
      if (!res.ok) return fallback;
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      if (!text) return fallback;
      return sanitizeAiPlan(JSON.parse(text), fallback);
    }

    // Gemini API
    const model = params.aiModel?.trim() || 'gemini-3.5-flash-lite';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nUser request:\n${params.prompt.trim()}` }],
            },
          ],
          generationConfig: {
            temperature: 0.5,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    if (!res.ok) return fallback;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return fallback;
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return sanitizeAiPlan(JSON.parse(cleaned), fallback);
  } catch {
    return fallback;
  }
}

export interface AiChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  choices?: string[];
  plan?: AiCampaignPlan | null;
  source?: 'gemini' | 'openai' | 'local';
  modelUsed?: string;
  imageUri?: string;
  imageBase64?: string;
  audioBase64?: string;
  audioDurationSec?: number;
  isVoice?: boolean;
}

export interface AiChatSession {
  id: string;
  title: string;
  messages: AiChatMessage[];
  updatedAt: string;
}

export interface AiChatTurnResult {
  reply: string;
  choices: string[];
  plan: AiCampaignPlan | null;
  source?: 'gemini' | 'openai' | 'local';
  modelUsed?: string;
  hasError?: boolean;
}

function getUserChatsKey(email?: string | null): string {
  const clean = (email || 'guest').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return `@froshiar_ai_chats_${clean}`;
}

export async function loadUserAiChats(email?: string | null): Promise<AiChatSession[]> {
  try {
    const raw = await AsyncStorage.getItem(getUserChatsKey(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveUserAiChats(email: string | null | undefined, sessions: AiChatSession[]): Promise<void> {
  try {
    const compact = sessions.slice(0, 30).map((s) => ({
      ...s,
      messages: s.messages.map(({ imageBase64, audioBase64, ...rest }) => rest),
    }));
    await AsyncStorage.setItem(getUserChatsKey(email), JSON.stringify(compact));
  } catch {}
}

export async function clearUserAiChats(email?: string | null): Promise<void> {
  try {
    await AsyncStorage.removeItem(getUserChatsKey(email));
  } catch {}
}

function buildLocalChatTurn(
  history: AiChatMessage[],
  lang: 'ku' | 'ar' | 'en'
): AiChatTurnResult {
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const userTexts = history.filter((m) => m.role === 'user').map((m) => m.text);
  const combined = userTexts.join(' \n ');
  const lower = combined.toLowerCase();

  const hasCity =
    CITY_MATCHERS.some((c) => c.patterns.some((p) => lower.includes(p.toLowerCase()))) ||
    lower.includes('کوردستان') ||
    lower.includes('كردستان') ||
    lower.includes('عێراق') ||
    lower.includes('عراق') ||
    lower.includes('iraq') ||
    lower.includes('kurdistan');

  const hasBudget = /(\d{1,3})\s*(?:\$|دۆلار|دولار|usd|dollar)/i.test(combined);
  const hasObjective =
    lower.includes('نامە') ||
    lower.includes('رسائل') ||
    lower.includes('فرۆش') ||
    lower.includes('ڤیو') ||
    lower.includes('مشاهدات') ||
    lower.includes('ئەکتیڤ') ||
    lower.includes('تفاعل') ||
    lower.includes('لایک') ||
    lower.includes('پرۆفایل') ||
    lower.includes('فۆڵۆو') ||
    lower.includes('message') ||
    lower.includes('view') ||
    lower.includes('like');

  const hasPlatform =
    lower.includes('ئینستا') ||
    lower.includes('انستا') ||
    lower.includes('فەیسبووک') ||
    lower.includes('فيسبوك') ||
    lower.includes('تیکتۆک') ||
    lower.includes('تيكتوك') ||
    lower.includes('یوتیوب') ||
    lower.includes('يوتيوب') ||
    lower.includes('instagram') ||
    lower.includes('facebook') ||
    lower.includes('tiktok') ||
    lower.includes('youtube');

  // Step 1: Ask objective if missing
  if (!hasObjective && userTexts.length <= 1) {
    return {
      reply: isAr
        ? 'ممتاز! ما هو الهدف الرئيسي الذي تريده من هذه الحملة؟ اختر أحد الخيارات أو اكتب طلبك:'
        : isKu
        ? 'زۆر باشە! دەتەوێت ئامانجی سەرەکی ئەم سپۆنسەرە چی بێت؟ یەکێک لەمانە هەڵبژێرە یان خۆت بینووسە:'
        : 'Great! What is your main goal for this ad? Pick an option or type below:',
      choices: isAr
        ? ['زيادة الرسائل والمبيعات', 'زيادة المشاهدات (Views)', 'تفاعل ولايكات', 'زيارة الملف الشخصي']
        : isKu
        ? ['نامە و فرۆش (کڕیار)', 'ڤیو و بینەری زۆر', 'ئەکتیڤ و کۆمێنت', 'لایکی پەیج / سەردانی پرۆفایل']
        : ['Messages & Sales', 'More Views', 'Active Engagement', 'Page Likes / Profile Visits'],
      plan: null,
    };
  }

  // Step 2: Ask platform if missing
  if (!hasPlatform && userTexts.length <= 2) {
    return {
      reply: isAr
        ? 'رائع! على أي منصة تريد تشغيل الإعلان؟'
        : isKu
        ? 'نایابە! دەتەوێت سپۆنسەرەکە لەسەر کام پلاتفۆرم بێت؟'
        : 'Nice! Which platform would you like to run this ad on?',
      choices: isAr
        ? ['إنستغرام فقط', 'فيسبوك وإنستغرام معاً', 'تيك توك', 'فيسبوك فقط']
        : isKu
        ? ['تەنها ئینستاگرام', 'فەیسبووک و ئینستاگرام پێکەوە', 'تیکتۆک', 'تەنها فەیسبووک']
        : ['Instagram Only', 'Facebook & Instagram', 'TikTok', 'Facebook Only'],
      plan: null,
    };
  }

  // Step 3: Ask city & budget if both missing
  if (!hasCity && !hasBudget && userTexts.length <= 3) {
    return {
      reply: isAr
        ? 'ممتاز! في أي مدينة وكم الميزانية التي تفضلها؟ (أو اكتب المبلغ والمدينة)'
        : isKu
        ? 'زۆر باشە! بۆ کام شار بێت و بودجەکەت چەند بێت؟ (دەتوانیت هەڵبژێریت یان خۆت بینووسیت)'
        : 'Awesome! Which city and budget would you prefer?',
      choices: isAr
        ? ['أربيل • 25 دولار (5 أيام)', 'السليمانية • 25 دولار (5 أيام)', 'كل كردستان • 40 دولار (7 أيام)', 'كل العراق • 60 دولار (10 أيام)']
        : isKu
        ? ['هەولێر • 25 دۆلار (5 ڕۆژ)', 'سلێمانی • 25 دۆلار (5 ڕۆژ)', 'هەموو کوردستان • 40 دۆلار (7 ڕۆژ)', 'هەموو عێراق • 60 دۆلار (10 ڕۆژ)']
        : ['Erbil • $25 (5 days)', 'Sulaymaniyah • $25 (5 days)', 'All Kurdistan • $40 (7 days)', 'All Iraq • $60 (10 days)'],
      plan: null,
    };
  }

  // Ready! Generate full campaign plan from the entire conversation
  const plan = generateAiCampaignPlan({ prompt: combined, lang });
  return {
    reply: isAr
      ? 'تم تجهيز أفضل خطة إعلانية بناءً على إجاباتك! يمكنك تعديلها أو إطلاقها مباشرة من الأسفل:'
      : isKu
      ? 'بە پێی وەڵامەکانت باشترین پلانی سپۆنسەرم بۆ ئامادە کردیت! دەتوانیت دەستکاری بکەیت یان ڕاستەوخۆ بینێریت:'
      : 'Here is the best campaign plan built from your choices! You can customize or launch it right below:',
    choices: isAr
      ? ['اجعل الميزانية 50 دولار', 'استهدف كل العراق', 'خطة جديدة']
      : isKu
      ? ['بودجەکە بکە بە 50 دۆلار', 'بیکە بە هەموو کوردستان', 'دەستپێکردنەوەی نوێ']
      : ['Set budget to $50', 'Target all Kurdistan', 'Start over'],
    plan,
  };
}

async function fetchLiveAiConfigFallback(): Promise<{
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
}> {
  try {
    const res = await fetch(
      'https://firestore.googleapis.com/v1/projects/managerx-bac3a/databases/(default)/documents/app_config/sponsor_settings'
    );
    if (!res.ok) return {};
    const data = await res.json();
    const f = data?.fields || {};
    return {
      aiProvider: f.aiProvider?.stringValue === 'openai' ? 'openai' : 'gemini',
      aiApiKey: f.aiApiKey?.stringValue?.trim() || '',
      aiModel: f.aiModel?.stringValue?.trim() || '',
    };
  } catch {
    return {};
  }
}

async function recordAiTelemetry(entry: {
  status: 'ok' | 'error';
  provider: 'gemini' | 'openai';
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  errorMessage?: string;
  userEmail?: string;
}) {
  try {
    const db = getFirebaseFirestore();
    const statsRef = doc(db, 'app_config', 'sponsor_ai_stats');
    const nowIso = new Date().toISOString();
    const logItem = {
      id: `log_${Date.now()}`,
      status: entry.status,
      provider: entry.provider,
      model: entry.model,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      totalTokens: entry.totalTokens,
      errorMessage: entry.errorMessage || '',
      userEmail: entry.userEmail || '',
      createdAt: nowIso,
    };

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(statsRef);
      const cur = snap.exists() ? (snap.data() as any) : {};
      const prevLogs = Array.isArray(cur.recentLogs) ? cur.recentLogs : [];
      const nextLogs = [logItem, ...prevLogs].slice(0, 25);

      tx.set(
        statsRef,
        {
          totalRequests: (Number(cur.totalRequests) || 0) + 1,
          successCount: (Number(cur.successCount) || 0) + (entry.status === 'ok' ? 1 : 0),
          errorCount: (Number(cur.errorCount) || 0) + (entry.status === 'error' ? 1 : 0),
          promptTokens: (Number(cur.promptTokens) || 0) + entry.promptTokens,
          completionTokens: (Number(cur.completionTokens) || 0) + entry.completionTokens,
          totalTokens: (Number(cur.totalTokens) || 0) + entry.totalTokens,
          lastStatus: entry.status,
          lastError: entry.errorMessage || '',
          lastProvider: entry.provider,
          lastModel: entry.model,
          lastUsedAt: nowIso,
          recentLogs: nextLogs,
        },
        { merge: true }
      );
    });
  } catch (err) {
    console.warn('[SponsorAI] telemetry write error:', err);
  }
}

export async function chatWithSponsorAiAsync(params: {
  history: AiChatMessage[];
  lang: 'ku' | 'ar' | 'en';
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
  userEmail?: string;
}): Promise<AiChatTurnResult> {
  const localFallback: AiChatTurnResult = {
    ...buildLocalChatTurn(params.history, params.lang),
    source: 'local',
    hasError: true,
  };

  let apiKey = params.aiApiKey?.trim();
  let cfgProvider = params.aiProvider;
  let cfgModel = params.aiModel;

  if (!apiKey) {
    const live = await fetchLiveAiConfigFallback();
    apiKey = live.aiApiKey;
    if (!cfgProvider) cfgProvider = live.aiProvider;
    if (!cfgModel) cfgModel = live.aiModel;
  }

  if (!apiKey) return localFallback;

  const provider = cfgProvider || (apiKey.startsWith('sk-') ? 'openai' : 'gemini');
  const defaultLangName = params.lang === 'ar' ? 'Arabic' : params.lang === 'en' ? 'English' : 'Kurdish Sorani';

  const systemInstruction = `You are Froshiar AI, a friendly, expert social media Ads strategist for businesses in Iraq & Kurdistan.
Rules:
1. Language auto-detection: Detect the language of the user's latest message (text or voice: Kurdish Sorani, Arabic, or English). Always reply in that exact same language (default to ${defaultLangName} if unclear).
2. If the user sends an image (product photo, post screenshot, or ad), analyze what is in the image carefully and recommend the best platform, target audience, ad copy, and campaign strategy for it.
3. If you still need key details (goal/objective, platform, city, or budget), ask 1 short friendly question and provide 2-4 clickable quick-reply "choices" in that language, keeping "plan": null.
4. Once you have enough details (or after answering their questions), set "plan" to the complete campaign JSON so they can tap the button to open the pre-filled Campaign Builder.

Return ONLY valid JSON (no markdown, no code fences) with this exact shape:
{
  "reply": string,
  "choices": array of 0-4 short clickable quick-reply strings,
  "plan": null OR {
    "platform": "instagram" | "facebook" | "facebook_instagram" | "tiktok" | "youtube",
    "objective": "views" | "engagement" | "messages" | "profile_visits" | "page_likes" | "followers" | "traffic" | "subscribers",
    "messageChannel": "instagram" | "whatsapp" | "messenger" (only if objective is "messages"),
    "targetCities": array from ["erbil","sulaymaniyah","duhok","kirkuk","halabja","baghdad","basra","nineveh","zakho","soran","ranya","kalar"],
    "minAge": number (18-65),
    "maxAge": number (18-70),
    "gender": "all" | "male" | "female",
    "budgetUSD": number (5-150),
    "durationDays": number (1-40),
    "headline": string,
    "strategySummary": string,
    "adCopySuggestion": string,
    "tips": array of 3 short strings
  }
}`;

  const combinedText = params.history
    .filter((m) => m.role === 'user')
    .map((m) => m.text)
    .join(' \n ');
  const fallbackPlan = generateAiCampaignPlan({ prompt: combinedText || 'sponsor', lang: params.lang });

  try {
    let rawJsonText: string | undefined;
    let modelUsed = cfgModel?.trim() || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite');
    let promptTokens = 0;
    let completionTokens = 0;
    let totalTokens = 0;
    let lastError = '';

    if (provider === 'openai') {
      const model = modelUsed;
      const openAiMessages = params.history.map((m) => {
        if (m.role === 'user' && m.imageBase64) {
          return {
            role: 'user',
            content: [
              { type: 'text', text: m.text || 'Analyze this image for my ad campaign.' },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${m.imageBase64}` } },
            ],
          };
        }
        return { role: m.role, content: m.text };
      });
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: systemInstruction }, ...openAiMessages],
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        lastError = `OpenAI HTTP ${res.status}: ${errText.slice(0, 180)}`;
        recordAiTelemetry({
          status: 'error',
          provider,
          model,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          errorMessage: lastError,
          userEmail: params.userEmail,
        });
        return localFallback;
      }
      const json = await res.json();
      rawJsonText = json?.choices?.[0]?.message?.content;
      promptTokens = Number(json?.usage?.prompt_tokens) || 0;
      completionTokens = Number(json?.usage?.completion_tokens) || 0;
      totalTokens = Number(json?.usage?.total_tokens) || promptTokens + completionTokens;
    } else {
      const requestedModel = cfgModel?.trim() || 'gemini-3.5-flash-lite';
      const candidateModels = Array.from(
        new Set([requestedModel, 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3-flash-preview'])
      );
      const geminiContents = [
        {
          role: 'user',
          parts: [{ text: systemInstruction }],
        },
        ...params.history.map((m) => {
          const parts: any[] = [];
          if (m.text?.trim()) {
            parts.push({ text: m.text });
          }
          if (m.imageBase64) {
            parts.push({ inlineData: { mimeType: 'image/jpeg', data: m.imageBase64 } });
          }
          if (m.audioBase64) {
            parts.push({ inlineData: { mimeType: 'audio/mp4', data: m.audioBase64 } });
            if (!m.text?.trim()) {
              parts.push({ text: 'Please listen to this voice message (Kurdish Sorani, Arabic, or English) and respond in the same language.' });
            }
          }
          if (parts.length === 0) parts.push({ text: '...' });
          return {
            role: m.role === 'user' ? 'user' : 'model',
            parts,
          };
        }),
      ];

      for (const model of candidateModels) {
        modelUsed = model;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: geminiContents,
              generationConfig: {
                temperature: 0.55,
                responseMimeType: 'application/json',
              },
            }),
          }
        );
        if (res.ok) {
          const json = await res.json();
          rawJsonText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          promptTokens = Number(json?.usageMetadata?.promptTokenCount) || 0;
          completionTokens = Number(json?.usageMetadata?.candidatesTokenCount) || 0;
          totalTokens = Number(json?.usageMetadata?.totalTokenCount) || promptTokens + completionTokens;
          if (rawJsonText) break;
        } else {
          const errText = await res.text().catch(() => '');
          lastError = `Gemini (${model}) HTTP ${res.status}: ${errText.slice(0, 180)}`;
        }
      }
    }

    if (!rawJsonText) {
      recordAiTelemetry({
        status: 'error',
        provider,
        model: modelUsed,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        errorMessage: lastError || 'Empty AI response',
        userEmail: params.userEmail,
      });
      return localFallback;
    }

    const cleaned = rawJsonText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    recordAiTelemetry({
      status: 'ok',
      provider,
      model: modelUsed,
      promptTokens,
      completionTokens,
      totalTokens,
      userEmail: params.userEmail,
    });

    return {
      reply:
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : localFallback.reply,
      choices: Array.isArray(parsed.choices)
        ? parsed.choices.filter((c: unknown) => typeof c === 'string').slice(0, 4)
        : localFallback.choices,
      plan: parsed.plan ? sanitizeAiPlan(parsed.plan, fallbackPlan) : null,
      source: provider,
      modelUsed,
      hasError: false,
    };
  } catch (err: any) {
    recordAiTelemetry({
      status: 'error',
      provider,
      model: cfgModel?.trim() || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite'),
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      errorMessage: err?.message ? String(err.message).slice(0, 180) : 'Network or JSON parse error',
      userEmail: params.userEmail,
    });
    return localFallback;
  }
}
