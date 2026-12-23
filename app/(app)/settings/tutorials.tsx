import React, { useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Image,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/settings/SettingsText';
import { SettingsHeader as AppHeader } from '@/components/settings/SettingsHeader';
import { SettingsBackground } from '@/components/settings/SettingsBackground';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { subscribeSponsorSettings } from '@/lib/sponsor/sponsorService';
import type { SponsorTutorialItem } from '@/lib/sponsor/types';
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
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 100%; height: 100%; background: #000; overflow: hidden; }
      iframe { width: 100%; height: 100%; border: 0; }
    </style>
  </head>
  <body>
    <iframe
      src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
  </body>
</html>`;
}

let WebViewComponent: any = null;
try {
  WebViewComponent = require('react-native-webview').WebView;
} catch {
  WebViewComponent = null;
}

export default function TutorialsScreen() {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const [tutorials, setTutorials] = useState<SponsorTutorialItem[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeSponsorSettings((s) => {
      setTutorials(Array.isArray(s.dashboardTutorials) ? s.dashboardTutorials : []);
    });
    return () => unsub();
  }, []);

  const handlePressVideo = (id: string, url: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const ytId = extractYouTubeId(url);
    if (ytId && (WebViewComponent || Platform.OS === 'web')) {
      setPlayingId((prev) => (prev === id ? null : id));
      return;
    }
    if (url) {
      Linking.openURL(url).catch(() => {});
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.gray50 }]}>
      <SettingsBackground />
      <AppHeader title={t('settings.tutorialsScreen.title')} showBack />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isTablet && contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {tutorials.length === 0 ? (
          <View style={styles.placeholder}>
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: isDark ? 'rgba(212, 175, 55, 0.14)' : colors.softBlue,
                  borderColor: isDark ? 'rgba(212, 175, 55, 0.35)' : colors.lightBlue,
                },
              ]}
            >
              <Ionicons name="play-circle" size={56} color={colors.primary} />
            </View>
            <Text style={[styles.heading, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {t('settings.tutorialsScreen.comingSoon')}
            </Text>
            <Text style={[styles.sub, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {t('settings.tutorialsSub')}
            </Text>
          </View>
        ) : (
          tutorials.map((item, idx) => {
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
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => handlePressVideo(item.id, item.videoUrl)}
                  style={{ marginBottom: 10 }}
                >
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        backgroundColor: `${colors.primary}22`,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: colors.primary }}>{idx + 1}</Text>
                    </View>
                    <Text
                      style={[
                        { flex: 1, fontSize: 15, fontWeight: '800', color: colors.black, textAlign },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                      ]}
                    >
                      {isAr ? item.titleAr || item.titleKu : isKu ? item.titleKu : item.titleEn || item.titleKu}
                    </Text>
                  </View>

                  {!!(item.descKu || item.descEn || item.descAr) && (
                    <Text
                      style={[
                        { fontSize: 12.5, color: colors.gray500, marginTop: 6, textAlign, lineHeight: 19 },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                      ]}
                    >
                      {isAr ? item.descAr || item.descKu : isKu ? item.descKu : item.descEn || item.descKu}
                    </Text>
                  )}
                </TouchableOpacity>

                <View
                  style={[
                    styles.videoFrame,
                    {
                      borderColor: isPlaying
                        ? colors.primary
                        : isDark
                        ? 'rgba(212, 175, 55, 0.35)'
                        : 'rgba(212, 175, 55, 0.5)',
                      backgroundColor: '#0B1220',
                    },
                  ]}
                >
                  {isPlaying && ytId ? (
                    Platform.OS === 'web' ? (
                      // @ts-ignore web iframe
                      <iframe
                        src={embedUrl}
                        style={{ width: '100%', height: '100%', border: 'none' }}
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                      />
                    ) : WebViewComponent ? (
                      <WebViewComponent
                        source={{
                          html: buildYouTubeEmbedHtml(ytId),
                          baseUrl: 'https://www.youtube-nocookie.com',
                        }}
                        style={{ flex: 1, backgroundColor: '#000' }}
                        allowsFullscreenVideo
                        allowsInlineMediaPlayback
                        mediaPlaybackRequiresUserAction={false}
                        javaScriptEnabled
                        domStorageEnabled
                        originWhitelist={['*']}
                      />
                    ) : null
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.86}
                      onPress={() => handlePressVideo(item.id, item.videoUrl)}
                      style={StyleSheet.absoluteFill}
                    >
                      {thumbUri ? (
                        <Image source={{ uri: thumbUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                      ) : (
                        <View
                          style={[
                            StyleSheet.absoluteFill,
                            { alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? '#0F172A' : '#1E293B' },
                          ]}
                        >
                          <Ionicons name="videocam-outline" size={38} color={colors.primary} />
                        </View>
                      )}
                      <View style={styles.thumbOverlay}>
                        <View style={[styles.playCircle, { backgroundColor: colors.primary }]}>
                          <Ionicons name="play" size={24} color="#0F172A" style={{ marginLeft: 2 }} />
                        </View>
                      </View>
                    </TouchableOpacity>
                  )}
                </View>

                {!!item.videoUrl && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => Linking.openURL(item.videoUrl).catch(() => {})}
                    style={[
                      styles.openExternalBtn,
                      {
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <Ionicons name="open-outline" size={14} color={colors.primary} />
                    <Text
                      style={[
                        { fontSize: 11.5, fontWeight: '700', color: colors.primary },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                      ]}
                    >
                      {isAr ? 'فتح في يوتيوب' : isKu ? 'کردنەوە لە یوتیوب' : 'Open in YouTube'}
                    </Text>
                  </TouchableOpacity>
                )}
              </PremiumCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
    flexGrow: 1,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  iconWrap: {
    width: 100,
    height: 100,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  sub: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
  tutCard: {
    padding: 14,
    borderRadius: 18,
  },
  videoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
  },
  thumbOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  openExternalBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
});
