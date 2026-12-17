import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import { BotPlatform } from '@/lib/bot/types';
import { PeriodFilterModal } from '@/components/shared/PeriodFilterModal';
import type { PeriodKey } from '@/utils/dateRanges';

type PlatformFilter = 'all' | BotPlatform;

const PLATFORM_FILTERS: {
  id: PlatformFilter;
  labelKu: string;
  labelEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  { id: 'all', labelKu: 'هەموو', labelEn: 'All', icon: 'apps', color: '#D4AF37' },
  { id: 'tiktok', labelKu: 'تیکتۆک', labelEn: 'TikTok', icon: 'logo-tiktok', color: '#111827' },
  { id: 'instagram', labelKu: 'ئینستاگرام', labelEn: 'Instagram', icon: 'logo-instagram', color: '#E1306C' },
  { id: 'facebook', labelKu: 'فەیسبووک', labelEn: 'Facebook', icon: 'logo-facebook', color: '#1877F2' },
  { id: 'youtube', labelKu: 'یوتیوب', labelEn: 'YouTube', icon: 'logo-youtube', color: '#FF0000' },
];

export default function BotReportsScreen() {
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const isKu = language === 'ku';

  const { posts, rules } = useBotStore();
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('all');
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';

  const filteredPosts = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekAgo = startOfToday - 6 * 86400000;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return posts.filter((p) => {
      if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
      const t = new Date(p.createdAt).getTime();
      if (period === 'today') return t >= startOfToday;
      if (period === 'week') return t >= weekAgo;
      if (period === 'month') return t >= monthStart;
      if (period === 'custom' && customFrom && customTo) {
        const s = new Date(customFrom).getTime();
        const e = new Date(customTo).getTime() + 86399999;
        return t >= s && t <= e;
      }
      return true;
    });
  }, [posts, platformFilter, period, customFrom, customTo]);

  const metrics = useMemo(() => {
    const totalPosts = filteredPosts.length;
    const publishedCount = filteredPosts.filter((p) => p.status === 'published').length;
    const scheduledCount = filteredPosts.filter((p) => p.status === 'scheduled').length;
    const totalCommentsReplied = filteredPosts.reduce((s, p) => s + (p.commentsReplied || 0), 0);
    const totalMessagesReplied = filteredPosts.reduce((s, p) => s + (p.messagesReplied || 0), 0);
    const totalLikes = filteredPosts.reduce((s, p) => s + (p.likes || 0), 0);
    const connectedCount = rules.connectedPlatforms.length;
    return {
      totalPosts,
      publishedCount,
      scheduledCount,
      totalCommentsReplied,
      totalMessagesReplied,
      totalLikes,
      connectedCount,
    };
  }, [filteredPosts, rules.connectedPlatforms.length]);

  const platformBreakdown = useMemo(() => {
    const platforms: BotPlatform[] = ['tiktok', 'instagram', 'facebook', 'youtube'];
    return platforms.map((pl) => {
      const list = filteredPosts.filter((p) => p.platform === pl);
      return {
        platform: pl,
        posts: list.length,
        comments: list.reduce((s, p) => s + (p.commentsReplied || 0), 0),
        messages: list.reduce((s, p) => s + (p.messagesReplied || 0), 0),
        connected: rules.connectedPlatforms.includes(pl),
      };
    });
  }, [filteredPosts, rules.connectedPlatforms]);

  const periodLabel = useMemo(() => {
    if (period === 'today') return isKu ? 'ئەمڕۆ' : 'Today';
    if (period === 'week') return isKu ? 'ئەم هەفتەیە' : 'This Week';
    if (period === 'month') return isKu ? 'ئەم مانگە' : 'This Month';
    if (period === 'custom' && customFrom && customTo) {
      return `${customFrom} - ${customTo}`;
    }
    return isKu ? 'هەموو کاتەکان' : 'All Time';
  }, [period, customFrom, customTo, isKu]);

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExportingPdf(true);
    try {
      const rowsHtml = platformBreakdown
        .map(
          (row) => `
          <tr>
            <td style="text-transform:uppercase;font-weight:700;">${row.platform}</td>
            <td>${row.connected ? (isKu ? 'گرێدراوە' : 'Connected') : (isKu ? 'نەبەستراوە' : 'Offline')}</td>
            <td>${row.posts}</td>
            <td>${row.comments.toLocaleString()}</td>
            <td>${row.messages.toLocaleString()}</td>
          </tr>`,
        )
        .join('');

      const html = `
        <!DOCTYPE html>
        <html dir="${isRTL ? 'rtl' : 'ltr'}">
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 28px; color: #0F172A; }
            h1 { margin: 0 0 6px 0; font-size: 22px; color: #0F172A; }
            .sub { color: #64748B; font-size: 13px; margin-bottom: 20px; }
            .grid { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 22px; }
            .card { flex: 1 1 42%; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px; background: #F8FAFC; }
            .card-label { font-size: 12px; color: #64748B; margin-bottom: 6px; }
            .card-val { font-size: 20px; font-weight: 800; color: #0F172A; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { border-bottom: 1px solid #E2E8F0; padding: 10px 8px; text-align: ${isRTL ? 'right' : 'left'}; font-size: 13px; }
            th { background: #F1F5F9; font-weight: 700; }
          </style>
        </head>
        <body>
          <h1>${isKu ? 'ڕاپۆرتی بۆتەکەم — فرۆشیار' : 'My Bot Report — Froshiar'}</h1>
          <div class="sub">${isKu ? 'ماوە:' : 'Period:'} ${periodLabel}</div>
          <div class="grid">
            <div class="card">
              <div class="card-label">${isKu ? 'کۆی پۆستەکان' : 'Total Posts'}</div>
              <div class="card-val">${metrics.totalPosts}</div>
            </div>
            <div class="card">
              <div class="card-label">${isKu ? 'وەڵامی کۆمێنتەکان' : 'Comments Replied'}</div>
              <div class="card-val">${metrics.totalCommentsReplied.toLocaleString()}</div>
            </div>
            <div class="card">
              <div class="card-label">${isKu ? 'وەڵامی نامەکان (DM)' : 'DMs Replied'}</div>
              <div class="card-val">${metrics.totalMessagesReplied.toLocaleString()}</div>
            </div>
            <div class="card">
              <div class="card-label">${isKu ? 'هەژمارە گرێدراوەکان' : 'Connected Accounts'}</div>
              <div class="card-val">${metrics.connectedCount} / 4</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>${isKu ? 'پلاتفۆرم' : 'Platform'}</th>
                <th>${isKu ? 'دۆخ' : 'Status'}</th>
                <th>${isKu ? 'پۆست' : 'Posts'}</th>
                <th>${isKu ? 'کۆمێنت' : 'Comments'}</th>
                <th>${isKu ? 'نامە' : 'DMs'}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
      }
    } catch {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'دروستکردنی PDF سەرکەوتوو نەبوو' : 'Failed to export PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';
  const pageBg = isDark ? colors.white : '#F8FAFC';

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
          {isKu ? 'ڕاپۆرت و ئاماری بۆتەکەم' : 'My Bot Reports'}
        </Text>

        <TouchableOpacity
          onPress={handleExportPdf}
          disabled={exportingPdf}
          style={[styles.iconBtn, { backgroundColor: isDark ? '#D4AF3722' : '#FEF3C7' }]}
        >
          {exportingPdf ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Period Filter + Post Count Row */}
        <View style={[styles.filterTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setShowPeriodModal(true);
            }}
            style={[
              styles.periodBtn,
              {
                backgroundColor: cardBg,
                borderColor: borderCol,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <Text style={[styles.periodBtnText, { color: textPrimary }]}>{periodLabel}</Text>
            <Ionicons name="chevron-down" size={14} color={textSecondary} />
          </TouchableOpacity>

          <Text style={[styles.countBadge, { color: textSecondary }]}>
            {isKu ? `${metrics.totalPosts} پۆست` : `${metrics.totalPosts} Posts`}
          </Text>
        </View>

        {/* 5 Square Platform Icon Filters */}
        <View style={[styles.platformIconRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {PLATFORM_FILTERS.map((pl) => {
            const active = platformFilter === pl.id;
            const iconColor = active
              ? '#FFFFFF'
              : pl.id === 'tiktok'
                ? isDark
                  ? '#F8FAFC'
                  : '#111827'
                : pl.color;
            return (
              <TouchableOpacity
                key={pl.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setPlatformFilter(pl.id);
                }}
                activeOpacity={0.8}
                style={[
                  styles.platformIconBtn,
                  {
                    backgroundColor: active ? colors.primary : cardBg,
                    borderColor: active ? colors.primary : borderCol,
                  },
                ]}
              >
                <Ionicons name={pl.icon} size={20} color={iconColor} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 2x2 Responsive KPI Grid */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={[styles.kpiTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.kpiLabel, { color: textSecondary }]} numberOfLines={1}>
                {isKu ? 'کۆی پۆستەکان' : 'Total Posts'}
              </Text>
              <Ionicons name="albums-outline" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.kpiValue, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.totalPosts}
            </Text>
            <Text style={[styles.kpiSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {isKu
                ? `${metrics.publishedCount} بڵاوکراوە • ${metrics.scheduledCount} کاتی`
                : `${metrics.publishedCount} published • ${metrics.scheduledCount} scheduled`}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={[styles.kpiTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.kpiLabel, { color: textSecondary }]} numberOfLines={1}>
                {isKu ? 'وەڵامی کۆمێنتەکان' : 'Comments Replied'}
              </Text>
              <Ionicons name="chatbubble-ellipses-outline" size={16} color="#10B981" />
            </View>
            <Text style={[styles.kpiValue, { color: '#10B981', textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.totalCommentsReplied.toLocaleString()}
            </Text>
            <Text style={[styles.kpiSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {rules.autoReplyComments ? (isKu ? 'ئۆتۆماتیکی چالاکە' : 'Auto-reply ON') : (isKu ? 'ناچالاکە' : 'Paused')}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={[styles.kpiTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.kpiLabel, { color: textSecondary }]} numberOfLines={1}>
                {isKu ? 'وەڵامی نامەکان' : 'DMs Replied'}
              </Text>
              <Ionicons name="paper-plane-outline" size={16} color="#3B82F6" />
            </View>
            <Text style={[styles.kpiValue, { color: '#3B82F6', textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.totalMessagesReplied.toLocaleString()}
            </Text>
            <Text style={[styles.kpiSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {rules.autoReplyMessages ? (isKu ? 'ئۆتۆماتیکی چالاکە' : 'Auto-reply ON') : (isKu ? 'ناچالاکە' : 'Paused')}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={[styles.kpiTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.kpiLabel, { color: textSecondary }]} numberOfLines={1}>
                {isKu ? 'هەژمارە گرێدراوەکان' : 'Connected Accounts'}
              </Text>
              <Ionicons name="link-outline" size={16} color="#EC4899" />
            </View>
            <Text style={[styles.kpiValue, { color: '#EC4899', textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.connectedCount} / 4
            </Text>
            <Text style={[styles.kpiSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {isKu ? `${metrics.totalLikes.toLocaleString()} لایک` : `${metrics.totalLikes.toLocaleString()} likes`}
            </Text>
          </View>
        </View>

        {/* Platform Breakdown Card */}
        <View style={[styles.breakdownCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.sectionTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
            {isKu ? 'دابەشبوون بەپێی پلاتفۆرم' : 'Breakdown by Platform'}
          </Text>

          {platformBreakdown.map((item, idx) => {
            const meta = PLATFORM_FILTERS.find((f) => f.id === item.platform);
            const iconColor =
              item.platform === 'tiktok' ? (isDark ? '#F8FAFC' : '#111827') : meta?.color || colors.primary;
            return (
              <View
                key={item.platform}
                style={[
                  styles.breakdownRow,
                  {
                    borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                    borderTopColor: borderCol,
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <View style={[styles.breakdownLeft, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.smallPlatformBox, { backgroundColor: isDark ? colors.gray200 : '#F1F5F9' }]}>
                    <Ionicons name={meta?.icon || 'globe-outline'} size={18} color={iconColor} />
                  </View>
                  <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text style={[styles.platformName, { color: textPrimary }]}>
                      {isKu ? meta?.labelKu : meta?.labelEn}
                    </Text>
                    <Text style={[styles.platformStatus, { color: item.connected ? '#10B981' : textSecondary }]}>
                      {item.connected ? (isKu ? 'گرێدراوە' : 'Connected') : (isKu ? 'گرێنەدراوە' : 'Disconnected')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.breakdownStats, { alignItems: isRTL ? 'flex-start' : 'flex-end' }]}>
                  <Text style={[styles.breakdownVal, { color: textPrimary }]}>
                    {isKu ? `${item.posts} پۆست` : `${item.posts} posts`}
                  </Text>
                  <Text style={[styles.breakdownSub, { color: textSecondary }]}>
                    {isKu
                      ? `${item.comments} کۆمێنت • ${item.messages} نامە`
                      : `${item.comments} comments • ${item.messages} DMs`}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <PeriodFilterModal
        visible={showPeriodModal}
        onClose={() => setShowPeriodModal(false)}
        current={period}
        includeAll
        onSelect={(key, from, to) => {
          setPeriod(key);
          if (from) setCustomFrom(from);
          if (to) setCustomTo(to);
          setShowPeriodModal(false);
        }}
        onExportPdf={handleExportPdf}
        isExportingPdf={exportingPdf}
      />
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
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  filterTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodBtn: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  periodBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  countBadge: {
    fontSize: 13,
    fontWeight: '600',
  },
  platformIconRow: {
    justifyContent: 'space-between',
    gap: 10,
  },
  platformIconBtn: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 54,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  kpiTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  kpiSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  breakdownCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  breakdownRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 10,
  },
  breakdownLeft: {
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  smallPlatformBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformName: {
    fontSize: 14,
    fontWeight: '700',
  },
  platformStatus: {
    fontSize: 11,
    fontWeight: '600',
  },
  breakdownStats: {
    gap: 2,
  },
  breakdownVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  breakdownSub: {
    fontSize: 11,
    fontWeight: '500',
  },
});
