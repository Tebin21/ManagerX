import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  Linking,
  Platform,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useSponsorStore } from '@/store/sponsorStore';

type TutorialCat = 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube';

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
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const isKu = language === 'ku';

  const tutorials = useSponsorStore((s) => s.settings.tutorials);
  const [selectedCategory, setSelectedCategory] = useState<TutorialCat>('general');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const NativeWebView = useMemo(() => getNativeWebView(), []);

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';

  const filtered = useMemo(() => {
    return (tutorials || []).filter((item) => {
      if (selectedCategory === 'general') {
        return !item.platform || item.platform === 'general';
      }
      return item.platform === selectedCategory;
    });
  }, [tutorials, selectedCategory]);

  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';
  const pageBg = isDark ? colors.white : '#F8FAFC';

  const handleOpenExternal = (url?: string) => {
    if (!url) return;
    Haptics.selectionAsync().catch(() => {});
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: pageBg }]} edges={['top']}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: cardBg,
            borderBottomColor: borderCol,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.back();
          }}
          style={[styles.iconBtn, { backgroundColor: isDark ? colors.gray200 : '#F1F5F9' }]}
        >
          <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={textPrimary} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: textPrimary }]} numberOfLines={1}>
          {isKu ? 'فێرکارییەکانی بۆتەکەم' : 'My Bot Tutorials'}
        </Text>

        <View style={styles.iconBtn} />
      </View>

      {/* 5 Platform Icon Tabs */}
      <View style={[styles.categoryBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {CATEGORIES.map((cat) => {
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
                <Ionicons name={cat.icon!} size={22} color={iconCol} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <Ionicons name="videocam-outline" size={38} color={textSecondary} />
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>
              {isKu ? 'هیچ فێرکارییەک لەم بەشەدا نییە' : 'No tutorials in this section yet'}
            </Text>
          </View>
        ) : (
          filtered.map((item) => {
            const ytId = extractYoutubeId(item.videoUrl || '');
            const isPlaying = playingId === item.id && !!ytId;
            const title = isKu ? item.titleKu : language === 'ar' ? item.titleAr || item.titleEn : item.titleEn;
            const desc = isKu ? item.descKu : language === 'ar' ? item.descAr || item.descEn : item.descEn;
            return (
              <View key={item.id} style={[styles.tutorialCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
                <View style={styles.tutorialHeader}>
                  <Text style={[styles.tutorialTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
                    {title}
                  </Text>
                  {!!desc && (
                    <Text
                      style={[
                        styles.tutorialDesc,
                        { color: textSecondary, textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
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
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  categoryBar: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 10,
  },
  categoryBtn: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 54,
    borderRadius: 14,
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
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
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
});
