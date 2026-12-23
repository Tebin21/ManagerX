import React, { useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { BexDreLogoButton } from '@/components/dashboard/BexDreLogoButton';
import { DashboardLiquidNav } from '@/components/dashboard/DashboardLiquidNav';
import { SupportFooter } from '@/components/ui/SupportFooter';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

export default function BotHubScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggle } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, isTabletLandscape, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const { posts, rules } = useBotStore();

  const totalReplies = useMemo(
    () => posts.reduce((acc, p) => acc + (p.commentsReplied || 0) + (p.messagesReplied || 0), 0),
    [posts]
  );

  const actions = [
    {
      id: 'ai',
      icon: 'sparkles-outline' as const,
      color: '#9333EA',
      circleBg: '#FAF5FF',
      circleBorder: '#E9D5FF',
      title: isAr ? 'الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد' : 'AI Bot Assistant',
      sub: isAr ? 'نشر ورد تلقائي بالـ AI' : isKu ? 'پۆست و وەڵامدانەوە بە AI' : 'Post & auto-reply with AI',
      onPress: () => router.push('/(app)/bot/ai-assistant' as never),
    },
    {
      id: 'auto-reply',
      icon: 'chatbubbles-outline' as const,
      color: '#0EA5E9',
      circleBg: '#F0F9FF',
      circleBorder: '#BAE6FD',
      title: isAr ? 'الرد التلقائي للرسائل' : isKu ? 'وەڵامدانەوەی نامەکان' : 'Auto-Reply DMs',
      sub: isAr ? 'ترحيب ومعلومات مخصصة' : isKu ? 'وەڵامی ئۆتۆماتیکی و زانیاری' : 'Auto-reply & custom info',
      onPress: () => router.push('/(app)/bot/auto-reply' as never),
    },
    {
      id: 'mcp',
      icon: 'git-network-outline' as const,
      color: '#6366F1',
      circleBg: '#EEF2FF',
      circleBorder: '#C7D2FE',
      title: isAr ? 'ربط MCP بالذكاء' : isKu ? 'بەستنەوەی MCP' : 'MCP Connector',
      sub: isAr ? 'Claude • ChatGPT' : isKu ? 'Claude • ChatGPT' : 'Claude • ChatGPT',
      onPress: () => router.push('/(app)/bot/mcp-connect' as never),
    },
    {
      id: 'accounts',
      icon: 'link-outline' as const,
      color: '#EC4899',
      circleBg: '#FDF2F8',
      circleBorder: '#FBCFE8',
      title: isAr ? 'ربط الحسابات' : isKu ? 'بەستنەوەی ئەکاونتەکان' : 'Connect Accounts',
      sub: isAr ? 'إنستا، فيسبوك، تيك توك، يوتيوب' : isKu ? 'ئینستا، فەیسبووک، تیکتۆک، یوتیوب' : 'IG, FB, TikTok, YouTube',
      onPress: () => router.push('/(app)/bot/accounts' as never),
    },
    {
      id: 'posts',
      icon: 'albums-outline' as const,
      color: '#0284C7',
      circleBg: '#F0F9FF',
      circleBorder: '#BAE6FD',
      title: isAr ? 'عرض المنشورات' : isKu ? 'بینینی پۆستەکان' : 'View Posts',
      sub: isAr ? 'المنشورات والجدولة' : isKu ? 'پۆست و خشتەی بڵاوکردنەوە' : 'Published & scheduled',
      onPress: () => router.push('/(app)/bot/posts' as never),
    },
    {
      id: 'reports',
      icon: 'bar-chart-outline' as const,
      color: '#059669',
      circleBg: '#ECFDF5',
      circleBorder: '#A7F3D0',
      title: isAr ? 'التقارير والإحصائيات' : isKu ? 'ڕاپۆرت و ئامارەکان' : 'Bot Reports',
      sub: isAr ? 'الردود والتفاعل' : isKu ? 'ئاماری کۆمێنت و نامە' : 'Replies & engagement',
      onPress: () => router.push('/(app)/bot/reports' as never),
    },
    {
      id: 'capabilities',
      icon: 'shield-checkmark-outline' as const,
      color: '#D97706',
      circleBg: '#FFFBEB',
      circleBorder: '#FDE68A',
      title: isAr ? 'صلاحيات البوت' : isKu ? 'دەسەڵاتەکانی بۆت' : 'Bot Capabilities',
      sub: isAr ? 'مهام كل منصة' : isKu ? 'کارەکانی بۆت بۆ پلاتفۆرمەکان' : 'Permissions per platform',
      onPress: () => router.push('/(app)/bot/capabilities' as never),
    },
    {
      id: 'tutorials',
      icon: 'play-circle-outline' as const,
      color: '#EA580C',
      circleBg: '#FFF7ED',
      circleBorder: '#FED7AA',
      title: isAr ? 'الشروحات والدروس' : isKu ? 'فێرکارییەکان' : 'Tutorials',
      sub: isAr ? 'تعلم تشغيل البوت' : isKu ? 'فێربوونی بەکارهێنانی بۆت' : 'Step-by-step guides',
      onPress: () => router.push('/(app)/bot/tutorials' as never),
    },
  ];

  const safeTopPadding =
    Platform.OS === 'ios' ? Math.max(insets.top, 54) + 10 : Math.max(insets.top, 24) + 8;
  const bannerMinHeight = isTabletLandscape ? 260 : isTablet ? 230 : 205;
  const bannerRadius = isTabletLandscape ? 30 : isTablet ? 26 : 24;

  const isBotActive = rules.autoReplyComments || rules.autoReplyMessages;

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollBody,
          { paddingTop: safeTopPadding },
          isTablet && contentContainerStyle,
        ]}
      >
        {/* Top Bot Hero Banner (Exact same size & position as Dashboard & Sponsor Hub) */}
        <Animated.View
          entering={FadeIn.duration(260)}
          style={{ marginHorizontal: isTablet ? 20 : 16, marginTop: 2, marginBottom: 6 }}
        >
          <LinearGradient
            colors={isDark ? ['#1E293B', '#0F172A'] : ['#1E293B', '#111827']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.heroBanner,
              {
                minHeight: bannerMinHeight,
                borderRadius: bannerRadius,
                justifyContent: 'space-between',
              },
            ]}
          >
            <View style={[styles.bannerTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', flex: 1 }}>
                <Text style={[styles.bannerLabel, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'حالة البوت الذكي (MCP)' : isKu ? 'بۆتەکەم (ئۆتۆماتیکی کۆمێنت و نامە)' : 'My AI Bot'}
                </Text>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: isBotActive ? '#10B981' : '#F59E0B' },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    style={[styles.bannerMainTitle, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}
                  >
                    {isBotActive
                      ? isAr
                        ? 'البوت نشط وجاهز'
                        : isKu
                        ? 'بۆتەکەم چالاکە'
                        : 'Bot Active'
                      : isAr
                      ? 'متوقف مؤقتاً'
                      : isKu
                      ? 'بۆتەکەم وەستاوە'
                      : 'Paused'}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.bannerSubGold, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}
                >
                  {isAr
                    ? 'النشر التلقائي • الرد على التعليقات والرسائل'
                    : isKu
                    ? 'وەڵامدانەوەی کۆمێنت و نامە • پۆستکردنی وێنە و ڤیدیۆ'
                    : 'Auto comments & DMs • Post & schedule media'}
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  router.push('/(app)/bot/ai-assistant' as never);
                }}
                style={styles.botBadgeBtn}
              >
                <Ionicons name="hardware-chip-outline" size={22} color="#D4AF37" />
              </TouchableOpacity>
            </View>

            <View style={[styles.bannerStatsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.bannerStatCell}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.bannerStatVal}>
                  {rules.connectedPlatforms.length}
                </Text>
                <Text numberOfLines={1} style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'حسابات مربوطة' : isKu ? 'ئەکاونتی بەستراو' : 'Accounts'}
                </Text>
              </View>
              <View style={styles.bannerStatDivider} />
              <View style={styles.bannerStatCell}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.bannerStatVal}>
                  {fmtIQD(posts.length)}
                </Text>
                <Text numberOfLines={1} style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'المنشورات' : isKu ? 'پۆستەکان' : 'Posts'}
                </Text>
              </View>
              <View style={styles.bannerStatDivider} />
              <View style={styles.bannerStatCell}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.bannerStatVal}>
                  {fmtIQD(totalReplies)}
                </Text>
                <Text numberOfLines={1} style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'الردود التلقائية' : isKu ? 'وەڵامدراوەکان' : 'Auto Replies'}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Utility Row: BexDre Logo + Theme Toggle + Settings (Exact same position as Dashboard & Sponsor) */}
        <View style={styles.topUtilityRow}>
          <BexDreLogoButton />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                toggle();
              }}
              activeOpacity={0.7}
              style={[
                styles.settingsBtn,
                {
                  backgroundColor: colors.softBlue,
                  borderColor: colors.primary + '1F',
                  width: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                  height: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                  borderRadius: isTabletLandscape ? 20 : isTablet ? 16 : 14,
                },
              ]}
              hitSlop={8}
            >
              <Ionicons
                name={isDark ? 'sunny-outline' : 'moon-outline'}
                size={isTabletLandscape ? 30 : isTablet ? 26 : 20}
                color={colors.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                router.push('/(app)/feedback' as never);
              }}
              activeOpacity={0.7}
              style={[
                styles.settingsBtn,
                {
                  backgroundColor: colors.softBlue,
                  borderColor: colors.primary + '1F',
                  width: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                  height: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                  borderRadius: isTabletLandscape ? 20 : isTablet ? 16 : 14,
                },
              ]}
              hitSlop={8}
            >
              <Ionicons
                name="chatbox-ellipses-outline"
                size={isTabletLandscape ? 30 : isTablet ? 26 : 20}
                color={colors.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/(app)/sponsor/settings' as never)}
              activeOpacity={0.7}
              style={[
                styles.settingsBtn,
                {
                  backgroundColor: colors.softBlue,
                  borderColor: colors.primary + '1F',
                  width: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                  height: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                  borderRadius: isTabletLandscape ? 20 : isTablet ? 16 : 14,
                },
              ]}
              hitSlop={8}
            >
              <Ionicons
                name="settings-outline"
                size={isTabletLandscape ? 32 : isTablet ? 28 : 22}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* 4 Square 3D Module Cards Grid (Rises smoothly from bottom to top) */}
        <Animated.View entering={FadeInDown.duration(300)} style={{ paddingHorizontal: 16 }}>
          <View style={[styles.squareGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {actions.map((item) => {
              const cardWidth = isTabletLandscape
                ? '23.8%'
                : isTablet
                ? '31.8%'
                : '48.2%';

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.86}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    item.onPress();
                  }}
                  style={[
                    styles.tactileCard,
                    {
                      width: cardWidth,
                      minHeight: isTablet ? 176 : 148,
                      backgroundColor: isDark ? colors.gray100 : '#FFFFFF',
                      borderTopColor: isDark ? '#334155' : '#F1F5F9',
                      borderLeftColor: isDark ? '#334155' : '#E2E8F0',
                      borderRightColor: isDark ? '#334155' : '#E2E8F0',
                      borderBottomColor: isDark ? '#0F172A' : '#CBD5E1',
                    },
                  ]}
                >
                  <View style={styles.squareInner}>
                    <View
                      style={[
                        styles.circleIconSquare,
                        {
                          backgroundColor: isDark ? `${item.color}20` : item.circleBg,
                          borderColor: isDark ? `${item.color}40` : item.circleBorder,
                        },
                      ]}
                    >
                      <Ionicons name={item.icon} size={isTablet ? 34 : 26} color={item.color} />
                    </View>

                    <Text
                      numberOfLines={2}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}
                      style={[
                        styles.squareTitle,
                        { color: isDark ? '#F8FAFC' : '#0F172A', textAlign: 'center' },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD, fontWeight: 'normal' },
                      ]}
                    >
                      {item.title}
                    </Text>

                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                      style={[
                        styles.squareSub,
                        { color: '#94A3B8', textAlign: 'center' },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                      ]}
                    >
                      {item.sub}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <SupportFooter compact />
        </Animated.View>
      </ScrollView>

      <DashboardLiquidNav activeTab="bot" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: { paddingBottom: 116 },
  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 10,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBanner: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.3)',
  },
  bannerTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bannerLabel: {
    color: '#94A3B8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  bannerMainTitle: {
    color: '#F8FAFC',
    fontSize: 25,
    fontWeight: '900',
  },
  bannerSubGold: {
    color: '#D4AF37',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  botBadgeBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerStatsRow: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  bannerStatCell: {
    flex: 1,
    alignItems: 'center',
  },
  bannerStatVal: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  bannerStatLbl: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
  },
  bannerStatDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  squareGrid: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tactileCard: {
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginVertical: 5,
    borderWidth: 1,
    borderBottomWidth: 3.5,
    justifyContent: 'center',
    shadowColor: '#475569',
    shadowOffset: { width: 0, height: 4.5 },
    shadowOpacity: 0.16,
    shadowRadius: 5.5,
    elevation: 5,
  },
  squareInner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleIconSquare: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  squareTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 3,
  },
  squareSub: {
    fontSize: 11,
    fontWeight: '500',
  },
});
