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
  useWindowDimensions,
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
  mediaType?: 'image' | 'video' | 'text';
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
  const { width: windowWidth } = useWindowDimensions();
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
  const [selectedPost, setSelectedPost] = useState<CombinedPostItem | null>(null);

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
    if (platformFilter === 'all' || platformFilter === 'instagram') {
      for (const pg of activeIgPages) {
        map.set(`ig_${pg.id}`, {
          id: pg.id,
          label: pg.igAccount?.username ? `@${pg.igAccount.username}` : pg.name,
          platform: 'instagram',
          avatar: pg.igAccount?.profilePictureUrl || pg.pictureUrl,
        });
      }
    }
    if (platformFilter === 'all' || platformFilter === 'facebook') {
      for (const pg of activeFbPages) {
        map.set(`fb_${pg.id}`, {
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
      mediaType: lp.mediaType,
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
      mediaType: p.mediaType,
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
      if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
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

  // Responsive 3-column Instagram-style grid calculation
  const gridCols = isTablet ? 4 : 3;
  const gridGap = 6;
  const containerW = isTablet ? Math.min(windowWidth - 32, 680) : windowWidth - 32;
  const tileWidth = Math.floor((containerW - gridGap * (gridCols - 1)) / gridCols);
  const tileHeight = Math.round(tileWidth * 1.15);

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

        {/* 4 Platform Icons Only (TikTok, Instagram, Facebook, YouTube) */}
        <View style={[styles.platformIconsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {(['tiktok', 'instagram', 'facebook', 'youtube'] as const).map((pf) => {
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
                <Ionicons
                  name={
                    pf === 'tiktok'
                      ? 'logo-tiktok'
                      : pf === 'instagram'
                        ? 'logo-instagram'
                        : pf === 'facebook'
                          ? 'logo-facebook'
                          : 'logo-youtube'
                  }
                  size={21}
                  color={active ? color : isDark ? '#CBD5E1' : '#334155'}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Active Pages Filter Bar — Anchored on the RIGHT in RTL! */}
        {activePageChips.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.pageChipsRow,
              {
                flexGrow: 1,
                flexDirection: isRTL ? 'row-reverse' : 'row',
                justifyContent: 'flex-start',
              },
            ]}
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
                  {chip.avatar ? <Image source={{ uri: chip.avatar }} style={styles.chipAvatar} /> : null}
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
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#3B82F6' }}>
                  {summary.views > 0 ? summary.views.toLocaleString('en-US') : '—'}
                </Text>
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
          /* Instagram-style 3-Column Post Grid (Tap tile to view caption & details!) */
          <View
            style={[
              styles.igGrid,
              {
                gap: gridGap,
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            {filtered.map((p) => (
              <TouchableOpacity
                key={p.id}
                activeOpacity={0.86}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedPost(p);
                }}
                style={[
                  styles.gridTile,
                  {
                    width: tileWidth,
                    height: tileHeight,
                    backgroundColor: isDark ? '#1E293B' : '#E2E8F0',
                    borderColor: isDark ? '#334155' : '#CBD5E1',
                  },
                ]}
              >
                {p.mediaUrl ? (
                  <Image source={{ uri: p.mediaUrl }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                ) : (
                  <View style={styles.textTilePlaceholder}>
                    <Ionicons name="document-text-outline" size={24} color={colors.primary} />
                    <Text numberOfLines={2} style={{ fontSize: 10, color: colors.gray500, textAlign: 'center', marginTop: 4 }}>
                      {p.caption}
                    </Text>
                  </View>
                )}

                {/* Top-right Video/Page indicator */}
                <View style={[styles.tileTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  {p.pageAvatar ? <Image source={{ uri: p.pageAvatar }} style={styles.tileMiniAvatar} /> : <View />}
                  {p.mediaType === 'video' ? (
                    <View style={styles.videoBadge}>
                      <Ionicons name="play" size={11} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>

                {/* Bottom Overlay with Likes, Comments, Views */}
                <View style={styles.tileOverlay}>
                  <View style={styles.tileStatRow}>
                    <Ionicons name="heart" size={10} color="#FB7185" />
                    <Text style={styles.tileStatText}>{fmtIQD(p.likes)}</Text>
                    <Ionicons name="chatbubble" size={10} color="#34D399" style={{ marginLeft: 4 }} />
                    <Text style={styles.tileStatText}>{fmtIQD(p.comments)}</Text>
                    {p.views > 0 && (
                      <>
                        <Ionicons name="eye" size={10} color="#60A5FA" style={{ marginLeft: 4 }} />
                        <Text style={styles.tileStatText}>{fmtIQD(p.views)}</Text>
                      </>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Post Detail Modal (shows Caption + Metrics + Open Link on Tap!) */}
      <Modal
        visible={Boolean(selectedPost)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedPost(null)}
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setSelectedPost(null)} />
          {selectedPost && (
            <View style={[styles.postModalCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
              <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  {selectedPost.pageAvatar ? (
                    <Image source={{ uri: selectedPost.pageAvatar }} style={styles.postPageAvatar} />
                  ) : null}
                  <Text style={[{ fontSize: 14, fontWeight: '800', color: colors.black }]} numberOfLines={1}>
                    {selectedPost.pageName || selectedPost.platform.toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedPost(null)}>
                  <Ionicons name="close" size={22} color={colors.black} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                {selectedPost.mediaUrl ? (
                  <Image source={{ uri: selectedPost.mediaUrl }} style={styles.modalPostImage} resizeMode="cover" />
                ) : null}

                <View style={[styles.modalMetricsRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#E1306C' }}>{fmtIQD(selectedPost.likes)}</Text>
                    <Text style={{ fontSize: 11, color: colors.gray500 }}>{isKu ? 'لایک' : 'Likes'}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#10B981' }}>{fmtIQD(selectedPost.comments)}</Text>
                    <Text style={{ fontSize: 11, color: colors.gray500 }}>{isKu ? 'کۆمێنت' : 'Comments'}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#3B82F6' }}>
                      {selectedPost.views > 0 ? fmtIQD(selectedPost.views) : '—'}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.gray500 }}>{isKu ? 'ڤیو' : 'Views'}</Text>
                  </View>
                </View>

                <Text style={[{ fontSize: 13.5, color: colors.black, lineHeight: 21, textAlign, marginTop: 10 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {selectedPost.caption || (isKu ? 'پۆست بەبێ کاپشن' : 'No caption')}
                </Text>
              </ScrollView>

              <View style={[styles.modalActionsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {selectedPost.permalink ? (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(selectedPost.permalink!).catch(() => {})}
                    style={[styles.modalActionBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="open-outline" size={16} color="#0F172A" />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                      {isKu ? 'کردنەوەی پۆست' : 'Open Post'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {selectedPost.source === 'local' ? (
                  <TouchableOpacity
                    onPress={() => {
                      deletePost(selectedPost.id);
                      setSelectedPost(null);
                    }}
                    style={[styles.modalActionBtn, { backgroundColor: '#EF444420' }]}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#EF4444' }}>
                      {isKu ? 'سڕینەوە' : 'Delete'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Status Picker Modal */}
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
  igGrid: { flexWrap: 'wrap' },
  gridTile: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', justifyContent: 'space-between' },
  textTilePlaceholder: { flex: 1, padding: 8, alignItems: 'center', justifyContent: 'center' },
  tileTopRow: { padding: 5, justifyContent: 'space-between', alignItems: 'center' },
  tileMiniAvatar: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: '#FFFFFF' },
  videoBadge: { backgroundColor: 'rgba(0,0,0,0.6)', width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tileOverlay: { backgroundColor: 'rgba(15, 23, 42, 0.72)', paddingHorizontal: 6, paddingVertical: 4 },
  tileStatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  tileStatText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  postPageAvatar: { width: 26, height: 26, borderRadius: 13 },
  metricCell: { flex: 1, alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  modalCard: { width: '100%', maxWidth: 440, borderRadius: 22, borderWidth: 1, padding: 18, gap: 10 },
  postModalCard: { width: '100%', maxWidth: 460, borderRadius: 22, borderWidth: 1, padding: 16, gap: 12 },
  modalHeader: { justifyContent: 'space-between', alignItems: 'center' },
  modalPostImage: { width: '100%', height: 240, borderRadius: 14 },
  modalMetricsRow: { marginTop: 10, paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1 },
  modalActionsRow: { gap: 10, marginTop: 4 },
  modalActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 12 },
  statusOptionRow: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'space-between' },
});
