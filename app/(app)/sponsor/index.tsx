import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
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
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, isTabletLandscape, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const { wallet, settings, topups, campaigns, initForUser } = useSponsorStore();
  const [topUpOpen, setTopUpOpen] = useState(false);

  useEffect(() => {
    initForUser(user?.email);
  }, [user?.email, initForUser]);

  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const balanceIQD = Math.round(wallet.balanceUSD * rate);
  const pendingTopUpsCount = topups.filter((t) => t.status === 'pending').length;
  const activeCampaignsCount = campaigns.filter((c) => c.status === 'active').length;
  const totalViews = useMemo(
    () => campaigns.reduce((acc, c) => acc + (c.metrics?.views || 0), 0),
    [campaigns]
  );

  const actions = [
    {
      id: 'new',
      icon: 'rocket-outline' as const,
      color: '#D4AF37',
      bg: 'rgba(212, 175, 55, 0.16)',
      title: isAr ? 'إنشاء إعلان ممول' : isKu ? 'دروستکردنی سپۆنسەر' : 'Create Sponsor Ad',
      sub: isAr ? 'أضف رابط المنشور أو الفيديو' : isKu ? 'لینکی پۆست یان ڤیدیۆ دابنێ' : 'Launch a new campaign by link',
      onPress: () => router.push('/(app)/sponsor/new-campaign' as never),
    },
    {
      id: 'topup',
      icon: 'wallet-outline' as const,
      color: '#10B981',
      bg: 'rgba(16, 185, 129, 0.16)',
      title: isAr ? 'إضافة رصيد للحساب' : isKu ? 'زیادکردنی باڵانسی ئەکاونت' : 'Add Account Balance',
      sub: isAr ? 'FIB • Qi • FastPay • AsiaPay' : isKu ? 'FIB • Qi • FastPay • AsiaPay' : 'FIB • Qi • FastPay • AsiaPay',
      badge: pendingTopUpsCount > 0 ? `${pendingTopUpsCount}` : undefined,
      onPress: () => setTopUpOpen(true),
    },
    {
      id: 'history',
      icon: 'albums-outline' as const,
      color: '#3B82F6',
      bg: 'rgba(59, 130, 246, 0.16)',
      title: isAr ? 'سجل المنشورات والنتائج' : isKu ? 'مێژووی پۆستەکان و داتاکان' : 'Sponsored Posts & Data',
      sub: isAr ? 'تتبع الحالات والمشاهدات' : isKu ? 'بینینی ئەنجام و دۆخی کەمپەینەکان' : 'Track status, views & results',
      badge: campaigns.length > 0 ? `${campaigns.length}` : undefined,
      onPress: () => router.push('/(app)/sponsor/history' as never),
    },
    {
      id: 'reports',
      icon: 'bar-chart-outline' as const,
      color: '#8B5CF6',
      bg: 'rgba(139, 92, 246, 0.16)',
      title: isAr ? 'التقارير والإحصائيات' : isKu ? 'ڕاپۆرت و ئامارەکان' : 'Reports & Analytics',
      sub: isAr ? 'فلترة شاملة ونتائج مفصلة' : isKu ? 'تەواوی ڕاپۆرتەکان بە فلتەرینگەوە' : 'Filtered spend & performance reports',
      onPress: () => router.push('/(app)/sponsor/reports' as never),
    },
    {
      id: 'tutorials',
      icon: 'play-circle-outline' as const,
      color: '#F59E0B',
      bg: 'rgba(245, 158, 11, 0.16)',
      title: isAr ? 'الشروحات والدروس' : isKu ? 'فێرکارییەکان' : 'Tutorials & Guides',
      sub: isAr ? 'تعلم كيفية عمل إعلان ناجح' : isKu ? 'فێربوونی چۆنیەتی سپۆنسەرکردن' : 'Step-by-step video & ad guides',
      badge: settings.tutorials.length > 0 ? `${settings.tutorials.length}` : undefined,
      onPress: () => router.push('/(app)/sponsor/tutorials' as never),
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'السبونسر والإعلانات' : isKu ? 'سپۆنسەر و ڕیکلام' : 'Sponsor & Ads'}
        showBack
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(app)/dashboard' as never);
        }}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollBody, isTablet && contentContainerStyle]}
      >
        {/* Top Wallet & Balance Banner */}
        <LinearGradient
          colors={isDark ? ['#1E293B', '#0F172A'] : ['#1E293B', '#111827']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <View style={[styles.bannerTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', flex: 1 }}>
              <Text style={[styles.bannerLabel, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'رصيد الإعلانات المتاح' : isKu ? 'باڵانسی بەردەستی سپۆنسەر' : 'Available Ad Balance'}
              </Text>
              <Text style={styles.bannerBalanceUSD}>
                ${wallet.balanceUSD.toFixed(2)}
              </Text>
              <Text style={styles.bannerBalanceIQD}>
                ≈ {fmtIQD(balanceIQD)} IQD
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); } catch {}
                setTopUpOpen(true);
              }}
              style={[styles.bannerTopUpBtn, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
            >
              <Ionicons name="add-circle" size={18} color="#0F172A" />
              <Text style={[styles.bannerTopUpText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'شحن الرصيد' : isKu ? 'سەرخستنی باڵانس' : 'Top Up'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.bannerStatsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.bannerStatCell}>
              <Text style={styles.bannerStatVal}>{activeCampaignsCount}</Text>
              <Text style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'حملات نشطة' : isKu ? 'کەمپەینی چالاک' : 'Active Ads'}
              </Text>
            </View>
            <View style={styles.bannerStatDivider} />
            <View style={styles.bannerStatCell}>
              <Text style={styles.bannerStatVal}>${wallet.totalSpentUSD.toFixed(2)}</Text>
              <Text style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'إجمالي الإنفاق' : isKu ? 'کۆی خەرجکراو' : 'Total Spent'}
              </Text>
            </View>
            <View style={styles.bannerStatDivider} />
            <View style={styles.bannerStatCell}>
              <Text style={styles.bannerStatVal}>{fmtIQD(totalViews)}</Text>
              <Text style={[styles.bannerStatLbl, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr ? 'المشاهدات' : isKu ? 'بینەران (Views)' : 'Total Views'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Action Cards Grid (5 Buttons) */}
        <View style={isTablet ? styles.tabletGrid : styles.phoneList}>
          {actions.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.82}
              onPress={() => {
                try { Haptics.selectionAsync().catch(() => {}); } catch {}
                item.onPress();
              }}
              style={[
                isTablet && { width: isTabletLandscape ? '48.8%' : '48.5%' },
              ]}
            >
              <PremiumCard style={styles.actionCard}>
                <View style={[styles.actionRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.actionIconBox, { backgroundColor: item.bg }]}>
                    <Ionicons name={item.icon} size={24} color={item.color} />
                  </View>

                  <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                      <Text
                        style={[
                          styles.actionTitle,
                          { color: colors.black, textAlign },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                        ]}
                      >
                        {item.title}
                      </Text>
                      {item.badge ? (
                        <View style={[styles.badgePill, { backgroundColor: `${item.color}22` }]}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: item.color }}>{item.badge}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.actionSub,
                        { color: colors.gray500, textAlign },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                      ]}
                    >
                      {item.sub}
                    </Text>
                  </View>

                  <Ionicons
                    name={isRTL ? 'chevron-back' : 'chevron-forward'}
                    size={20}
                    color={colors.gray400}
                  />
                </View>
              </PremiumCard>
            </TouchableOpacity>
          ))}
        </View>

        {/* Supported Payment Methods Strip */}
        <PremiumCard style={{ marginTop: 12 }}>
          <Text style={[styles.stripTitle, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'طرق شحن الرصيد المدعومة' : isKu ? 'شێوازەکانی پارەدانی بەردەست' : 'Supported Payment Methods'}
          </Text>
          <View style={[styles.methodsStrip, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {(['fib', 'qi', 'fastpay', 'asiapay'] as const).map((id) => {
              const m = settings.paymentMethods[id];
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => setTopUpOpen(true)}
                  style={[
                    styles.methodChip,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: colors.black }}>{m?.name || id.toUpperCase()}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </PremiumCard>
      </ScrollView>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: { padding: 16, paddingBottom: 40 },
  heroBanner: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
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
  bannerTopUpBtn: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    gap: 6,
  },
  bannerTopUpText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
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
  phoneList: { gap: 10 },
  tabletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  actionCard: {
    padding: 16,
  },
  actionRow: {
    alignItems: 'center',
    gap: 14,
  },
  actionIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontSize: 15, fontWeight: '800' },
  actionSub: { fontSize: 12, marginTop: 3 },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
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
