import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { PeriodFilterModal } from '@/components/shared/PeriodFilterModal';
import { getPeriodBounds, isDateWithinRange, formatDateShort, type PeriodKey } from '@/utils/dateRanges';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useSponsorStore } from '@/store/sponsorStore';
import type { SponsorPlatform } from '@/lib/sponsor/types';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

export default function SponsorReportsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';

  const { campaigns, settings } = useSponsorStore();
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | undefined>();
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<'all' | SponsorPlatform>('all');

  const bounds = useMemo(
    () => getPeriodBounds(period, customRange?.from, customRange?.to),
    [period, customRange]
  );

  const periodLabel = useMemo(() => {
    if (period === 'today') return isKu ? 'ئەمڕۆ' : 'Today';
    if (period === 'week') return isKu ? 'ئەم هەفتەیە' : 'This Week';
    if (period === 'month') return isKu ? 'ئەم مانگە' : 'This Month';
    if (period === 'year') return isKu ? 'ئەم ساڵە' : 'This Year';
    if (period === 'all') return isKu ? 'هەموو کاتەکان' : 'All Time';
    return `${formatDateShort(bounds.from)} → ${formatDateShort(bounds.to)}`;
  }, [period, bounds, isKu]);

  const filtered = useMemo(() => {
    return campaigns.filter((c) => {
      if (platformFilter !== 'all' && c.platform !== platformFilter) return false;
      if (period !== 'all' && !isDateWithinRange(c.createdAt, bounds.from, bounds.to)) return false;
      return true;
    });
  }, [campaigns, platformFilter, period, bounds]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, c) => {
        if (c.status !== 'rejected') {
          acc.totalBudget += c.budgetUSD;
          acc.totalFees += c.feeUSD;
        }
        acc.totalSpent += c.metrics?.spent || 0;
        acc.views += c.metrics?.views || 0;
        acc.reach += c.metrics?.reach || 0;
        acc.clicks += c.metrics?.clicks || 0;
        acc.messages += c.metrics?.messages || 0;
        return acc;
      },
      { totalBudget: 0, totalFees: 0, totalSpent: 0, views: 0, reach: 0, clicks: 0, messages: 0 }
    );
  }, [filtered]);

  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isKu ? 'ڕاپۆرت و ئامارەکانی سپۆنسەر' : 'Sponsor Reports'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        {/* Filter Row */}
        <View style={[styles.filterBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            onPress={() => setPeriodModalOpen(true)}
            style={[
              styles.periodBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: colors.primary,
              },
            ]}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <Text style={[{ fontSize: 13, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {periodLabel}
            </Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 12, color: colors.gray500, fontWeight: '700' }}>
            {filtered.length} {isKu ? 'کەمپەین' : 'campaigns'}
          </Text>
        </View>

        {/* Platform Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.pillsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {(['all', 'tiktok', 'instagram', 'facebook_instagram', 'facebook', 'youtube'] as const).map((pf) => {
            const active = platformFilter === pf;
            return (
              <TouchableOpacity
                key={pf}
                onPress={() => setPlatformFilter(pf)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? colors.primary : (isDark ? '#1E293B' : '#FFFFFF'),
                    borderColor: active ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                  },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#0F172A' : colors.black }}>
                  {pf === 'all' ? (isKu ? 'هەمووی' : 'All') : pf === 'facebook_instagram' ? 'FB & IG' : pf.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          <PremiumCard style={styles.kpiCard}>
            <Text style={[styles.kpiLbl, { color: colors.gray500, textAlign }]}>{isKu ? 'کۆی بودجە' : 'Total Budget'}</Text>
            <Text style={[styles.kpiVal, { color: colors.primary, textAlign }]}>${summary.totalBudget.toFixed(2)}</Text>
            <Text style={{ fontSize: 11, color: colors.gray500, textAlign }}>{fmtIQD(Math.round(summary.totalBudget * rate))} IQD</Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text style={[styles.kpiLbl, { color: colors.gray500, textAlign }]}>{isKu ? 'سەرفکراوی ڕاستەقینە' : 'Actual Spend'}</Text>
            <Text style={[styles.kpiVal, { color: '#10B981', textAlign }]}>${summary.totalSpent.toFixed(2)}</Text>
            <Text style={{ fontSize: 11, color: colors.gray500, textAlign }}>{isKu ? `کرێی خزمەتگوزاری: $${summary.totalFees.toFixed(2)}` : `Fees: $${summary.totalFees.toFixed(2)}`}</Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text style={[styles.kpiLbl, { color: colors.gray500, textAlign }]}>{isKu ? 'کۆی بینەران (Views)' : 'Total Views'}</Text>
            <Text style={[styles.kpiVal, { color: colors.black, textAlign }]}>{fmtIQD(summary.views)}</Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text style={[styles.kpiLbl, { color: colors.gray500, textAlign }]}>{isKu ? 'گەیشتن (Reach)' : 'Total Reach'}</Text>
            <Text style={[styles.kpiVal, { color: colors.black, textAlign }]}>{fmtIQD(summary.reach)}</Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text style={[styles.kpiLbl, { color: colors.gray500, textAlign }]}>{isKu ? 'کرتە (Clicks)' : 'Total Clicks'}</Text>
            <Text style={[styles.kpiVal, { color: '#3B82F6', textAlign }]}>{fmtIQD(summary.clicks)}</Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text style={[styles.kpiLbl, { color: colors.gray500, textAlign }]}>{isKu ? 'نامەکان (Messages)' : 'Messages'}</Text>
            <Text style={[styles.kpiVal, { color: '#EC4899', textAlign }]}>{fmtIQD(summary.messages)}</Text>
          </PremiumCard>
        </View>

        {/* Breakdown by Platform */}
        <PremiumCard style={{ padding: 16 }}>
          <Text style={[{ fontSize: 14, fontWeight: '800', color: colors.black, marginBottom: 12, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? 'دابەشبوون بەپێی پلاتفۆرم' : 'Breakdown by Platform'}
          </Text>
          {(['tiktok', 'instagram', 'facebook_instagram', 'facebook', 'youtube'] as SponsorPlatform[]).map((pf) => {
            const list = filtered.filter((c) => c.platform === pf);
            const total = list.reduce((a, b) => a + b.budgetUSD, 0);
            const views = list.reduce((a, b) => a + (b.metrics?.views || 0), 0);
            return (
              <View key={pf} style={[styles.platRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderBottomColor: colors.gray200 }]}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black, width: 90 }}>{pf === 'facebook_instagram' ? 'FB & IG' : pf.toUpperCase()}</Text>
                <Text style={{ fontSize: 12, color: colors.gray500, flex: 1 }}>
                  {list.length} {isKu ? 'کەمپەین' : 'ads'} • {fmtIQD(views)} {isKu ? 'بینەر' : 'views'}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>${total.toFixed(2)}</Text>
              </View>
            );
          })}
        </PremiumCard>
      </ScrollView>

      <PeriodFilterModal
        visible={periodModalOpen}
        onClose={() => setPeriodModalOpen(false)}
        current={period}
        includeAll
        onSelect={(key, from, to) => {
          setPeriod(key);
          if (key === 'custom' && from && to) setCustomRange({ from, to });
          setPeriodModalOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  filterBar: { justifyContent: 'space-between', alignItems: 'center' },
  periodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 8,
  },
  pillsRow: { gap: 8 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  kpiCard: { width: '48.2%', padding: 14 },
  kpiLbl: { fontSize: 11.5, fontWeight: '600' },
  kpiVal: { fontSize: 20, fontWeight: '900', marginTop: 4 },
  platRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
