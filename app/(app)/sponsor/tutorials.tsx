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
  const [filter, setFilter] = useState<'all' | 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube'>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const writtenGuides = useMemo(
    () => [
      {
        id: 'general' as const,
        color: '#D4AF37',
        title: isAr ? 'كيف يعمل نظام السبونسر؟' : isKu ? 'چۆن سیستەمی سپۆنسەر کاردەکات؟' : 'How Sponsor Works',
        steps: isKu
          ? [
              '١. سەرەتا لە بەشی «زیادکردنی باڵانس» باڵانسەکەت زیاد بکە (FIB / Qi / FastPay / AsiaPay).',
              '٢. پاشان بڕۆ بۆ «دروستکردنی سپۆنسەر»، پلاتفۆرم، شار، تەمەن، بودجە و ماوە دیاری بکە و بینێرە.',
              '٣. هەر کە تیمەکەمان سپۆنسەرەکەت چالاک دەکات، لە «مێژووی پۆستەکان» بە شێوەی LIVE بینەر، گەیشتن، کرتە و نامەکان دەبینیت.',
            ]
          : [
              '1. Top up your Sponsor wallet first (FIB / Qi / FastPay / AsiaPay).',
              '2. Create a campaign by selecting platform, cities, age, budget & duration.',
              '3. Once activated, track Views, Reach, Clicks & Messages LIVE inside Sponsored Posts.',
            ],
      },
      {
        id: 'instagram' as const,
        color: '#E1306C',
        title: isAr ? 'إنستغرام (Partnership Code أو بارتنر)' : isKu ? 'ئینستاگرام (کۆدی Partnership یان پارتنەر)' : 'Instagram (Partnership Code or Partner)',
        steps: isKu
          ? [
              '• ڕێگای یەکەم (بێ پارتنەر): لەسەر پۆست/ڕیلزەکەت لە ئینستاگرام بچۆرە ••• → Partnership label & ads → Get partnership ad code و کۆدەکە لە فۆڕمی سپۆنسەر دابنێ.',
              '• ڕێگای دووەم (بە پارتنەر): لە Meta Business Suite پەیجەکەت بۆ Business ID: 416069375474086 وەک Partner زیاد بکە.',
              '• ئامانجەکان: بینەر (Views)، ئەکتیڤ، نامە (DM)، یان سەردانی پڕۆفایل.',
            ]
          : [
              '• Option 1 (No Partner): On your IG post tap ••• → Partnership label & ads → Get partnership ad code and paste it.',
              '• Option 2 (Partner): Add Business ID 416069375474086 as Partner in Meta Business Suite.',
              '• Objectives: Views, Engagement, Messages (DM), or Profile Visits.',
            ],
      },
      {
        id: 'facebook' as const,
        color: '#1877F2',
        title: isAr ? 'فيسبوك (لينك البوست أو بارتنر)' : isKu ? 'فەیسبووک (لینک یان پارتنەر)' : 'Facebook (Post Link or Partner)',
        steps: isKu
          ? [
              '• بۆ سەردان و ترافیک: تەنها لینکی پۆستەکە بنێرە.',
              '• بۆ نامە (Messenger / WhatsApp) و کارلێکی ڕاستەوخۆ لەسەر پەیجەکەت: پەیجی فەیسبووکەکەت وەک Partner زیاد بکە بۆ Business ID: 416069375474086.',
              '• بۆ FB & IG پێکەوە: پەیجی فەیسبووک بە ئینستاگرام ببەستەرەوە و بە یەک بودجە هەردووکیان بڕوات.',
            ]
          : [
              '• For Traffic/Clicks: Simply paste your Facebook post URL.',
              '• For Messages/Engagement directly on your Page: Add Business ID 416069375474086 as a Partner.',
              '• For FB & IG together: Link your FB Page to Instagram and run both under one budget.',
            ],
      },
      {
        id: 'tiktok' as const,
        color: '#EC4899',
        title: isAr ? 'تيك توك (Spark Ad Code)' : isKu ? 'تیکتۆک (کۆدی Spark Ad)' : 'TikTok (Spark Ad Code)',
        steps: isKu
          ? [
              '١. لە تیکتۆک بچۆرە سەر ڤیدیۆکەت → ••• → Ad settings → Authorization چالاک بکە.',
              '٢. ماوەکەی هەڵبژێرە (وەک 30 ڕۆژ) و Generate Code بکە.',
              '٣. کۆدەکە لە فۆڕمی دروستکردنی سپۆنسەر دابنێ لەگەڵ لینکی ڤیدیۆکە — پێویست بە پاسۆرد ناکات!',
            ]
          : [
              '1. On your TikTok video tap ••• → Ad settings → turn on Ad authorization.',
              '2. Choose duration (e.g. 30 days) and tap Generate Code.',
              '3. Paste the Spark Code and video URL in Froshiar — no password needed!',
            ],
      },
      {
        id: 'youtube' as const,
        color: '#EF4444',
        title: isAr ? 'يوتيوب (رابط الفيديو)' : isKu ? 'یوتیوب (لینکی ڤیدیۆ)' : 'YouTube (Video Link)',
        steps: isKu
          ? [
              '١. لینکی ڤیدیۆی یوتیوب یان Shortsـەکەت کۆپی بکە.',
              '٢. لە دروستکردنی سپۆنسەر پلاتفۆرمی یوتیوب هەڵبژێرە و لینکەکە دابنێ.',
              '٣. ڕیکلامەکە لە Google Ads بۆ کوردستان و عێراق بە پێی تەمەن و شار بڵاودەکرێتەوە.',
            ]
          : [
              '1. Copy your YouTube video or Shorts URL.',
              '2. Select YouTube in Create Campaign and paste the link.',
              '3. Your ad runs via Google Ads targeting your selected cities and age range.',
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
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: g.color }} />
              <Text style={[{ fontSize: 14.5, fontWeight: '800', color: colors.black, flex: 1, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {g.title}
              </Text>
            </View>
            <View style={{ gap: 6 }}>
              {g.steps.map((s, idx) => (
                <Text
                  key={idx}
                  style={[{ fontSize: 12.5, lineHeight: 20, color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}
                >
                  {s}
                </Text>
              ))}
            </View>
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
