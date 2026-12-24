import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { PeriodFilterModal } from '@/components/shared/PeriodFilterModal';
import { getPeriodBounds, isDateWithinRange, formatDateShort, type PeriodKey } from '@/utils/dateRanges';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useBusinessStore } from '@/store/businessStore';
import { useSponsorStore } from '@/store/sponsorStore';
import type { SponsorPlatform } from '@/lib/sponsor/types';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

const PLATFORM_COLORS: Record<SponsorPlatform, string> = {
  tiktok: '#EC4899',
  instagram: '#E1306C',
  facebook_instagram: '#8B5CF6',
  facebook: '#1877F2',
  youtube: '#EF4444',
};

const PLATFORM_NAMES: Record<SponsorPlatform, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook_instagram: 'FB & IG',
  facebook: 'Facebook',
  youtube: 'YouTube',
};

export default function SponsorReportsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';

  const businessName = useBusinessStore((s) => s.name);
  const { campaigns, settings } = useSponsorStore();
  const [period, setPeriod] = useState<PeriodKey>('today');
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | undefined>();
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<'all' | SponsorPlatform>('all');
  const [exportingPdf, setExportingPdf] = useState(false);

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

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExportingPdf(true);
    try {
      const dir = isRTL ? 'rtl' : 'ltr';
      const platformRows = (['tiktok', 'instagram', 'facebook_instagram', 'facebook', 'youtube'] as SponsorPlatform[])
        .map((pf) => {
          const list = filtered.filter((c) => c.platform === pf);
          const total = list.reduce((a, b) => a + b.budgetUSD, 0);
          const views = list.reduce((a, b) => a + (b.metrics?.views || 0), 0);
          return `
            <tr>
              <td><strong>${PLATFORM_NAMES[pf]}</strong></td>
              <td>${list.length}</td>
              <td>${fmtIQD(views)}</td>
              <td>$${total.toFixed(2)}</td>
            </tr>
          `;
        })
        .join('');

      const campaignRows = filtered
        .map(
          (c) => `
          <tr>
            <td>${PLATFORM_NAMES[c.platform]}</td>
            <td>${c.objective}</td>
            <td>${c.status}</td>
            <td>$${c.budgetUSD.toFixed(2)}</td>
            <td>${fmtIQD(c.metrics?.views || 0)}</td>
            <td>${fmtIQD(c.metrics?.messages || 0)}</td>
            <td>${new Date(c.createdAt).toLocaleDateString()}</td>
          </tr>
        `
        )
        .join('');

      const html = `<!DOCTYPE html>
<html dir="${dir}">
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 28px; color: #0F172A; direction: ${dir}; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #D4AF37; padding-bottom: 14px; margin-bottom: 20px; }
    .title { font-size: 20px; font-weight: 800; color: #0F172A; }
    .meta { font-size: 12px; color: #475569; margin-top: 4px; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi { border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px; background: #F8FAFC; }
    .kpi-lbl { font-size: 11px; color: #64748B; }
    .kpi-val { font-size: 17px; font-weight: 800; margin-top: 4px; }
    h3 { font-size: 14px; margin: 18px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #E2E8F0; padding: 8px 10px; text-align: ${isRTL ? 'right' : 'left'}; }
    th { background: #0F172A; color: #FFFFFF; font-weight: 700; }
    tr:nth-child(even) td { background: #F8FAFC; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">${isKu ? 'ڕاپۆرتی سپۆنسەر و ڕیکلام' : 'Sponsor & Ads Report'} — ${businessName || 'Froshiar'}</div>
      <div class="meta">${isKu ? 'ماوە:' : 'Period:'} ${periodLabel} • ${isKu ? 'ژمارەی کەمپەین:' : 'Campaigns:'} ${filtered.length}</div>
    </div>
    <div class="meta">${new Date().toLocaleDateString()}</div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-lbl">${isKu ? 'کۆی بودجە' : 'Total Budget'}</div><div class="kpi-val">$${summary.totalBudget.toFixed(2)}</div></div>
    <div class="kpi"><div class="kpi-lbl">${isKu ? 'سەرفکراو' : 'Actual Spend'}</div><div class="kpi-val">$${summary.totalSpent.toFixed(2)}</div></div>
    <div class="kpi"><div class="kpi-lbl">${isKu ? 'کرێی خزمەتگوزاری' : 'Service Fees'}</div><div class="kpi-val">$${summary.totalFees.toFixed(2)}</div></div>
    <div class="kpi"><div class="kpi-lbl">${isKu ? 'بینەران (Views)' : 'Views'}</div><div class="kpi-val">${fmtIQD(summary.views)}</div></div>
    <div class="kpi"><div class="kpi-lbl">${isKu ? 'گەیشتن (Reach)' : 'Reach'}</div><div class="kpi-val">${fmtIQD(summary.reach)}</div></div>
    <div class="kpi"><div class="kpi-lbl">${isKu ? 'نامە و کرتە' : 'Msgs & Clicks'}</div><div class="kpi-val">${fmtIQD(summary.messages)} / ${fmtIQD(summary.clicks)}</div></div>
  </div>

  <h3>${isKu ? 'دابەشبوون بەپێی پلاتفۆرم' : 'Breakdown by Platform'}</h3>
  <table>
    <thead>
      <tr>
        <th>${isKu ? 'پلاتفۆرم' : 'Platform'}</th>
        <th>${isKu ? 'کەمپەین' : 'Campaigns'}</th>
        <th>${isKu ? 'بینەر' : 'Views'}</th>
        <th>${isKu ? 'بودجە' : 'Budget'}</th>
      </tr>
    </thead>
    <tbody>${platformRows}</tbody>
  </table>

  ${
    filtered.length > 0
      ? `<h3>${isKu ? 'وردەکاری کەمپەینەکان' : 'Campaigns'}</h3>
         <table>
           <thead>
             <tr>
               <th>${isKu ? 'پلاتفۆرم' : 'Platform'}</th>
               <th>${isKu ? 'ئامانج' : 'Objective'}</th>
               <th>${isKu ? 'دۆخ' : 'Status'}</th>
               <th>${isKu ? 'بودجە' : 'Budget'}</th>
               <th>${isKu ? 'بینەر' : 'Views'}</th>
               <th>${isKu ? 'نامە' : 'Msgs'}</th>
               <th>${isKu ? 'بەروار' : 'Date'}</th>
             </tr>
           </thead>
           <tbody>${campaignRows}</tbody>
         </table>`
      : ''
  }
</body>
</html>`;

      const { uri } = await Print.printToFileAsync({ html });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: isKu ? 'ڕاپۆرتی سپۆنسەر (PDF)' : 'Sponsor Report PDF',
        });
      }
    } catch {
      Alert.alert(
        isKu ? 'هەڵە' : 'Error',
        isKu ? 'نەتوانرا ڕاپۆرتی PDF دروست بکرێت.' : 'Could not generate PDF report.'
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const renderPlatformIcon = (pf: SponsorPlatform, active: boolean) => {
    const c = active ? PLATFORM_COLORS[pf] : isDark ? '#CBD5E1' : '#334155';
    if (pf === 'facebook_instagram') {
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Ionicons name="logo-facebook" size={15} color={active ? '#1877F2' : c} />
          <Ionicons name="logo-instagram" size={15} color={active ? '#E1306C' : c} />
        </View>
      );
    }
    const iconName =
      pf === 'tiktok'
        ? 'logo-tiktok'
        : pf === 'instagram'
        ? 'logo-instagram'
        : pf === 'facebook'
        ? 'logo-facebook'
        : 'logo-youtube';
    return <Ionicons name={iconName} size={20} color={c} />;
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isKu ? 'ڕاپۆرت و ئامارەکانی سپۆنسەر' : 'Sponsor Reports'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        {/* Filter + PDF Export Row */}
        <View style={[styles.filterBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            activeOpacity={0.82}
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
            <Text
              numberOfLines={1}
              style={[{ fontSize: 13, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}
            >
              {periodLabel}
            </Text>
            <Ionicons name="chevron-down" size={15} color={colors.gray500} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={handleExportPdf}
            disabled={exportingPdf}
            style={[
              styles.pdfBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: colors.primary,
              },
            ]}
          >
            {exportingPdf ? (
              <ActivityIndicator size="small" color="#0F172A" />
            ) : (
              <>
                <Ionicons name="document-text-outline" size={16} color="#0F172A" />
                <Text style={[{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  PDF
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* 5 Square Platform Icon Filters */}
        <View style={[styles.platformIconsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {(['tiktok', 'instagram', 'facebook_instagram', 'facebook', 'youtube'] as const).map((pf) => {
            const active = platformFilter === pf;
            const color = PLATFORM_COLORS[pf];
            return (
              <TouchableOpacity
                key={pf}
                activeOpacity={0.82}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setPlatformFilter((prev) => (prev === pf ? 'all' : pf));
                }}
                style={[
                  styles.platformSquareBtn,
                  {
                    backgroundColor: active ? `${color}1C` : isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: active ? color : isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {renderPlatformIcon(pf, active)}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Responsive KPI Grid */}
        <View style={[styles.kpiGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <PremiumCard style={styles.kpiCard}>
            <Text numberOfLines={1} style={[styles.kpiLbl, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'کۆی بودجە' : 'Total Budget'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.kpiVal, { color: colors.primary, textAlign }]}>
              ${summary.totalBudget.toFixed(2)}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 11, color: colors.gray500, textAlign }}>
              {fmtIQD(Math.round(summary.totalBudget * rate))} IQD
            </Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text numberOfLines={1} style={[styles.kpiLbl, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'سەرفکراوی ڕاستەقینە' : 'Actual Spend'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.kpiVal, { color: '#10B981', textAlign }]}>
              ${summary.totalSpent.toFixed(2)}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 11, color: colors.gray500, textAlign }}>
              {isKu ? `خزمەتگوزاری: $${summary.totalFees.toFixed(2)}` : `Fees: $${summary.totalFees.toFixed(2)}`}
            </Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text numberOfLines={1} style={[styles.kpiLbl, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'کۆی بینەران (Views)' : 'Total Views'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.kpiVal, { color: colors.black, textAlign }]}>
              {fmtIQD(summary.views)}
            </Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text numberOfLines={1} style={[styles.kpiLbl, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'گەیشتن (Reach)' : 'Total Reach'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.kpiVal, { color: colors.black, textAlign }]}>
              {fmtIQD(summary.reach)}
            </Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text numberOfLines={1} style={[styles.kpiLbl, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'کرتە (Clicks)' : 'Total Clicks'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.kpiVal, { color: '#3B82F6', textAlign }]}>
              {fmtIQD(summary.clicks)}
            </Text>
          </PremiumCard>

          <PremiumCard style={styles.kpiCard}>
            <Text numberOfLines={1} style={[styles.kpiLbl, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'نامەکان (Messages)' : 'Messages'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.kpiVal, { color: '#EC4899', textAlign }]}>
              {fmtIQD(summary.messages)}
            </Text>
          </PremiumCard>
        </View>

        {/* Responsive, RTL-safe Breakdown by Platform */}
        <PremiumCard style={{ padding: 14 }}>
          <Text
            style={[
              { fontSize: 14, fontWeight: '800', color: colors.black, marginBottom: 10, textAlign },
              isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
            ]}
          >
            {isKu ? 'دابەشبوون بەپێی پلاتفۆرم' : 'Breakdown by Platform'}
          </Text>

          {(['tiktok', 'instagram', 'facebook_instagram', 'facebook', 'youtube'] as SponsorPlatform[]).map((pf, idx, arr) => {
            const list = filtered.filter((c) => c.platform === pf);
            const total = list.reduce((a, b) => a + b.budgetUSD, 0);
            const views = list.reduce((a, b) => a + (b.metrics?.views || 0), 0);
            const color = PLATFORM_COLORS[pf];
            const isLast = idx === arr.length - 1;

            return (
              <View
                key={pf}
                style={[
                  styles.platRow,
                  {
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    borderBottomWidth: isLast ? 0 : 1,
                    borderBottomColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {/* Platform Icon + Name */}
                <View style={[styles.platIdentity, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.platMiniIcon, { backgroundColor: `${color}18` }]}>
                    {renderPlatformIcon(pf, true)}
                  </View>
                  <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '800', color: colors.black }}>
                    {PLATFORM_NAMES[pf]}
                  </Text>
                </View>

                {/* Separate RTL-safe stats (no mixed text direction) */}
                <View style={[styles.platStatsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.statMiniPill, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9' }]}>
                    <Text numberOfLines={1} style={[{ fontSize: 11, fontWeight: '700', color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                      {`${list.length} ${isKu ? 'کەمپەین' : 'ads'}`}
                    </Text>
                  </View>
                  <View style={[styles.statMiniPill, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9' }]}>
                    <Text numberOfLines={1} style={[{ fontSize: 11, fontWeight: '700', color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                      {`${fmtIQD(views)} ${isKu ? 'بینەر' : 'views'}`}
                    </Text>
                  </View>
                </View>

                <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '900', color: colors.primary, minWidth: 56, textAlign: isRTL ? 'left' : 'right' }}>
                  ${total.toFixed(2)}
                </Text>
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
  filterBar: { justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  periodBtn: {
    flex: 1,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pdfBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  platformIconsRow: {
    gap: 8,
    alignItems: 'center',
  },
  platformSquareBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiGrid: {
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  kpiCard: { width: '48.2%', padding: 14 },
  kpiLbl: { fontSize: 11.5, fontWeight: '600' },
  kpiVal: { fontSize: 21, fontWeight: '900', marginTop: 4, marginBottom: 2 },
  platRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 6,
  },
  platIdentity: {
    alignItems: 'center',
    gap: 8,
    minWidth: 96,
  },
  platMiniIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platStatsGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  statMiniPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
});
