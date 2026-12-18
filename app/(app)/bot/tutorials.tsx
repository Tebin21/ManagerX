import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  Linking,
  Platform,
  UIManager,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { useResponsive } from '@/hooks/useResponsive';

type TutorialCat = 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube';

interface WrittenGuide {
  titleKu: string;
  titleAr: string;
  titleEn: string;
  introKu: string;
  introAr: string;
  introEn: string;
  stepsKu: { title: string; desc: string }[];
  stepsAr: { title: string; desc: string }[];
  stepsEn: { title: string; desc: string }[];
  tipKu: string;
  tipAr: string;
  tipEn: string;
}

const WRITTEN_GUIDES: Record<TutorialCat, WrittenGuide> = {
  general: {
    titleKu: 'ڕێنمایی گشتی بەکارهێنانی بۆتەکەم',
    titleAr: 'الدليل العام لاستخدام البوت',
    titleEn: 'General Guide to My Bot',
    introKu: 'لێرەوە دەتوانیت بە ئاسانی هەموو هەژمارەکانت بە یەک بۆتی زیرەکەوە ببەستیتەوە بۆ پۆستکردن و وەڵامدانەوەی ئۆتۆماتیکی.',
    introAr: 'من هنا يمكنك ربط جميع حساباتك ببوت ذكي واحد للنشر والرد التلقائي بسهولة.',
    introEn: 'Connect all your social accounts to one smart AI bot for automated posting and replies.',
    stepsKu: [
      { title: '١. بەستنەوەی ئەکاونتەکان', desc: 'سەرەتا بچۆ بۆ بەشی «بەستنەوەی ئەکاونتەکان» و ناوی پەیج یان ئەکاونتەکانت چالاک بکە.' },
      { title: '٢. چالاککردنی وەڵامی ئۆتۆماتیکی', desc: 'وەڵامی کۆمێنت و نامەکان (DM) و ناردنی نرخی کاڵاکان دابگیرسێنە.' },
      { title: '٣. پۆستکردن بە زیرەکی دەستکرد', desc: 'لە بەشی «زیرەکی دەستکرد» وێنە یان بیرۆکەیەک بنێرە، بۆتەکە کاپشن و پۆستەکەت بۆ ئامادە دەکات.' },
      { title: '٤. چاودێری ڕاپۆرتەکان', desc: 'لە بەشی «ڕاپۆرت و ئامارەکان» بزانە چەند کۆمێنت و نامە لە لایەن بۆتەوە وەڵامدراونەتەوە.' },
    ],
    stepsAr: [
      { title: '١. ربط الحسابات', desc: 'اذهب إلى قسم «ربط الحسابات» وقم بتفعيل حساباتك وصفحاتك.' },
      { title: '٢. تفعيل الرد التلقائي', desc: 'فعّل الرد التلقائي على التعليقات والرسائل وإرسال أسعار المنتجات.' },
      { title: '٣. النشر بالذكاء الاصطناعي', desc: 'في قسم «الذكاء الاصطناعي» أرسل صورة أو فكرة وسيجهز البوت المنشور والوصف.' },
      { title: '٤. متابعة التقارير', desc: 'من «التقارير والإحصائيات» تابع عدد الردود والمنشورات بدقة.' },
    ],
    stepsEn: [
      { title: '1. Connect Accounts', desc: 'Open "Connect Accounts" and enable the social pages you want the bot to manage.' },
      { title: '2. Enable Auto-Replies', desc: 'Turn on automatic replies for comments, DMs, and product pricing.' },
      { title: '3. Post with AI', desc: 'In "AI Bot Assistant", send a photo or idea to generate and publish or schedule posts.' },
      { title: '4. Track Reports', desc: 'Monitor all published posts, comments replied, and DMs in "Bot Reports".' },
    ],
    tipKu: 'ئامۆژگاری: هەموو پرسیارەکانت بە کوردی، عەرەبی یان ئینگلیزی لە زیرەکی دەستکرد بکە؛ بۆتەکە بە هەمان زمان وەڵامت دەداتەوە.',
    tipAr: 'نصيحة: يمكنك التحدث مع الذكاء الاصطناعي بالكردية أو العربية أو الإنجليزية وسيفهمك مباشرة.',
    tipEn: 'Tip: Chat with the AI in Kurdish, Arabic, or English — it automatically detects your language.',
  },
  instagram: {
    titleKu: 'چۆنیەتی بەکارهێنانی بۆت بۆ ئینستاگرام',
    titleAr: 'كيفية استخدام البوت مع إنستغرام',
    titleEn: 'How to Use My Bot with Instagram',
    introKu: 'بۆتەکەم یارمەتیت دەدات پۆست و ڕیلز بڵاوبکەیتەوە و وەڵامی کۆمێنت و نامەکان (DM) بدەیتەوە بە خۆکاری.',
    introAr: 'يساعدك البوت في نشر الصور والريلز والرد التلقائي على التعليقات والرسائل.',
    introEn: 'Automate Instagram posts, Reels, comment replies, and direct messages.',
    stepsKu: [
      { title: '١. هەژماری Business یان Creator', desc: 'دڵنیابە هەژماری ئینستاگرامەکەت لە Personalـەوە گۆڕدراوە بۆ Business یان Creator.' },
      { title: '٢. بەستنەوە بە پەیجی فەیسبووک', desc: 'لە ڕێکخستنی ئینستاگرام، ئەکاونتەکەت ببەستە بە پەیجێکی فەیسبووکەوە تا APIـی فەرمی کار بکات.' },
      { title: '٣. نووسینی ناوی هەژمار لە بۆتەکەم', desc: 'لە بەشی «بەستنەوەی ئەکاونتەکان» یوزەرنەیمەکەت (@username) بنووسە و دوگمەی بەستنەوە دابگرە.' },
      { title: '٤. پۆست و وەڵامی DM و کۆمێنت', desc: 'ئێستا دەتوانیت پۆست خشتە دابنێیت و بۆتەکە وەڵامی پرسیاری کڕیاران دەداتەوە.' },
    ],
    stepsAr: [
      { title: '١. حساب احترافي (Business)', desc: 'تأكد من تحويل حساب إنستغرام إلى حساب تجاري أو منشئ محتوى.' },
      { title: '٢. الربط بصفحة فيسبوك', desc: 'اربط حساب إنستغرام بصفحة فيسبوك من الإعدادات لتفعيل الأدوات الرسمية.' },
      { title: '٣. إضافة المعرّف في البوت', desc: 'اكتب اسم المستخدم (@username) في قسم «ربط الحسابات» وفعّل الربط.' },
      { title: '٤. النشر والرد التلقائي', desc: 'يمكنك الآن جدولة المنشورات وتفعيل الردود التلقائية على التعليقات والرسائل.' },
    ],
    stepsEn: [
      { title: '1. Switch to Professional Account', desc: 'Make sure your Instagram is set to a Business or Creator account.' },
      { title: '2. Link a Facebook Page', desc: 'Connect your Instagram to your Facebook Page in settings for official API access.' },
      { title: '3. Add Handle in My Bot', desc: 'Enter your @username in "Connect Accounts" and toggle Instagram ON.' },
      { title: '4. Publish & Auto-Reply', desc: 'Schedule Reels/posts and let AI answer customer comments and DMs.' },
    ],
    tipKu: 'ئەگەر کڕیار لە کۆمێنت بنووسێت «نرخ چەندە؟»، بۆتەکە ڕاستەوخۆ نرخ و زانیاری بۆ دەنێرێت.',
    tipAr: 'عندما يسأل العميل في التعليقات عن السعر، يرد البوت تلقائياً بالسعر والتفاصيل.',
    tipEn: 'When a customer asks for the price in comments, the bot replies instantly with details.',
  },
  facebook: {
    titleKu: 'چۆنیەتی بەکارهێنانی بۆت بۆ فەیسبووک',
    titleAr: 'كيفية استخدام البوت مع فيسبوك',
    titleEn: 'How to Use My Bot with Facebook',
    introKu: 'بەڕێوەبردنی پەیجی فەیسبووک، بڵاوکردنەوەی پۆست و ڤیدیۆ، و وەڵامدانەوەی مەسنجەر و کۆمێنت بە زیرەکی دەستکرد.',
    introAr: 'إدارة صفحة فيسبوك، نشر المنشورات والفيديوهات، والرد على ماسنجر والتعليقات تلقائياً.',
    introEn: 'Manage your Facebook Page posts, comments, and Messenger conversations automatically.',
    stepsKu: [
      { title: '١. هەبوونی پەیجی فەیسبووک', desc: 'دڵنیابە ئەکاونتەکەت ئەدمینی (Full Control) پەیجە بازرگانییەکەتە.' },
      { title: '٢. بەستنەوەی پەیج لە بۆتەکەم', desc: 'لە بەشی «بەستنەوەی ئەکاونتەکان» لینکی پەیجەکەت بنووسە و فەیسبووک چالاک بکە.' },
      { title: '٣. وەڵامی کۆمێنت و مەسنجەر', desc: 'بۆتەکە بە زمانی کڕیار (کوردی، عەرەبی، ئینگلیزی) وەڵامی مەسنجەر و کۆمێنت دەداتەوە.' },
      { title: '٤. خشتەدانانی پۆست', desc: 'پۆستەکانی هەفتە بە یەکجار لە ڕێگەی زیرەکی دەستکردەوە ئامادە بکە و کاتیان بۆ دابنێ.' },
    ],
    stepsAr: [
      { title: '١. امتلاك صفحة فيسبوك', desc: 'تأكد من أنك مسؤول (Admin) في الصفحة التجارية.' },
      { title: '٢. ربط الصفحة في البوت', desc: 'أضف رابط الصفحة في قسم «ربط الحسابات» وقم بتفعيل فيسبوك.' },
      { title: '٣. ردود التعليقات وماسنجر', desc: 'يرد البوت تلقائياً على رسائل ماسنجر والتعليقات بنفس لغة العميل.' },
      { title: '٤. جدولة المنشورات', desc: 'جهز منشورات الأسبوع دفعة واحدة عبر الذكاء الاصطناعي وجدولها.' },
    ],
    stepsEn: [
      { title: '1. Page Admin Access', desc: 'Ensure your account has Admin access to your Facebook Business Page.' },
      { title: '2. Connect Page in My Bot', desc: 'Add your page link in "Connect Accounts" and enable Facebook.' },
      { title: '3. Messenger & Comments', desc: 'Auto-reply to Messenger chats and post comments in the customer language.' },
      { title: '4. Schedule Content', desc: 'Generate and schedule an entire week of posts using the AI assistant.' },
    ],
    tipKu: 'دەتوانیت لە ڕێکخستنی ئەکاونتەکان بڕیار بدەیت بۆت نرخی کاڵاکان بنێرێت یان تەنها زانیاری گشتی بدات.',
    tipAr: 'يمكنك التحكم من إعدادات البوت بإرسال الأسعار تلقائياً أو الاكتفاء بالرد العام.',
    tipEn: 'You can toggle automatic price sharing anytime inside Connect Accounts.',
  },
  tiktok: {
    titleKu: 'چۆنیەتی بەکارهێنانی بۆت بۆ تیکتۆک',
    titleAr: 'كيفية استخدام البوت مع تيك توك',
    titleEn: 'How to Use My Bot with TikTok',
    introKu: 'ڤیدیۆی تیکتۆکەکانت بە کاپشن و هاشتاگی ترێند بڵاوبکەرەوە و کۆمێنتەکان بە خۆکاری وەڵام بدەرەوە.',
    introAr: 'انشر فيديوهات تيك توك مع وصف وهاشتاغات الترند ورد على التعليقات تلقائياً.',
    introEn: 'Publish TikTok videos with AI trend hashtags and automate video comment replies.',
    stepsKu: [
      { title: '١. گۆڕینی هەژمار بۆ Business', desc: 'لە ڕێکخستنی تیکتۆک (Manage Account) بیگۆڕە بۆ Business Account بۆ ئەوەی تایبەتمەندییەکان بکرێنەوە.' },
      { title: '٢. چالاککردنی تیکتۆک لە بۆتەکەم', desc: 'لە «بەستنەوەی ئەکاونتەکان» یوزەرنەیمی تیکتۆکەکەت بنووسە و چالاکی بکە.' },
      { title: '٣. نووسینی کاپشن و هاشتاگ', desc: 'بە AI بڵێ دەربارەی چ بەرهەمێکە، بۆتەکە باشترین هاشتاگی عێراق و کوردستانت بۆ دادەنێت.' },
      { title: '٤. وەڵامی کۆمێنتەکان', desc: 'وەڵامدانەوەی خێرای کۆمێنتەکان دەبێتە هۆی ئەوەی ڤیدیۆکەت زیاتر بچێتە ناو For You (FYP).' },
    ],
    stepsAr: [
      { title: '١. التحويل إلى حساب تجاري', desc: 'حوّل حساب تيك توك إلى Business Account من إعدادات الحساب.' },
      { title: '٢. تفعيل تيك توك في البوت', desc: 'أضف معرّف تيك توك في «ربط الحسابات» وقم بتفعيله.' },
      { title: '٣. كتابة الوصف والهاشتاغات', desc: 'اطلب من الذكاء الاصطناعي كتابة وصف جذاب مع أفضل الهاشتاغات.' },
      { title: '٤. الرد السريع على التعليقات', desc: 'الرد التلقائي على التعليقات يرفع تفاعل الفيديو ويزيد المشاهدات.' },
    ],
    stepsEn: [
      { title: '1. Switch to Business Account', desc: 'Enable Business Account in TikTok settings to unlock creator & API tools.' },
      { title: '2. Connect in My Bot', desc: 'Enter your TikTok @handle in "Connect Accounts" and turn it ON.' },
      { title: '3. AI Captions & Hashtags', desc: 'Describe your product to AI to get localized, high-reach hashtags.' },
      { title: '4. Boost FYP with Replies', desc: 'Fast automated comment replies help push your videos to more viewers.' },
    ],
    tipKu: 'ئامۆژگاری: وەڵامدانەوەی خێرا لە ١٥ خولەکی یەکەمی دوای پۆستدا بینەری ڤیدیۆکە بەرز دەکاتەوە.',
    tipAr: 'نصيحة: الرد السريع في أول ١٥ دقيقة بعد النشر يضاعف فرص انتشار الفيديو.',
    tipEn: 'Tip: Replying to comments within the first 15 minutes boosts TikTok reach.',
  },
  youtube: {
    titleKu: 'چۆنیەتی بەکارهێنانی بۆت بۆ یوتیوب',
    titleAr: 'كيفية استخدام البوت مع يوتيوب',
    titleEn: 'How to Use My Bot with YouTube',
    introKu: 'بڵاوکردنەوەی YouTube Shorts و ڤیدیۆ بە ناونیشان و وەسفی گەڕانی باش (SEO) و وەڵامدانەوەی کۆمێنتەکان.',
    introAr: 'نشر YouTube Shorts والفيديوهات بعناوين ووصف متوافق مع البحث والرد على التعليقات.',
    introEn: 'Publish YouTube Shorts and videos with SEO titles, descriptions, and comment replies.',
    stepsKu: [
      { title: '١. ئامادەکردنی کەناڵی یوتیوب', desc: 'دڵنیابە کەناڵەکەت پشتڕاست کراوەتەوە (Verified) بۆ بارکردنی ڤیدیۆ و Shorts.' },
      { title: '٢. بەستنەوەی کەناڵ لە بۆتەکەم', desc: 'لە بەشی «بەستنەوەی ئەکاونتەکان» ناوی کەناڵەکەت بنووسە و یوتیوب چالاک بکە.' },
      { title: '٣. ناونیشان و وەسفی SEO', desc: 'زیرەکی دەستکرد ناونیشان و وەسفی گونجاو دەنووسێت بۆ ئەوەی لە گەڕاندا زوو بدۆزرێتەوە.' },
      { title: '٤. وەڵامدانەوەی کۆمێنت', desc: 'هەر کەسێک پرسیار لەسەر ڤیدیۆکەت بکات، بۆتەکە وەڵامی دەداتەوە.' },
    ],
    stepsAr: [
      { title: '١. تجهيز قناة يوتيوب', desc: 'تأكد من تفعيل وتوثيق قناتك لرفع الفيديوهات والمقاطع القصيرة.' },
      { title: '٢. ربط القناة في البوت', desc: 'أضف معرّف القناة في «ربط الحسابات» وقم بتفعيل يوتيوب.' },
      { title: '٣. عناوين ووصف SEO', desc: 'يكتب الذكاء الاصطناعي عناوين ووصفاً قوياً للظهور في نتائج البحث.' },
      { title: '٤. الرد على التعليقات', desc: 'يرد البوت تلقائياً على أسئلة المشاهدين أسفل كل فيديو.' },
    ],
    stepsEn: [
      { title: '1. Verify Your Channel', desc: 'Ensure your YouTube channel is verified for uploading Shorts and videos.' },
      { title: '2. Connect in My Bot', desc: 'Add your channel handle in "Connect Accounts" and toggle YouTube ON.' },
      { title: '3. SEO Titles & Descriptions', desc: 'Let AI craft keyword-rich titles and descriptions for higher search rank.' },
      { title: '4. Automated Replies', desc: 'Answer viewer questions in the comments automatically.' },
    ],
    tipKu: 'بۆ فرۆشتن، باشترین ڕێگا دانانی ڤیدیۆی کورتی ٣٠ چرکەییە لە YouTube Shorts بە ناونیشانی ڕوون.',
    tipAr: 'للمبيعات، أفضل طريقة هي نشر مقاطع Shorts قصيرة (٣٠ ثانية) بعنوان واضح.',
    tipEn: 'For sales, short 30-second YouTube Shorts with clear product titles perform best.',
  },
};

function getNativeWebView(): React.ComponentType<any> | null {
  if (Platform.OS === 'web') return null;
  try {
    const hasNative = Boolean(UIManager.getViewManagerConfig?.('RNCWebView'));
    if (!hasNative) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-webview');
    return mod?.WebView || mod?.default || null;
  } catch {
    return null;
  }
}

const CATEGORIES: {
  id: TutorialCat;
  isFroshiarLogo?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  color?: string;
}[] = [
  { id: 'general', isFroshiarLogo: true },
  { id: 'tiktok', icon: 'logo-tiktok', color: '#111827' },
  { id: 'instagram', icon: 'logo-instagram', color: '#E1306C' },
  { id: 'facebook', icon: 'logo-facebook', color: '#1877F2' },
  { id: 'youtube', icon: 'logo-youtube', color: '#FF0000' },
];

const buildYouTubeEmbedHtml = (videoId: string) => `
<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 100%; height: 100%; background: #000; overflow: hidden; }
      iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    </style>
  </head>
  <body>
    <iframe
      src="https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=https://froshiar.store"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
  </body>
</html>
`;

const extractYoutubeId = (url: string): string | null => {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
};

export default function BotTutorialsScreen() {
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const { width: windowWidth } = useWindowDimensions();
  const { isTablet, contentContainerStyle } = useResponsive();
  const isKu = language === 'ku';
  const isAr = language === 'ar';

  const botTutorials = useSponsorStore((s) => s.settings.botTutorials);
  const botTutorialPlatforms = useSponsorStore((s) => s.settings.botTutorialPlatforms);

  const visibleCategories = useMemo(() => {
    return CATEGORIES.filter((cat) => botTutorialPlatforms?.[cat.id] !== false);
  }, [botTutorialPlatforms]);

  const [selectedCategory, setSelectedCategory] = useState<TutorialCat>('general');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const NativeWebView = useMemo(() => getNativeWebView(), []);

  useEffect(() => {
    if (visibleCategories.length > 0 && !visibleCategories.some((c) => c.id === selectedCategory)) {
      setSelectedCategory(visibleCategories[0].id);
      setPlayingId(null);
    }
  }, [visibleCategories, selectedCategory]);

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';

  const filtered = useMemo(() => {
    return (botTutorials || []).filter((item) => {
      if (selectedCategory === 'general') {
        return !item.platform || item.platform === 'general';
      }
      return item.platform === selectedCategory;
    });
  }, [botTutorials, selectedCategory]);

  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';

  const navMaxWidth = isTablet ? Math.min(windowWidth - 32, 680) : windowWidth - 32;
  const catCount = Math.max(visibleCategories.length, 1);
  const catGap = isTablet ? 12 : 10;
  const rawBtnSize = Math.floor((navMaxWidth - catGap * (catCount - 1)) / catCount);
  const catBtnSize = Math.max(44, Math.min(isTablet ? 64 : 56, rawBtnSize));

  const handleOpenExternal = (url?: string) => {
    if (!url) return;
    Haptics.selectionAsync().catch(() => {});
    Linking.openURL(url).catch(() => {});
  };

  const guide = WRITTEN_GUIDES[selectedCategory];
  const guideTitle = isAr ? guide.titleAr : isKu ? guide.titleKu : guide.titleEn;
  const guideIntro = isAr ? guide.introAr : isKu ? guide.introKu : guide.introEn;
  const guideSteps = isAr ? guide.stepsAr : isKu ? guide.stepsKu : guide.stepsEn;
  const guideTip = isAr ? guide.tipAr : isKu ? guide.tipKu : guide.tipEn;

  const renderWrittenGuide = () => (
    <View style={[styles.guideCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
      <View style={[styles.guideHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={[styles.guideBadge, { backgroundColor: `${colors.primary}20` }]}>
          <Ionicons name="book-outline" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <Text style={[styles.guideTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
            {guideTitle}
          </Text>
          <Text style={[styles.guideIntro, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
            {guideIntro}
          </Text>
        </View>
      </View>

      <View style={styles.stepsList}>
        {guideSteps.map((st, idx) => (
          <View
            key={idx}
            style={[
              styles.stepItem,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: borderCol,
              },
            ]}
          >
            <Text style={[styles.stepTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
              {st.title}
            </Text>
            <Text style={[styles.stepDesc, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {st.desc}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={[
          styles.tipBox,
          {
            backgroundColor: isDark ? '#D4AF3718' : '#FEF9C3',
            borderColor: `${colors.primary}40`,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Ionicons name="bulb-outline" size={18} color={colors.primary} style={{ marginTop: 2 }} />
        <Text style={[styles.tipText, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
          {guideTip}
        </Text>
      </View>
    </View>
  );

  const renderVideos = () =>
    filtered.map((item) => {
      const ytId = extractYoutubeId(item.videoUrl || '');
      const isPlaying = playingId === item.id && !!ytId;
      const title = isKu ? item.titleKu : isAr ? item.titleAr || item.titleEn : item.titleEn;
      const desc = isKu ? item.descKu : isAr ? item.descAr || item.descEn : item.descEn;
      return (
        <View key={item.id} style={[styles.tutorialCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.tutorialHeader}>
            <Text style={[styles.tutorialTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
              {title}
            </Text>
            {!!desc && (
              <Text style={[styles.tutorialDesc, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
                {desc}
              </Text>
            )}
          </View>

          <View style={[styles.playerFrame, { borderColor: borderCol }]}>
            {isPlaying && ytId && NativeWebView ? (
              <NativeWebView
                source={{ html: buildYouTubeEmbedHtml(ytId) }}
                style={styles.webview}
                allowsFullscreenVideo
                allowsInlineMediaPlayback
                javaScriptEnabled
                domStorageEnabled
              />
            ) : (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  if (ytId && NativeWebView) {
                    setPlayingId(item.id);
                  } else {
                    handleOpenExternal(item.videoUrl);
                  }
                }}
                style={styles.thumbPlaceholder}
              >
                {ytId ? (
                  <Image
                    source={{ uri: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` }}
                    style={styles.thumbImg}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={styles.playOverlay}>
                  <View style={[styles.playCircle, { backgroundColor: colors.primary }]}>
                    <Ionicons name="play" size={26} color="#FFFFFF" />
                  </View>
                </View>
              </TouchableOpacity>
            )}
          </View>
        </View>
      );
    });

  return (
    <View style={[styles.root, { backgroundColor: colors.gray50 }]}>
      <AppHeader title={isKu ? 'فێرکارییەکانی بۆتەکەم' : 'My Bot Tutorials'} />

      {/* Responsive Platform Icon Tabs (only visible platforms from Admin Panel) */}
      {visibleCategories.length > 0 && (
        <View style={[styles.categoryWrap, contentContainerStyle]}>
          <View
            style={[
              styles.categoryBar,
              {
                gap: catGap,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            {visibleCategories.map((cat) => {
              const active = selectedCategory === cat.id;
              const iconCol = active
                ? '#FFFFFF'
                : cat.id === 'tiktok'
                  ? isDark
                    ? '#F8FAFC'
                    : '#111827'
                  : cat.color || colors.primary;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedCategory(cat.id);
                    setPlayingId(null);
                  }}
                  activeOpacity={0.85}
                  style={[
                    styles.categoryBtn,
                    {
                      width: catBtnSize,
                      height: catBtnSize,
                      backgroundColor: active ? colors.primary : cardBg,
                      borderColor: active ? colors.primary : borderCol,
                    },
                  ]}
                >
                  {cat.isFroshiarLogo ? (
                    <Image
                      source={require('@/assets/images/logo-icon.png')}
                      style={styles.froshiarLogo}
                      resizeMode="contain"
                    />
                  ) : (
                    <Ionicons name={cat.icon!} size={Math.round(catBtnSize * 0.42)} color={iconCol} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
        showsVerticalScrollIndicator={false}
      >
        {/* Videos on top when present; Written Guide on top when no videos */}
        {filtered.length > 0 ? (
          <>
            {renderVideos()}
            {renderWrittenGuide()}
          </>
        ) : (
          renderWrittenGuide()
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  categoryWrap: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  categoryBar: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryBtn: {
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  froshiarLogo: {
    width: 26,
    height: 26,
    borderRadius: 6,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  tutorialCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  tutorialHeader: {
    gap: 4,
  },
  tutorialTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  tutorialDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  playerFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    ...StyleSheet.absoluteFillObject,
  },
  playOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  guideHeaderRow: {
    alignItems: 'flex-start',
    gap: 12,
  },
  guideBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  guideIntro: {
    fontSize: 12.5,
    lineHeight: 19,
    marginTop: 4,
  },
  stepsList: {
    marginTop: 2,
  },
  stepItem: {
    paddingVertical: 10,
    gap: 3,
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  stepDesc: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  tipBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    alignItems: 'flex-start',
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
});
