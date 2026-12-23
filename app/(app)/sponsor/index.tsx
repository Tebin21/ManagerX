import React, { useEffect, useState, useMemo } from 'react';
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
import { TopUpModal } from '@/components/sponsor/TopUpModal';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

export default function SponsorHubScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggle } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, isTabletLandscape, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const { wallet, settings, topups, campaigns, initForUser } = useSponsorStore();
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);

  useEffect(() => {
    initForUser(user?.email);
  }, [user?.email, initForUser]);

  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const balanceIQD = wallet.balanceIQD ?? Math.round(wallet.balanceUSD * rate);
  const balanceUSD = Number((balanceIQD / rate).toFixed(2));
  const pendingTopUpsCount = topups.filter((t) => t.status === 'pending').length;
  const activeCampaignsCount = campaigns.filter((c) => c.status === 'active').length;
  const liveCampaign = useMemo(
    () => campaigns.find((c) => c.status === 'active') || campaigns.find((c) => c.status === 'pending') || null,
    [campaigns],
  );
  const totalViews = useMemo(
    () => campaigns.reduce((acc, c) => acc + (c.metrics?.views || 0), 0),
    [campaigns]
  );

  const actions = [
    {
      id: 'new',
      icon: 'rocket-outline' as const,
      color: '#D4AF37',
      circleBg: '#FFFBEB',
      circleBorder: '#FDE68A',
      title: isAr ? 'إنشاء إعلان ممول' : isKu ? 'دروستکردنی سپۆنسەر' : 'Create Sponsor Ad',
      sub: isAr ? 'رابط المنشور أو الفيديو' : isKu ? 'لینکی پۆست یان ڤیدیۆ' : 'Launch campaign by link',
      onPress: () => router.push('/(app)/sponsor/new-campaign' as never),
    },
    {
      id: 'topup',
      icon: 'wallet-outline' as const,
      color: '#059669',
      circleBg: '#ECFDF5',
      circleBorder: '#A7F3D0',
      title: isAr ? 'إضافة رصيد' : isKu ? 'زیادکردنی باڵانس' : 'Add Balance',
      sub: 'FIB • Qi • FastPay • AsiaPay',
      onPress: () => setTopUpOpen(true),
    },
    {
      id: 'history',
      icon: 'albums-outline' as const,
      color: '#0284C7',
      circleBg: '#F0F9FF',
      circleBorder: '#BAE6FD',
      title: isAr ? 'سجل المنشورات' : isKu ? 'مێژووی پۆستەکان' : 'Sponsored Posts',
      sub: isAr ? 'النتائج والبيانات' : isKu ? 'ئەنجام و داتاکان' : 'Results & live data',
      onPress: () => router.push('/(app)/sponsor/history' as never),
    },
    {
      id: 'reports',
      icon: 'bar-chart-outline' as const,
      color: '#6366F1',
      circleBg: '#EEF2FF',
      circleBorder: '#C7D2FE',
      title: isAr ? 'التقارير والإحصائيات' : isKu ? 'ڕاپۆرت و ئامارەکان' : 'Sponsor Reports',
      sub: isAr ? 'فلترة وتحليلات' : isKu ? 'فلتەرینگ و شیکاری' : 'Filtered analytics',
      onPress: () => router.push('/(app)/sponsor/reports' as never),
    },
    {
      id: 'ai',
      icon: 'sparkles-outline' as const,
      color: '#9333EA',
      circleBg: '#FAF5FF',
      circleBorder: '#E9D5FF',
      title: isAr ? 'الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد' : 'AI Assistant',
      sub: isAr ? 'إنشاء أفضل حملة بالـ AI' : isKu ? 'باشترین سپۆنسەر بە AI' : 'Build best ad with AI',
      onPress: () => router.push('/(app)/sponsor/ai-assistant' as never),
    },
    {
      id: 'tutorials',
      icon: 'play-circle-outline' as const,
      color: '#EA580C',
      circleBg: '#FFF7ED',
      circleBorder: '#FED7AA',
      title: isAr ? 'الشروحات والدروس' : isKu ? 'فێرکارییەکان' : 'Tutorials & Guides',
      sub: isAr ? 'تعلم كيفية عمل إعلان ناجح' : isKu ? 'فێربوونی سپۆنسەرکردن' : 'Step-by-step video guides',
      onPress: () => router.push('/(app)/sponsor/tutorials' as never),
    },
  ];

  const safeTopPadding = Platform.OS === 'ios' ? Math.max(insets.top, 54) + 10 : Math.max(insets.top, 24) + 8;
  const bannerMinHeight = isTabletLandscape ? 260 : isTablet ? 230 : 205;
  const bannerRadius = isTabletLandscape ? 30 : isTablet ? 26 : 24;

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
        {/* Top Wallet & Balance Banner (Exact same size & position as Dashboard BusinessHeader) */}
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
                {isAr ? 'رصيد الإعلانات المتاح' : isKu ? 'باڵانسی بەردەستی سپۆنسەر' : 'Available Ad Balance'}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
                style={styles.bannerBalanceUSD}
              >
                {hideBalance ? '****** IQD' : `${fmtIQD(balanceIQD)} IQD`}
              </Text>
              <Text numberOfLines={1} style={styles.bannerBalanceIQD}>
                {hideBalance ? '≈ $**** USD' : `≈ $${balanceUSD.toFixed(2)} USD`}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); } catch {}
                setHideBalance((v) => !v);
              }}
              style={styles.eyeToggleBtn}
            >
              <Ionicons
                name={hideBalance ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#D4AF37"
              />
            </TouchableOpacity>
          </View>

          <View style={[styles.bannerStatsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.bannerStatCell}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.bannerStatVal}>
                {activeCampaignsCount}
              </Text>
              <Text numberOfLines={1} style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'حملات نشطة' : isKu ? 'کەمپەینی چالاک' : 'Active Ads'}
              </Text>
            </View>
            <View style={styles.bannerStatDivider} />
            <View style={styles.bannerStatCell}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.bannerStatVal}>
                {hideBalance ? '**** IQD' : `${fmtIQD(wallet.totalSpentIQD)} IQD`}
              </Text>
              <Text numberOfLines={1} style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'إجمالي الإنفاق' : isKu ? 'کۆی خەرجکراو' : 'Total Spent'}
              </Text>
            </View>
            <View style={styles.bannerStatDivider} />
            <View style={styles.bannerStatCell}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.bannerStatVal}>
                {fmtIQD(totalViews)}
              </Text>
              <Text numberOfLines={1} style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'المشاهدات' : isKu ? 'بینەران (Views)' : 'Total Views'}
              </Text>
            </View>
          </View>
        </LinearGradient>
        </Animated.View>

        {/* Bar with BexDre Logo, Quick Menu & Settings (Below Hero Banner, matching Main Dashboard) */}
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

        {/* Live Active / Pending Campaign Tracker */}
        {liveCampaign && (
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push('/(app)/sponsor/history' as never);
            }}
            style={{
              marginHorizontal: isTablet ? 20 : 16,
              marginBottom: 12,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: liveCampaign.status === 'active' ? '#10B98155' : '#F59E0B55',
              backgroundColor: colors.white,
              padding: 14,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 4.5,
                    backgroundColor: liveCampaign.status === 'active' ? '#10B981' : '#F59E0B',
                  }}
                />
                <Text style={[{ fontSize: 13.5, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {liveCampaign.status === 'active'
                    ? isKu
                      ? 'سپۆنسەرەکەت چالاکە (LIVE)'
                      : 'Campaign Live'
                    : isKu
                    ? 'سپۆنسەر لە چاوەڕوانیدایە'
                    : 'Campaign Pending'}
                </Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>
                ${liveCampaign.metrics.spent.toFixed(2)} / ${liveCampaign.budgetUSD.toFixed(2)}
              </Text>
            </View>

            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.gray200 }}>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#EC4899' }}>{fmtIQD(liveCampaign.metrics.views)}</Text>
                <Text style={[{ fontSize: 10.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>{isKu ? 'بینەر' : 'Views'}</Text>
              </View>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#06B6D4' }}>{fmtIQD(liveCampaign.metrics.reach)}</Text>
                <Text style={[{ fontSize: 10.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>{isKu ? 'گەیشتن' : 'Reach'}</Text>
              </View>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#3B82F6' }}>{fmtIQD(liveCampaign.metrics.clicks)}</Text>
                <Text style={[{ fontSize: 10.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>{isKu ? 'کرتە' : 'Clicks'}</Text>
              </View>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#10B981' }}>{fmtIQD(liveCampaign.metrics.messages)}</Text>
                <Text style={[{ fontSize: 10.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>{isKu ? 'نامە' : 'Msgs'}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}

        {/* Square 3D Module Cards Grid (Rises smoothly from bottom to top) */}
        <Animated.View entering={FadeInDown.duration(300)} style={{ paddingHorizontal: 16 }}>
        <View style={[styles.squareGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {actions.map((item) => {
            const isWideCard = false;
            const cardWidth = isWideCard
              ? '100%'
              : isTabletLandscape
              ? '32%'
              : isTablet
              ? '48.5%'
              : '48.2%';

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.84}
                onPress={() => {
                  try { Haptics.selectionAsync().catch(() => {}); } catch {}
                  item.onPress();
                }}
                style={[
                  styles.tactileCard,
                  {
                    width: cardWidth,
                    minHeight: isWideCard ? (isTablet ? 92 : 78) : (isTablet ? 176 : 148),
                    backgroundColor: isDark ? colors.gray100 : '#FFFFFF',
                    borderTopColor: isDark ? '#334155' : '#F1F5F9',
                    borderLeftColor: isDark ? '#334155' : '#E2E8F0',
                    borderRightColor: isDark ? '#334155' : '#E2E8F0',
                    borderBottomColor: isDark ? '#0F172A' : '#CBD5E1',
                  },
                ]}
              >
                {isWideCard ? (
                  <View style={[styles.wideCardInner, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View
                      style={[
                        styles.circleIconWide,
                        {
                          backgroundColor: isDark ? `${item.color}20` : item.circleBg,
                          borderColor: isDark ? `${item.color}40` : item.circleBorder,
                        },
                      ]}
                    >
                      <Ionicons name={item.icon} size={isTablet ? 28 : 24} color={item.color} />
                    </View>
                    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.squareTitle,
                          { color: isDark ? '#F8FAFC' : '#0F172A', textAlign },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD, fontWeight: 'normal' },
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.squareSub,
                          { color: '#94A3B8', textAlign, marginTop: 2 },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                        ]}
                      >
                        {item.sub}
                      </Text>
                    </View>
                    <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.gray400} />
                  </View>
                ) : (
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
                )}
              </TouchableOpacity>
            );
          })}
        </View>
        <SupportFooter compact />
        </Animated.View>
      </ScrollView>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
      <DashboardLiquidNav activeTab="sponsor" />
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
  bannerBalanceUSD: {
    color: '#F8FAFC',
    fontSize: 32,
    fontWeight: '900',
    marginTop: 4,
  },
  bannerBalanceIQD: {
    color: '#D4AF37',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  eyeToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerStatsRow: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerStatCell: {
    flex: 1,
    alignItems: 'center',
  },
  bannerStatVal: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  bannerStatLbl: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  bannerStatDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  squareGrid: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 11,
  },
  tactileCard: {
    borderRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 3.5,
    padding: 14,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  squareInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  wideCardInner: {
    alignItems: 'center',
    gap: 14,
  },
  circleIconSquare: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  circleIconWide: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareTitle: { fontSize: 14.5, fontWeight: '800' },
  squareSub: { fontSize: 11.5 },
  cardBadge: {
    position: 'absolute',
    top: 10,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  cardBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  stripTitle: { fontSize: 12, fontWeight: '700', marginBottom: 10 },
  methodsStrip: { gap: 8, flexWrap: 'wrap' },
  methodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
});
