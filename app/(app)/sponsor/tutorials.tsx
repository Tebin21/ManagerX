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
  const [filter, setFilter] = useState<'all' | 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube'>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [copiedPartnerId, setCopiedPartnerId] = useState(false);

  const writtenGuides = useMemo(
    () => [
      {
        id: 'general' as const,
        color: '#D4AF37',
        title: isAr ? 'كيف يعمل نظام السبونسر؟' : isKu ? 'چۆن سیستەمی سپۆنسەر کاردەکات؟' : 'How Sponsor Works',
        steps: isKu
          ? [
              'سەرەتا لە بەشی زیادکردنی باڵانس، باڵانسەکەت پڕبکەرەوە بە یەکێک لە ڕێگاکانی FIB، Qi، FastPay یان AsiaPay.',
              'پاشان بڕۆ بۆ دروستکردنی سپۆنسەر؛ پلاتفۆرم، شار، تەمەن، بودجە و ماوە دیاری بکە و داواکارییەکە بنێرە.',
              'هەر کە تیمەکەمان سپۆنسەرەکەت چالاک دەکات، لە مێژووی پۆستەکاندا بە شێوەی LIVE ژمارەی بینەر، گەیشتن، کرتە و نامەکان دەبینیت.',
            ]
          : [
              'Top up your Sponsor wallet first using FIB, Qi, FastPay, or AsiaPay.',
              'Open Create Campaign, choose your platform, cities, age range, budget & duration, and submit.',
              'Once our team activates your campaign, track Views, Reach, Clicks & Messages LIVE in Sponsored Posts.',
            ],
      },
      {
        id: 'instagram' as const,
        color: '#E1306C',
        title: isAr ? 'إنستغرام (كود Partnership أو بارتنر)' : isKu ? 'ئینستاگرام — کام شێوازە باشترە؟' : 'Instagram — Which Method is Best?',
        steps: isKu
          ? [
              'شێوازی ١ — کۆدی Partnership (خێراترین و بێ پارتنەر): لەسەر پۆست یان ڕیلزەکەت لە ئینستاگرام بچۆرە سەر سێ خاڵەکە ← Partnership label & ads ← Get partnership ad code، پاشان کۆدەکە لە فۆڕمی سپۆنسەر دابنێ.',
              'شێوازی ٢ — پارتنەر (باشترین بۆ نامە و بەردەوامی): لە Meta Business Suite پەیجەکەت بکە بە پارتنەر بۆ Business ID: 416069375474086. بەم شێوەیە پەیجەکەت پارێزراو دەبێت و بۆ هەموو پۆستەکانی داهاتووش پێویستت بە کۆد نابێت.',
              'کامیان باشترە؟ ئەگەر تەنها بۆ یەک پۆست بێت کۆدی Partnership ئاسانترە؛ بەڵام ئەگەر بەردەوام سپۆنسەر دەکەیت و دەتەوێت نامە و کارلێک و ئاماری وردت بۆ بێت، پارتنەر زۆر باشترە.',
            ]
          : [
              'Method 1 — Partnership Code (Fastest, no Partner needed): Tap ••• on your IG post → Partnership label & ads → Get partnership ad code and paste it.',
              'Method 2 — Partner Access (Best for ongoing ads & DMs): Add Business ID 416069375474086 as a Partner in Meta Business Suite.',
              'Which is better? Partnership Code is great for a single post; Partner Access is best if you run ads regularly with DMs and engagement.',
            ],
        showPartnerCopy: true,
      },
      {
        id: 'facebook' as const,
        color: '#1877F2',
        title: isAr ? 'فيسبوك (خطوات ربط البارتنر)' : isKu ? 'فەیسبووک و پارتنەر — هەنگاو بە هەنگاو' : 'Facebook & Partner — Step by Step',
        steps: isKu
          ? [
              'بۆ ترافیک و سەردان: تەنها ناردنی لینکی پۆستەکە بەسە.',
              'بۆ نامەی Messenger/WhatsApp و لایک و کارلێک لەسەر پەیجەکەت، پەیجەکەت بکە بە پارتنەر بەم ٤ هەنگاوە: ١) بڕۆ بۆ business.facebook.com ← Settings، ٢) بچۆرە Accounts ← Pages و پەیجەکەت هەڵبژێرە، ٣) کلیک لە Assign Partners بکە و Business ID: 416069375474086 بنووسە، ٤) مۆڵەتی Create Ads چالاک بکە و Save بکە.',
              'تێبینی گرنگ: لە دوای پارتنەرکردن هیچ پاسۆرد و ئەدمینییەکی تەواو نادەیت، تەنها ڕێگەی سپۆنسەرکردن دەدەیت و هەر کاتێک بتەوێت دەتوانیت لایببەیت.',
            ]
          : [
              'For Traffic/Clicks: Simply paste your Facebook post URL.',
              'For Messenger/WhatsApp DMs & Page Engagement: Open business.facebook.com → Settings → Accounts → Pages → Assign Partners → enter Business ID 416069375474086 and enable Create Ads.',
              'Safe & reversible: Partner access never shares your password and can be removed anytime.',
            ],
        showPartnerCopy: true,
      },
      {
        id: 'tiktok' as const,
        color: '#EC4899',
        title: isAr ? 'تيك توك (كود Spark Ad)' : isKu ? 'تیکتۆک — کۆدی Spark Ad' : 'TikTok — Spark Ad Code',
        steps: isKu
          ? [
              'لە ئەپی تیکتۆک بچۆرە سەر ڤیدیۆکەت و کلیک لە سێ خاڵەکە بکە، پاشان بچۆرە Ad settings.',
              'دووگمەی Ad authorization داگیرسێنە، ماوەکەی هەڵبژێرە (وەک 30 ڕۆژ) و Generate Code دابگرە.',
              'کۆدەکە لەگەڵ لینکی ڤیدیۆکە لە فۆڕمی سپۆنسەر دابنێ — بێ پارتنەر و بێ پاسۆرد سپۆنسەرەکە ڕاستەوخۆ لەسەر ڤیدیۆکەی خۆت دەڕوات.',
            ]
          : [
              'Open your TikTok video, tap ••• and select Ad settings.',
              'Turn on Ad authorization, pick a duration (e.g. 30 days), and tap Generate Code.',
              'Paste the Spark Code and video URL in Froshiar — your ad runs directly on your video without sharing any password.',
            ],
      },
      {
        id: 'youtube' as const,
        color: '#EF4444',
        title: isAr ? 'يوتيوب (رابط الفيديو)' : isKu ? 'یوتیوب — لینکی ڤیدیۆ' : 'YouTube — Video Link',
        steps: isKu
          ? [
              'لینکی ڤیدیۆی یوتیوب یان Shortsـەکەت کۆپی بکە.',
              'لە دروستکردنی سپۆنسەر پلاتفۆرمی یوتیوب هەڵبژێرە و لینکەکە دابنێ.',
              'ڕیکلامەکە لە Google Ads بۆ کوردستان و عێراق بە پێی تەمەن و شارە هەڵبژێردراوەکان بڵاودەکرێتەوە.',
            ]
          : [
              'Copy your YouTube video or Shorts URL.',
              'Select YouTube in Create Campaign and paste the link.',
              'Your ad runs on Google Ads targeting your selected cities and age range.',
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
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: g.color }} />
              <Text
                style={[
                  {
                    fontSize: 14.5,
                    fontWeight: '800',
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
            <View style={{ gap: 9 }}>
              {g.steps.map((s, idx) => (
                <View
                  key={idx}
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'flex-start',
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: `${g.color}22`,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: 2,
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
                        fontSize: 12.5,
                        lineHeight: 21,
                        color: colors.gray500,
                        textAlign,
                        writingDirection: isRTL ? 'rtl' : 'ltr',
                      },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                    ]}
                  >
                    {s}
                  </Text>
                </View>
              ))}
            </View>

            {g.showPartnerCopy && (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={async () => {
                  await Clipboard.setStringAsync('416069375474086');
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
                  paddingVertical: 9,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: `${g.color}44`,
                  backgroundColor: `${g.color}12`,
                }}
              >
                <Text
                  style={[
                    { fontSize: 12, fontWeight: '700', color: colors.black },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {isKu ? 'کۆپیکردنی Business IDـی پارتنەر:' : 'Copy Partner Business ID:'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name={copiedPartnerId ? 'checkmark' : 'copy-outline'} size={14} color={g.color} />
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: g.color }}>
                    {copiedPartnerId ? (isKu ? 'کۆپی کرا ✓' : 'Copied ✓') : '416069375474086'}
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
