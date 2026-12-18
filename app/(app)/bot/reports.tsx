import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import { BotPlatform } from '@/lib/bot/types';
import { fetchBotLiveReportMetrics, LivePageMetric } from '@/lib/bot/botSocialClient';
import { PeriodFilterModal } from '@/components/shared/PeriodFilterModal';
import type { PeriodKey } from '@/utils/dateRanges';
import { useResponsive } from '@/hooks/useResponsive';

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
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const { width: windowWidth } = useWindowDimensions();
  const { isTablet, contentContainerStyle } = useResponsive();
  const isKu = language === 'ku';

  const navMaxWidth = isTablet ? Math.min(windowWidth - 32, 680) : windowWidth - 32;
  const catGap = isTablet ? 12 : 10;
  const catBtnSize = Math.max(44, Math.min(isTablet ? 64 : 56, Math.floor((navMaxWidth - catGap * 4) / 5)));

  const { posts, rules, connections } = useBotStore();
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('all');
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [showPeriodModal, setShowPeriodModal] = useState(false);

  const [loadingLive, setLoadingLive] = useState(false);
  const [livePageMetrics, setLivePageMetrics] = useState<LivePageMetric[]>([]);

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';

  const activeIgPages = useMemo(
    () => (connections?.instagram?.pages || []).filter((p) => p.active && p.igAccount?.id),
    [connections?.instagram?.pages],
  );
  const activeFbPages = useMemo(
    () => (connections?.facebook?.pages || []).filter((p) => p.active),
    [connections?.facebook?.pages],
  );

  const periodBounds = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekAgo = startOfToday - 6 * 86400000;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const yearStart = new Date(now.getFullYear(), 0, 1).getTime();

    if (period === 'today') return { sinceMs: startOfToday, untilMs: undefined };
    if (period === 'week') return { sinceMs: weekAgo, untilMs: undefined };
    if (period === 'month') return { sinceMs: monthStart, untilMs: undefined };
    if (period === 'year') return { sinceMs: yearStart, untilMs: undefined };
    if (period === 'custom' && customFrom && customTo) {
      return {
        sinceMs: new Date(customFrom).getTime(),
        untilMs: new Date(customTo).getTime() + 86399999,
      };
    }
    return { sinceMs: undefined, untilMs: undefined };
  }, [period, customFrom, customTo]);

  const loadLiveMetrics = useCallback(async () => {
    if (activeIgPages.length === 0 && activeFbPages.length === 0) {
      setLivePageMetrics([]);
      return;
    }
    setLoadingLive(true);
    try {
      const res = await fetchBotLiveReportMetrics({
        igPages: activeIgPages,
        fbPages: activeFbPages,
        sinceMs: periodBounds.sinceMs,
        untilMs: periodBounds.untilMs,
      });
      if (res.ok) {
        setLivePageMetrics(res.pageMetrics);
      }
    } finally {
      setLoadingLive(false);
    }
  }, [activeIgPages, activeFbPages, periodBounds]);

  useEffect(() => {
    loadLiveMetrics();
  }, [loadLiveMetrics]);

  const filteredLocalPosts = useMemo(() => {
    return posts.filter((p) => {
      if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
      const t = new Date(p.createdAt).getTime();
      if (periodBounds.sinceMs && t < periodBounds.sinceMs) return false;
      if (periodBounds.untilMs && t > periodBounds.untilMs) return false;
      return true;
    });
  }, [posts, platformFilter, periodBounds]);

  const filteredLiveMetrics = useMemo(() => {
    if (platformFilter === 'all') return livePageMetrics;
    return livePageMetrics.filter((m) => m.platform === platformFilter);
  }, [livePageMetrics, platformFilter]);

  const metrics = useMemo(() => {
    const livePosts = filteredLiveMetrics.reduce((s, m) => s + m.postsCount, 0);
    const liveComments = filteredLiveMetrics.reduce((s, m) => s + m.commentsCount, 0);
    const liveMessages = filteredLiveMetrics.reduce((s, m) => s + m.messagesCount, 0);
    const liveUnread = filteredLiveMetrics.reduce((s, m) => s + m.unreadMessagesCount, 0);
    const liveLikes = filteredLiveMetrics.reduce((s, m) => s + m.likesCount, 0);

    const localPosts = filteredLocalPosts.length;
    const publishedCount = filteredLocalPosts.filter((p) => p.status === 'published').length + livePosts;
    const scheduledCount = filteredLocalPosts.filter((p) => p.status === 'scheduled').length;
    const totalComments = filteredLocalPosts.reduce((s, p) => s + (p.commentsReplied || 0), 0) + liveComments;
    const totalMessages = filteredLocalPosts.reduce((s, p) => s + (p.messagesReplied || 0), 0) + liveMessages;
    const totalLikes = filteredLocalPosts.reduce((s, p) => s + (p.likes || 0), 0) + liveLikes;
    const connectedCount = rules.connectedPlatforms.length;

    return {
      totalPosts: localPosts + livePosts,
      publishedCount,
      scheduledCount,
      totalComments,
      totalMessages,
      unreadMessages: liveUnread,
      totalLikes,
      connectedCount,
    };
  }, [filteredLocalPosts, filteredLiveMetrics, rules.connectedPlatforms.length]);

  const platformBreakdown = useMemo(() => {
    const platforms: BotPlatform[] = ['tiktok', 'instagram', 'facebook', 'youtube'];
    return platforms.map((pl) => {
      const localList = filteredLocalPosts.filter((p) => p.platform === pl);
      const liveList = filteredLiveMetrics.filter((m) => m.platform === pl);
      return {
        platform: pl,
        posts: localList.length + liveList.reduce((s, m) => s + m.postsCount, 0),
        comments: localList.reduce((s, p) => s + (p.commentsReplied || 0), 0) + liveList.reduce((s, m) => s + m.commentsCount, 0),
        messages: localList.reduce((s, p) => s + (p.messagesReplied || 0), 0) + liveList.reduce((s, m) => s + m.messagesCount, 0),
        connected: rules.connectedPlatforms.includes(pl),
      };
    });
  }, [filteredLocalPosts, filteredLiveMetrics, rules.connectedPlatforms]);

  const periodLabel = useMemo(() => {
    if (period === 'today') return isKu ? 'ئەمڕۆ' : 'Today';
    if (period === 'week') return isKu ? 'ئەم هەفتەیە' : 'This Week';
    if (period === 'month') return isKu ? 'ئەم مانگە' : 'This Month';
    if (period === 'year') return isKu ? 'ئەم ساڵە' : 'This Year';
    if (period === 'custom' && customFrom && customTo) {
      return `${customFrom} - ${customTo}`;
    }
    return isKu ? 'هەموو کاتەکان' : 'All Time';
  }, [period, customFrom, customTo, isKu]);

  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';

  return (
    <View style={[styles.root, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isKu ? 'ڕاپۆرت و ئاماری بۆتەکەم' : 'My Bot Reports'}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              loadLiveMetrics();
            }}
            disabled={loadingLive}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {loadingLive ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="refresh" size={20} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={[styles.scrollContent, contentContainerStyle]} showsVerticalScrollIndicator={false}>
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

          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.countBadge, { color: textSecondary }]}>
              {metrics.totalPosts.toLocaleString('en-US')}
            </Text>
            <Text style={[styles.countBadge, { color: textSecondary }]}>
              {isKu ? 'پۆست' : 'Posts'}
            </Text>
          </View>
        </View>

        {/* 5 Square Platform Icon Filters */}
        <View style={[styles.platformIconRow, { gap: catGap, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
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
                    width: catBtnSize,
                    height: catBtnSize,
                    backgroundColor: active ? colors.primary : cardBg,
                    borderColor: active ? colors.primary : borderCol,
                  },
                ]}
              >
                <Ionicons name={pl.icon} size={Math.round(catBtnSize * 0.42)} color={iconColor} />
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
              {metrics.totalPosts.toLocaleString('en-US')}
            </Text>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>{metrics.publishedCount.toLocaleString('en-US')}</Text>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>{isKu ? 'بڵاوکراوە' : 'published'}</Text>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>•</Text>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>{metrics.scheduledCount.toLocaleString('en-US')}</Text>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>{isKu ? 'کاتی' : 'scheduled'}</Text>
            </View>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={[styles.kpiTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.kpiLabel, { color: textSecondary }]} numberOfLines={1}>
                {isKu ? 'کۆمێنتەکان' : 'Comments'}
              </Text>
              <Ionicons name="chatbubble-ellipses-outline" size={16} color="#10B981" />
            </View>
            <Text style={[styles.kpiValue, { color: '#10B981', textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.totalComments.toLocaleString('en-US')}
            </Text>
            <Text style={[styles.kpiSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {rules.autoReplyComments ? (isKu ? 'ئۆتۆماتیکی چالاکە' : 'Auto-reply ON') : (isKu ? 'ناچالاکە' : 'Paused')}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={[styles.kpiTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.kpiLabel, { color: textSecondary }]} numberOfLines={1}>
                {isKu ? 'نامە هاتووەکان' : 'Incoming DMs'}
              </Text>
              <Ionicons name="paper-plane-outline" size={16} color="#3B82F6" />
            </View>
            <Text style={[styles.kpiValue, { color: '#3B82F6', textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.totalMessages.toLocaleString('en-US')}
            </Text>
            <Text style={[styles.kpiSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
              {metrics.unreadMessages > 0
                ? isKu
                  ? `${metrics.unreadMessages} نەخوێندراوە`
                  : `${metrics.unreadMessages} unread`
                : rules.autoReplyMessages
                  ? isKu
                    ? 'ئۆتۆماتیکی چالاکە'
                    : 'Auto-reply ON'
                  : isKu
                    ? 'ناچالاکە'
                    : 'Paused'}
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
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 4 }}>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>{metrics.totalLikes.toLocaleString('en-US')}</Text>
              <Text style={[styles.kpiSub, { color: textSecondary }]}>{isKu ? 'لایک' : 'likes'}</Text>
            </View>
          </View>
        </View>

        {/* Per-Page Live Breakdown Card (for active Instagram & Facebook pages) */}
        {filteredLiveMetrics.length > 0 && (
          <View style={[styles.breakdownCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <Text style={[styles.sectionTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
              {isKu ? 'ئاماری پەیجە چالاکەکان' : 'Active Pages Breakdown'}
            </Text>
            {filteredLiveMetrics.map((pg, idx) => (
              <View
                key={`${pg.platform}_${pg.pageId}`}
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
                  {pg.pageAvatar ? (
                    <Image source={{ uri: pg.pageAvatar }} style={styles.pageAvatar} />
                  ) : (
                    <View style={[styles.smallPlatformBox, { backgroundColor: isDark ? colors.gray200 : '#F1F5F9' }]}>
                      <Ionicons
                        name={pg.platform === 'instagram' ? 'logo-instagram' : 'logo-facebook'}
                        size={18}
                        color={pg.platform === 'instagram' ? '#E1306C' : '#1877F2'}
                      />
                    </View>
                  )}
                  <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', flex: 1 }}>
                    <Text style={[styles.platformName, { color: textPrimary }]} numberOfLines={1}>
                      {pg.pageName}
                    </Text>
                    <Text style={[styles.platformStatus, { color: pg.platform === 'instagram' ? '#E1306C' : '#1877F2' }]}>
                      {pg.platform.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View style={[styles.breakdownStats, { alignItems: isRTL ? 'flex-start' : 'flex-end' }]}>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={[styles.breakdownVal, { color: textPrimary }]}>{pg.postsCount.toLocaleString('en-US')}</Text>
                    <Text style={[styles.breakdownVal, { color: textPrimary }]}>{isKu ? 'پۆست' : 'posts'}</Text>
                  </View>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>{pg.commentsCount.toLocaleString('en-US')}</Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>{isKu ? 'کۆمێنت' : 'comments'}</Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>•</Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>{pg.messagesCount.toLocaleString('en-US')}</Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>{isKu ? 'نامە' : 'DMs'}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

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
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={[styles.breakdownVal, { color: textPrimary }]}>
                      {item.posts.toLocaleString('en-US')}
                    </Text>
                    <Text style={[styles.breakdownVal, { color: textPrimary }]}>
                      {isKu ? 'پۆست' : 'posts'}
                    </Text>
                  </View>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>
                      {item.comments.toLocaleString('en-US')}
                    </Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>
                      {isKu ? 'کۆمێنت' : 'comments'}
                    </Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>•</Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>
                      {item.messages.toLocaleString('en-US')}
                    </Text>
                    <Text style={[styles.breakdownSub, { color: textSecondary }]}>
                      {isKu ? 'نامە' : 'DMs'}
                    </Text>
                  </View>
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
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformIconBtn: {
    borderRadius: 15,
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
  pageAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
