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
    const model = params.aiModel?.trim() || 'gemini-2.5-flash';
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
