import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  Image,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import type { BotPlatform, BotPostStatus } from '@/lib/bot/types';
import { fetchActivePagesPosts, MetaOverviewPost } from '@/lib/bot/botSocialClient';
import { MODAL_SUPPORTED_ORIENTATIONS } from '@/constants/theme';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

const STATUS_COLORS: Record<BotPostStatus, string> = {
  published: '#10B981',
  scheduled: '#F59E0B',
  draft: '#64748B',
};

const PLATFORM_COLORS: Record<BotPlatform, string> = {
  tiktok: '#EC4899',
  instagram: '#E1306C',
  facebook_instagram: '#8B5CF6',
  facebook: '#1877F2',
  youtube: '#EF4444',
};

interface CombinedPostItem {
  id: string;
  source: 'live' | 'local';
  platform: BotPlatform;
  status: BotPostStatus;
  pageId?: string;
  pageName?: string;
  pageAvatar?: string;
  caption: string;
  mediaUrl?: string;
  permalink?: string;
  likes: number;
  comments: number;
  views: number;
  createdAt: string;
}

export default function BotPostsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';

  const { posts, connections, deletePost } = useBotStore();
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | BotPostStatus>('all');
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<'all' | BotPlatform>('all');
  const [selectedPageId, setSelectedPageId] = useState<string>('all');
  const [livePosts, setLivePosts] = useState<MetaOverviewPost[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  const activeIgPages = useMemo(
    () => (connections?.instagram?.pages || []).filter((p) => p.active && p.igAccount?.id),
    [connections?.instagram?.pages],
  );

  const activeFbPages = useMemo(
    () => (connections?.facebook?.pages || []).filter((p) => p.active),
    [connections?.facebook?.pages],
  );

  const activePageChips = useMemo(() => {
    const map = new Map<string, { id: string; label: string; platform: 'instagram' | 'facebook'; avatar?: string }>();
    if (platformFilter === 'all' || platformFilter === 'instagram' || platformFilter === 'facebook_instagram') {
      for (const pg of activeIgPages) {
        const key = `ig_${pg.id}`;
        map.set(key, {
          id: pg.id,
          label: pg.igAccount?.username ? `@${pg.igAccount.username}` : pg.name,
          platform: 'instagram',
          avatar: pg.igAccount?.profilePictureUrl || pg.pictureUrl,
        });
      }
    }
    if (platformFilter === 'all' || platformFilter === 'facebook' || platformFilter === 'facebook_instagram') {
      for (const pg of activeFbPages) {
        const key = `fb_${pg.id}`;
        map.set(key, {
          id: pg.id,
          label: pg.name,
          platform: 'facebook',
          avatar: pg.pictureUrl,
        });
      }
    }
    return Array.from(map.values());
  }, [activeIgPages, activeFbPages, platformFilter]);

  const loadLivePosts = useCallback(async () => {
    if (activeIgPages.length === 0 && activeFbPages.length === 0) {
      setLivePosts([]);
      return;
    }
    setLoadingLive(true);
    try {
      const results: MetaOverviewPost[] = [];
      if (activeIgPages.length > 0) {
        const igRes = await fetchActivePagesPosts({ pages: activeIgPages, platform: 'instagram' });
        if (igRes.ok && igRes.posts) results.push(...igRes.posts);
      }
      if (activeFbPages.length > 0) {
        const fbRes = await fetchActivePagesPosts({ pages: activeFbPages, platform: 'facebook' });
        if (fbRes.ok && fbRes.posts) results.push(...fbRes.posts);
      }
      setLivePosts(results);
    } finally {
      setLoadingLive(false);
    }
  }, [activeIgPages, activeFbPages]);

  useEffect(() => {
    loadLivePosts();
  }, [loadLivePosts]);

  useEffect(() => {
    if (selectedPageId !== 'all' && !activePageChips.some((c) => c.id === selectedPageId)) {
      setSelectedPageId('all');
    }
  }, [activePageChips, selectedPageId]);

  const combinedPosts = useMemo<CombinedPostItem[]>(() => {
    const liveMapped: CombinedPostItem[] = livePosts.map((lp) => ({
      id: `live_${lp.platform}_${lp.id}`,
      source: 'live',
      platform: lp.platform,
      status: 'published',
      pageId: lp.pageId,
      pageName: lp.pageName,
      pageAvatar: lp.pageAvatar,
      caption: lp.caption,
      mediaUrl: lp.mediaUrl,
      permalink: lp.permalink,
      likes: lp.likes || 0,
      comments: lp.comments || 0,
      views: lp.views || 0,
      createdAt: lp.createdAt,
    }));

    const localMapped: CombinedPostItem[] = posts.map((p) => ({
      id: p.id,
      source: 'local',
      platform: p.platform,
      status: p.status,
      caption: p.caption,
      mediaUrl: p.mediaUri,
      likes: p.likes || 0,
      comments: p.commentsReplied || 0,
      views: 0,
      createdAt: p.createdAt,
    }));

    return [...liveMapped, ...localMapped].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [livePosts, posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedPosts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (platformFilter !== 'all' && p.platform !== platformFilter) {
        if (platformFilter === 'facebook_instagram' && (p.platform === 'facebook' || p.platform === 'instagram')) {
          // match
        } else {
          return false;
        }
      }
      if (selectedPageId !== 'all' && p.pageId !== selectedPageId) return false;
      if (q && !`${p.caption} ${p.platform} ${p.pageName || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [combinedPosts, search, statusFilter, platformFilter, selectedPageId]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, p) => {
        acc.posts += 1;
        acc.likes += p.likes;
        acc.comments += p.comments;
        acc.views += p.views;
        return acc;
      },
      { posts: 0, likes: 0, comments: 0, views: 0 },
    );
  }, [filtered]);

  const statusLabel = (st: BotPostStatus) => {
    if (st === 'published') return isKu ? 'بڵاوکراوەتەوە' : 'Published';
    if (st === 'scheduled') return isKu ? 'لە خشتەدایە' : 'Scheduled';
    return isKu ? 'ڕەشنووس' : 'Draft';
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isKu ? 'بینینی پۆستەکان' : 'Bot Posts'}
        showBack
        onBack={() => router.back()}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              loadLivePosts();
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

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        {/* Search Icon + Status Select */}
        <View style={[styles.topFilterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSearchOpen((v) => {
                if (v) setSearch('');
                return !v;
              });
            }}
            style={[
              styles.searchIconBtn,
              {
                backgroundColor: searchOpen || search.trim() ? colors.primary : isDark ? '#1E293B' : '#FFFFFF',
                borderColor: searchOpen || search.trim() ? colors.primary : isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <Ionicons
              name={searchOpen ? 'close' : 'search'}
              size={20}
              color={searchOpen || search.trim() ? '#0F172A' : colors.black}
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setStatusPickerOpen(true)}
            style={[
              styles.statusSelectBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: statusFilter !== 'all' ? STATUS_COLORS[statusFilter] : isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: statusFilter === 'all' ? colors.primary : STATUS_COLORS[statusFilter],
                }}
              />
              <Text style={[{ fontSize: 13, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {statusFilter === 'all' ? (isKu ? 'هەموو دۆخەکان' : 'All Statuses') : statusLabel(statusFilter)}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={colors.gray500} />
          </TouchableOpacity>
        </View>

        {searchOpen && (
          <View
            style={[
              styles.searchBox,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <Ionicons name="search" size={17} color={colors.gray400} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={isKu ? 'گەڕان بە پۆست یان پەیجدا...' : 'Search posts or pages...'}
              placeholderTextColor={colors.gray400}
              style={[styles.searchInput, { color: colors.black, textAlign }]}
            />
          </View>
        )}

        {/* 5 Square Platform Icons */}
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
                {pf === 'facebook_instagram' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                    <Ionicons name="logo-facebook" size={16} color={active ? '#1877F2' : isDark ? '#CBD5E1' : '#334155'} />
                    <Ionicons name="logo-instagram" size={16} color={active ? '#E1306C' : isDark ? '#CBD5E1' : '#334155'} />
                  </View>
                ) : (
                  <Ionicons
                    name={pf === 'tiktok' ? 'logo-tiktok' : pf === 'instagram' ? 'logo-instagram' : pf === 'facebook' ? 'logo-facebook' : 'logo-youtube'}
                    size={21}
                    color={active ? color : isDark ? '#CBD5E1' : '#334155'}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Active Pages Filter Bar (Separates posts per selected active Page!) */}
        {activePageChips.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.pageChipsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          >
            <TouchableOpacity
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSelectedPageId('all');
              }}
              style={[
                styles.pageChip,
                {
                  backgroundColor: selectedPageId === 'all' ? colors.primary : isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: selectedPageId === 'all' ? colors.primary : isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: selectedPageId === 'all' ? '#0F172A' : colors.black }}>
                {isKu ? `هەموو پەیجە چالاکەکان (${activePageChips.length})` : `All Active (${activePageChips.length})`}
              </Text>
            </TouchableOpacity>

            {activePageChips.map((chip) => {
              const active = selectedPageId === chip.id;
              return (
                <TouchableOpacity
                  key={`${chip.platform}_${chip.id}`}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedPageId(chip.id);
                  }}
                  style={[
                    styles.pageChip,
                    {
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      backgroundColor: active ? colors.primary : isDark ? '#1E293B' : '#FFFFFF',
                      borderColor: active ? colors.primary : isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  {chip.avatar ? (
                    <Image source={{ uri: chip.avatar }} style={styles.chipAvatar} />
                  ) : null}
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#0F172A' : colors.black }}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Selected Page / Filter Summary Strip */}
        {(filtered.length > 0 || loadingLive) && (
          <PremiumCard style={styles.summaryCard}>
            <View style={[styles.summaryStrip, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.metricCell}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.black }}>{summary.posts.toLocaleString('en-US')}</Text>
                <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'پۆست' : 'Posts'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#E1306C' }}>{summary.likes.toLocaleString('en-US')}</Text>
                <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'لایک' : 'Likes'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#10B981' }}>{summary.comments.toLocaleString('en-US')}</Text>
                <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'کۆمێنت' : 'Comments'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#3B82F6' }}>{summary.views.toLocaleString('en-US')}</Text>
                <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'ڤیو' : 'Views'}</Text>
              </View>
            </View>
          </PremiumCard>
        )}

        {loadingLive && filtered.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[{ fontSize: 13.5, fontWeight: '600', color: colors.gray500, marginTop: 10 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'خەریکی هێنانی پۆستەکانم...' : 'Loading posts from active pages...'}
            </Text>
          </PremiumCard>
        ) : filtered.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <Ionicons name="albums-outline" size={38} color={colors.gray400} />
            <Text style={[{ fontSize: 14.5, fontWeight: '700', color: colors.gray500, marginTop: 10 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'هیچ پۆستێک نەدۆزرایەوە' : 'No posts found'}
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(app)/bot/ai-assistant' as never)}
              style={[styles.createBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[{ fontSize: 13, fontWeight: '800', color: '#0F172A' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'دروستکردنی پۆست بە AI' : 'Create Post with AI'}
              </Text>
            </TouchableOpacity>
          </PremiumCard>
        ) : (
          filtered.map((p) => {
            const stColor = STATUS_COLORS[p.status];
            return (
              <PremiumCard key={p.id} style={styles.itemCard}>
                <View style={[styles.itemTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    {p.pageAvatar ? (
                      <Image source={{ uri: p.pageAvatar }} style={styles.postPageAvatar} />
                    ) : null}
                    <View style={[styles.platformBadge, { backgroundColor: `${PLATFORM_COLORS[p.platform]}20` }]}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: PLATFORM_COLORS[p.platform] }}>
                        {p.pageName || (p.platform === 'facebook_instagram' ? 'FB & IG' : p.platform.toUpperCase())}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.statusBadge, { backgroundColor: `${stColor}20` }]}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: stColor }}>{statusLabel(p.status)}</Text>
                    </View>
                    {p.permalink ? (
                      <TouchableOpacity onPress={() => Linking.openURL(p.permalink!).catch(() => {})}>
                        <Ionicons name="open-outline" size={17} color={colors.primary} />
                      </TouchableOpacity>
                    ) : null}
                    {p.source === 'local' ? (
                      <TouchableOpacity onPress={() => deletePost(p.id)}>
                        <Ionicons name="trash-outline" size={17} color="#EF4444" />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>

                {p.mediaUrl ? (
                  <Image source={{ uri: p.mediaUrl }} style={styles.postThumb} resizeMode="cover" />
                ) : null}

                {!!p.caption && (
                  <Text style={[{ fontSize: 13, color: colors.black, marginTop: 8, textAlign, lineHeight: 19 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                    {p.caption}
                  </Text>
                )}

                <View style={[styles.metricsStrip, { flexDirection: isRTL ? 'row-reverse' : 'row', borderTopColor: isDark ? '#334155' : '#E2E8F0' }]}>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#E1306C' }}>{fmtIQD(p.likes)}</Text>
                    <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'لایک' : 'Likes'}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#10B981' }}>{fmtIQD(p.comments)}</Text>
                    <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'کۆمێنت' : 'Comments'}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#3B82F6' }}>
                      {p.views > 0 ? fmtIQD(p.views) : '—'}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'ڤیو' : 'Views'}</Text>
                  </View>
                </View>
              </PremiumCard>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={statusPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusPickerOpen(false)}
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setStatusPickerOpen(false)} />
          <View style={[styles.modalCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[{ fontSize: 15.5, fontWeight: '900', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'هەڵبژاردنی دۆخ' : 'Select Status'}
              </Text>
              <TouchableOpacity onPress={() => setStatusPickerOpen(false)}>
                <Ionicons name="close" size={22} color={colors.black} />
              </TouchableOpacity>
            </View>
            {(['all', 'published', 'scheduled', 'draft'] as const).map((st) => {
              const active = statusFilter === st;
              const dotColor = st === 'all' ? colors.primary : STATUS_COLORS[st];
              return (
                <TouchableOpacity
                  key={st}
                  onPress={() => {
                    setStatusFilter(st);
                    setStatusPickerOpen(false);
                  }}
                  style={[
                    styles.statusOptionRow,
                    {
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      backgroundColor: active ? `${dotColor}18` : isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: active ? dotColor : isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dotColor }} />
                    <Text style={[{ fontSize: 14, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {st === 'all' ? (isKu ? 'هەموو دۆخەکان' : 'All Statuses') : statusLabel(st)}
                    </Text>
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={20} color={dotColor} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 10 },
  topFilterRow: { gap: 10, alignItems: 'center' },
  searchIconBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  statusSelectBtn: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1.2, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'space-between' },
  searchBox: { height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, fontSize: 14 },
  platformIconsRow: { gap: 8, alignItems: 'center' },
  platformSquareBtn: { flex: 1, height: 46, borderRadius: 14, borderWidth: 1.3, alignItems: 'center', justifyContent: 'center' },
  pageChipsRow: { gap: 8, paddingVertical: 2 },
  pageChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: 'center', gap: 6 },
  chipAvatar: { width: 18, height: 18, borderRadius: 9 },
  summaryCard: { padding: 12 },
  summaryStrip: { justifyContent: 'space-between', alignItems: 'center' },
  emptyCard: { padding: 34, alignItems: 'center', justifyContent: 'center' },
  createBtn: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  itemCard: { padding: 14 },
  itemTop: { justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  postPageAvatar: { width: 24, height: 24, borderRadius: 12 },
  platformBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  postThumb: { width: '100%', height: 180, borderRadius: 12, marginTop: 10 },
  metricsStrip: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, justifyContent: 'space-between' },
  metricCell: { flex: 1, alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  modalCard: { width: '100%', maxWidth: 440, borderRadius: 22, borderWidth: 1, padding: 18, gap: 10 },
  modalHeader: { justifyContent: 'space-between', alignItems: 'center' },
  statusOptionRow: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'space-between' },
});
