import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Image,
  Platform,
  UIManager,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

function extractYouTubeId(url: string): string | null {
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
}

function buildYouTubeEmbedHtml(videoId: string): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <style>
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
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
</html>`;
}

function getNativeWebView(): React.ComponentType<any> | null {
  if (Platform.OS === 'web') return null;
  try {
    const hasNative = Boolean(UIManager.getViewManagerConfig?.('RNCWebView'));
    if (!hasNative) return null;
    const mod = require('react-native-webview');
    return mod?.WebView || mod?.default || null;
  } catch {
    return null;
  }
}

export default function SponsorTutorialsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const tutorials = useSponsorStore((s) => s.settings.tutorials);
  const partnerBusinessId = useSponsorStore((s) => s.settings.metaPartnerBusinessId) || '416069375474086';
  const [filter, setFilter] = useState<'all' | 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube'>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [copiedPartnerId, setCopiedPartnerId] = useState(false);

  const writtenGuides = useMemo(
    () => [
      {
        id: 'partner_best' as const,
        color: '#10B981',
        title: isAr
          ? 'أفضل طريقة: بارتنر مرة واحدة لفيسبوك وإنستغرام'
          : isKu
          ? 'باشترین ڕێگا: یەک جار پارتنەر بۆ فەیسبووک و ئینستاگرام'
          : 'Best Method: One-Time Partner for Facebook & Instagram',
        items: isKu
          ? [
              {
                heading: 'یەک جار پارتنەر بۆ هەردوو پلاتفۆرمەکە',
                body: 'تەنها یەک جار ئێمە بکە بە پارتنەر؛ بەم یەک هەنگاوە دەتوانین هەموو سپۆنسەرەکانی فەیسبووک و ئینستاگرام پێکەوە کۆنترۆڵ بکەین و بەڕێوەیببەین.',
                path: undefined,
              },
              {
                heading: 'ئاسانکاری و داتای ڕاستەوخۆ',
                body: 'ئەمە باشترین ڕێگایە چونکە پێویستت بە دەرهێنانی کۆدی نوێ نابێت بۆ پۆستەکانی داهاتوو، و ئامار و نامەکانت بە ڕاستەوخۆ بۆ دەگەڕێتەوە ناو ئەپەکە.',
                path: undefined,
              },
            ]
          : [
              {
                heading: 'One Setup for Both Platforms',
                body: 'Add us as a Partner once and we can manage both your Facebook and Instagram sponsorships together seamlessly.',
                path: undefined,
              },
              {
                heading: 'Best for Live Data & Future Posts',
                body: 'This is the best method because future posts need no extra codes and live metrics & messages sync directly back to your app.',
                path: undefined,
              },
            ],
        showPartnerCopy: true,
      },
      {
        id: 'general' as const,
        color: '#D4AF37',
        title: isAr ? 'كيف يعمل نظام السبونسر؟' : isKu ? 'چۆن سیستەمی سپۆنسەر کاردەکات؟' : 'How Sponsor Works',
        items: isKu
          ? [
              {
                heading: 'زیادکردنی باڵانس',
                body: 'سەرەتا لە بەشی زیادکردنی باڵانس، باڵانسەکەت پڕبکەرەوە بە یەکێک لە ڕێگاکانی فایب، کیو، فاستپەی یان ئاسیاپەی.',
                path: undefined,
              },
              {
                heading: 'دروستکردنی سپۆنسەر',
                body: 'پلاتفۆرم، شار، تەمەن، بودجە و ماوە دیاری بکە و داواکارییەکە بنێرە.',
                path: undefined,
              },
              {
                heading: 'چاودێری ڕاستەوخۆ',
                body: 'هەر کە تیمەکەمان سپۆنسەرەکەت چالاک دەکات، لە مێژووی پۆستەکاندا بە شێوەی لایڤ بینەر، گەیشتن، کرتە و نامەکان دەبینیت.',
                path: undefined,
              },
            ]
          : [
              {
                heading: 'Top Up Wallet',
                body: 'Add balance first using FIB, Qi, FastPay, or AsiaPay.',
                path: undefined,
              },
              {
                heading: 'Create Campaign',
                body: 'Choose platform, cities, age range, budget & duration, then submit.',
                path: undefined,
              },
              {
                heading: 'Live Tracking',
                body: 'Once activated, monitor Views, Reach, Clicks & Messages live in Sponsored Posts.',
                path: undefined,
              },
            ],
      },
      {
        id: 'instagram' as const,
        color: '#E1306C',
        title: isAr ? 'إنستغرام — أي طريقة أفضل؟' : isKu ? 'ئینستاگرام — کام شێوازە باشترە؟' : 'Instagram — Which Method is Best?',
        items: isKu
          ? [
              {
                heading: 'ڕێگای یەکەم: کۆدی هاوبەشی (خێراترین و بێ پارتنەر)',
                body: 'لەسەر پۆست یان ڕیلزەکەت لە ئینستاگرام بچۆرە سەر سێ خاڵەکە و ئەم بەشانە بکەرەوە، پاشان کۆدەکە لە فۆڕمی سپۆنسەر دابنێ:',
                path: '•••  →  Partnership label & ads  →  Get partnership ad code',
              },
              {
                heading: 'ڕێگای دووەم: پارتنەرکردن (باشترین بۆ نامە و بەردەوامی)',
                body: 'لە پەڕەی بزنسەکەت ئێمە بکە بە پارتنەر. بەم شێوەیە پەیجەکەت پارێزراو دەبێت و بۆ پۆستەکانی داهاتووش پێویستت بە کۆد نابێت.',
                path: undefined,
              },
              {
                heading: 'کامیان باشترە؟',
                body: 'ئەگەر بۆ یەک پۆست بێت کۆدی هاوبەشی خێراترە؛ بەڵام ئەگەر بەردەوام سپۆنسەر دەکەیت و دەتەوێت نامە و ئاماری وردت بۆ بێت، پارتنەر زۆر باشترە.',
                path: undefined,
              },
            ]
          : [
              {
                heading: 'Method 1: Partnership Code (Fastest, No Partner)',
                body: 'Open your Instagram post, tap the three dots, follow this path, and paste the code in Froshiar:',
                path: '•••  →  Partnership label & ads  →  Get partnership ad code',
              },
              {
                heading: 'Method 2: Partner Access (Best for Ongoing Ads & DMs)',
                body: 'Add us as a Partner once in Meta Business Suite so future campaigns never need new codes.',
                path: undefined,
              },
              {
                heading: 'Which is Better?',
                body: 'Partnership Code is fastest for a single post; Partner Access is best for regular ads and DM campaigns.',
                path: undefined,
              },
            ],
        showPartnerCopy: true,
      },
      {
        id: 'facebook' as const,
        color: '#1877F2',
        title: isAr ? 'فيسبوك — خطوات ربط البارتنر' : isKu ? 'فەیسبووک — هەنگاوەکانی پارتنەرکردن' : 'Facebook — Partner Setup Steps',
        items: isKu
          ? [
              {
                heading: 'بۆ ترافیک و سەردان',
                body: 'تەنها ناردنی لینکی پۆستەکە بەسە لە فۆڕمی دروستکردنی سپۆنسەر.',
                path: undefined,
              },
              {
                heading: 'بۆ نامە و کارلێک لەسەر پەیجەکەت',
                body: 'لە وێبسایتی بزنسەکەت ئەم هەنگاوانە جێبەجێ بکە و ئایدییەکەی خوارەوە دابنێ لەگەڵ چالاککردنی مۆڵەتی ڕیکلام:',
                path: 'business.facebook.com  →  Settings  →  Accounts  →  Pages  →  Assign Partners',
              },
              {
                heading: 'سەلامەتی تەواو',
                body: 'بە پارتنەرکردن هیچ پاسۆرد و ئەدمینییەکی تەواو نادەیت، تەنها ڕێگەی سپۆنسەرکردن دەدەیت و هەر کاتێک بتەوێت دەتوانیت لایببەیت.',
                path: undefined,
              },
            ]
          : [
              {
                heading: 'For Traffic & Clicks',
                body: 'Simply paste your Facebook post link in Create Campaign.',
                path: undefined,
              },
              {
                heading: 'For Messenger / WhatsApp & Page Engagement',
                body: 'Open Meta Business Suite, follow this path, enter our Business ID below, and enable Create Ads:',
                path: 'business.facebook.com  →  Settings  →  Accounts  →  Pages  →  Assign Partners',
              },
              {
                heading: 'Full Control & Safety',
                body: 'Partner access never shares your password and can be revoked anytime.',
                path: undefined,
              },
            ],
        showPartnerCopy: true,
      },
      {
        id: 'tiktok' as const,
        color: '#EC4899',
        title: isAr ? 'تيك توك — كود Spark Ad' : isKu ? 'تیکتۆک — دەرهێنانی کۆدی سپارک' : 'TikTok — Spark Ad Code',
        items: isKu
          ? [
              {
                heading: 'چالاککردنی مۆڵەتی ڕیکلام',
                body: 'لە ئەپی تیکتۆک بچۆرە سەر ڤیدیۆکەت و کلیک لە سێ خاڵەکە بکە، پاشان ئەم بەشە چالاک بکە:',
                path: '•••  →  Ad settings  →  Ad authorization (ON)  →  Generate Code',
              },
              {
                heading: 'دانان لە فرۆشیار',
                body: 'کۆدەکە لەگەڵ لینکی ڤیدیۆکە لە فۆڕمی سپۆنسەر دابنێ — بێ پارتنەر و بێ پاسۆرد سپۆنسەرەکە ڕاستەوخۆ لەسەر ڤیدیۆکەی خۆت دەڕوات.',
                path: undefined,
              },
            ]
          : [
              {
                heading: 'Generate Authorization Code',
                body: 'Open your TikTok video, tap the three dots, and enable authorization:',
                path: '•••  →  Ad settings  →  Ad authorization (ON)  →  Generate Code',
              },
              {
                heading: 'Paste in Froshiar',
                body: 'Paste the Spark Code with your video link — no password required.',
                path: undefined,
              },
            ],
      },
      {
        id: 'youtube' as const,
        color: '#EF4444',
        title: isAr ? 'يوتيوب — رابط الفيديو' : isKu ? 'یوتیوب — لینکی ڤیدیۆ' : 'YouTube — Video Link',
        items: isKu
          ? [
              {
                heading: 'لینکی ڤیدیۆ یان شۆرتس',
                body: 'تەنها لینکی ڤیدیۆکەت لە یوتیوب کۆپی بکە و لە فۆڕمی دروستکردنی سپۆنسەر دایبنێ.',
                path: undefined,
              },
              {
                heading: 'بڵاوکردنەوە لە کوردستان و عێراق',
                body: 'ڕیکلامەکە بە پێی شار و تەمەنە هەڵبژێردراوەکان پیشانی بینەران دەدرێت.',
                path: undefined,
              },
            ]
          : [
              {
                heading: 'Copy Video or Shorts Link',
                body: 'Simply copy your YouTube video URL and paste it in Create Campaign.',
                path: undefined,
              },
              {
                heading: 'Targeted Delivery',
                body: 'Your video ad runs across Kurdistan & Iraq for your selected cities and age range.',
                path: undefined,
              },
            ],
      },
    ],
    [isKu, isAr],
  );

  const visibleGuides = useMemo(() => {
    if (filter === 'all') return writtenGuides;
    return writtenGuides.filter((g) => g.id === filter);
  }, [writtenGuides, filter]);

  const NativeWebView = useMemo(() => getNativeWebView(), []);

  const filtered = useMemo(() => {
    if (filter === 'all') return tutorials;
    return tutorials.filter((t) => t.platform === filter);
  }, [tutorials, filter]);

  const handlePressVideo = (id: string, videoUrl: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (playingId === id) {
      setPlayingId(null);
      return;
    }

    if (Platform.OS === 'web' || NativeWebView) {
      setPlayingId(id);
      return;
    }

    // Fallback only if native binary has not been rebuilt yet
    if (videoUrl) {
      Linking.openURL(videoUrl).catch(() => {});
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'الشروحات' : isKu ? 'فێرکارییەکانی سپۆنسەر' : 'Sponsor Tutorials'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        {/* 5 Clean Icon Filters (Froshiar + TikTok + Instagram + Facebook + YouTube) */}
        <View style={[styles.iconsFilterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {(
            [
              { id: 'general' as const, color: '#D4AF37', isFroshiar: true },
              { id: 'tiktok' as const, icon: 'logo-tiktok' as const, color: '#EC4899' },
              { id: 'instagram' as const, icon: 'logo-instagram' as const, color: '#E1306C' },
              { id: 'facebook' as const, icon: 'logo-facebook' as const, color: '#1877F2' },
              { id: 'youtube' as const, icon: 'logo-youtube' as const, color: '#EF4444' },
            ]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.82}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilter((prev) => (prev === tab.id ? 'all' : tab.id));
                }}
                style={[
                  styles.iconFilterBtn,
                  {
                    backgroundColor: active
                      ? `${tab.color}1C`
                      : isDark
                      ? '#1E293B'
                      : '#FFFFFF',
                    borderColor: active
                      ? tab.color
                      : isDark
                      ? '#334155'
                      : '#E2E8F0',
                  },
                ]}
              >
                {tab.isFroshiar ? (
                  <Image
                    source={require('@/assets/images/logo-icon.png')}
                    style={{ width: 26, height: 26, borderRadius: 7 }}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons
                    name={tab.icon}
                    size={22}
                    color={active ? tab.color : isDark ? '#CBD5E1' : '#334155'}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Written Step-by-Step Guides (Always visible alongside uploaded videos) */}
        {visibleGuides.map((g) => (
          <PremiumCard key={`guide_${g.id}`} style={styles.tutCard}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: g.color }} />
              <Text
                style={[
                  {
                    fontSize: 15,
                    fontWeight: '900',
                    color: colors.black,
                    flex: 1,
                    textAlign,
                    writingDirection: isRTL ? 'rtl' : 'ltr',
                  },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {g.title}
              </Text>
            </View>

            <View style={{ gap: 10 }}>
              {g.items.map((item, idx) => (
                <View
                  key={idx}
                  style={{
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: isDark ? '#1E293B' : '#E2E8F0',
                    backgroundColor: isDark ? '#0B1220' : '#F8FAFC',
                    padding: 12,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: `${g.color}24`,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: g.color }}>
                        {idx + 1}
                      </Text>
                    </View>
                    <Text
                      style={[
                        {
                          flex: 1,
                          fontSize: 13,
                          fontWeight: '800',
                          color: colors.black,
                          textAlign,
                          writingDirection: isRTL ? 'rtl' : 'ltr',
                        },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                      ]}
                    >
                      {item.heading}
                    </Text>
                  </View>

                  <Text
                    style={[
                      {
                        fontSize: 12.2,
                        lineHeight: 20,
                        color: colors.gray500,
                        textAlign,
                        writingDirection: isRTL ? 'rtl' : 'ltr',
                      },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                    ]}
                  >
                    {item.body}
                  </Text>

                  {item.path && (
                    <View
                      style={{
                        marginTop: 2,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: isDark ? '#111827' : '#FFFFFF',
                        borderWidth: 1,
                        borderColor: `${g.color}38`,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: g.color,
                          textAlign: 'left',
                          writingDirection: 'ltr',
                        }}
                      >
                        {item.path}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>

            {g.showPartnerCopy && (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={async () => {
                  await Clipboard.setStringAsync(partnerBusinessId);
                  setCopiedPartnerId(true);
                  Haptics.selectionAsync().catch(() => {});
                  setTimeout(() => setCopiedPartnerId(false), 1800);
                }}
                style={{
                  marginTop: 12,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: `${g.color}44`,
                  backgroundColor: `${g.color}14`,
                }}
              >
                <Text
                  style={[
                    { fontSize: 12, fontWeight: '800', color: colors.black },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {isKu ? 'ئایدی پارتنەر (کلیک بکە بۆ کۆپی):' : 'Copy Partner Business ID:'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name={copiedPartnerId ? 'checkmark' : 'copy-outline'} size={14} color={g.color} />
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: g.color }}>
                    {copiedPartnerId ? (isKu ? 'کۆپی کرا ✓' : 'Copied ✓') : partnerBusinessId}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          </PremiumCard>
        ))}

        {filtered.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <View style={[styles.emptyIcon, { backgroundColor: 'rgba(212, 175, 55, 0.14)' }]}>
              <Ionicons name="play-circle-outline" size={40} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'فێرکارییەکان بەم زووانە دادەنرێن' : 'Tutorials Coming Soon'}
            </Text>
            <Text style={[styles.emptySub, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu
                ? 'هەر کاتێک ڤیدیۆ و فێرکاری نوێ لە ئەدمین پانێڵەوە زیادکران، ڕاستەوخۆ لێرە دەردەکەون.'
                : 'New video tutorials added from the Admin Panel will appear here automatically.'}
            </Text>
          </PremiumCard>
        ) : (
          filtered.map((item) => {
            const ytId = extractYouTubeId(item.videoUrl || '');
            const thumbUri = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null;
            const embedUrl = ytId
              ? `https://www.youtube.com/embed/${ytId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`
              : item.videoUrl;
            const isPlaying = playingId === item.id;

            return (
              <PremiumCard
                key={item.id}
                style={[
                  styles.tutCard,
                  isPlaying && { borderColor: colors.primary, borderWidth: 1.5 },
                ]}
              >
                {/* Title & Description ABOVE the video */}
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => handlePressVideo(item.id, item.videoUrl)}
                  style={{ marginBottom: 10 }}
                >
                  <Text
                    style={[
                      { fontSize: 15, fontWeight: '800', color: colors.black, textAlign },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                    ]}
                  >
                    {isAr ? item.titleAr || item.titleKu : isKu ? item.titleKu : item.titleEn || item.titleKu}
                  </Text>
                  {!!(item.descKu || item.descEn || item.descAr) && (
                    <Text
                      style={[
                        { fontSize: 12.5, color: colors.gray500, marginTop: 4, textAlign, lineHeight: 19 },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                      ]}
                    >
                      {isAr ? item.descAr || item.descKu : isKu ? item.descKu : item.descEn || item.descKu}
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Framed 16:9 In-App Video Box */}
                <View
                  style={[
                    styles.videoFrame,
                    {
                      borderColor: isPlaying
                        ? colors.primary
                        : isDark
                        ? 'rgba(212, 175, 55, 0.35)'
                        : 'rgba(212, 175, 55, 0.5)',
                      backgroundColor: '#0F172A',
                    },
                  ]}
                >
                  {isPlaying && embedUrl ? (
                    <>
                      {Platform.OS === 'web' ? (
                        <iframe
                          src={embedUrl}
                          style={{ width: '100%', height: '100%', border: 0 }}
                          allow="autoplay; encrypted-media; picture-in-picture"
                          allowFullScreen
                        />
                      ) : NativeWebView ? (
                        <NativeWebView
                          source={
                            ytId
                              ? {
                                  html: buildYouTubeEmbedHtml(ytId),
                                  baseUrl: 'https://froshiar.store',
                                }
                              : {
                                  uri: embedUrl,
                                  headers: { Referer: 'https://froshiar.store' },
                                }
                          }
                          originWhitelist={['*']}
                          style={{ flex: 1, backgroundColor: '#000000' }}
                          allowsInlineMediaPlayback
                          mediaPlaybackRequiresUserAction={false}
                          allowsFullscreenVideo
                          javaScriptEnabled
                          domStorageEnabled
                        />
                      ) : null}

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setPlayingId(null)}
                        style={styles.closeVideoBtn}
                      >
                        <Ionicons name="close" size={16} color="#FFFFFF" />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.88}
                      onPress={() => handlePressVideo(item.id, item.videoUrl)}
                      style={styles.thumbTouch}
                    >
                      {thumbUri ? (
                        <Image
                          source={{ uri: thumbUri }}
                          style={StyleSheet.absoluteFill}
                          resizeMode="cover"
                        />
                      ) : null}
                      <View style={styles.thumbOverlay} />

                      {/* Duration badge */}
                      {!!item.duration && (
                        <View
                          style={[
                            styles.durationBadge,
                            {
                              left: isRTL ? 10 : undefined,
                              right: isRTL ? undefined : 10,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' }}>
                            {item.duration}
                          </Text>
                        </View>
                      )}

                      {/* Center Gold Play Circle */}
                      <View style={[styles.centerPlayCircle, { backgroundColor: colors.primary }]}>
                        <Ionicons name="play" size={24} color="#0F172A" style={{ marginLeft: 2 }} />
                      </View>
                    </TouchableOpacity>
                  )}
                </View>
              </PremiumCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 14 },
  iconsFilterRow: {
    gap: 10,
    alignItems: 'center',
  },
  iconFilterBtn: {
    flex: 1,
    height: 48,
    borderRadius: 15,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  tutCard: {
    padding: 12,
    borderRadius: 22,
  },
  videoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbTouch: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
  },
  platformBadge: {
    position: 'absolute',
    top: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  durationBadge: {
    position: 'absolute',
    bottom: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  centerPlayCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  closeVideoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});
