import React, { useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  Image,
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

export default function BotPostsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';

  const { posts, deletePost } = useBotStore();
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | BotPostStatus>('all');
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<'all' | BotPlatform>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
      if (q && !`${p.caption} ${p.platform}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [posts, search, statusFilter, platformFilter]);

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
            <Ionicons name="search" size={18} color={colors.gray400} />
            <TextInput
              autoFocus
              value={search}
              onChangeText={setSearch}
              placeholder={isKu ? 'گەڕان لە پۆستەکان...' : 'Search posts...'}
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

        {filtered.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <Ionicons name="albums-outline" size={38} color={colors.gray400} />
            <Text style={[{ fontSize: 14.5, fontWeight: '700', color: colors.gray500, marginTop: 10 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'هێشتا هیچ پۆستێکی بۆت نییە' : 'No bot posts yet'}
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
                  <View style={[styles.platformBadge, { backgroundColor: `${PLATFORM_COLORS[p.platform]}20` }]}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: PLATFORM_COLORS[p.platform] }}>
                      {p.platform === 'facebook_instagram' ? 'FB & IG' : p.platform.toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.statusBadge, { backgroundColor: `${stColor}20` }]}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: stColor }}>{statusLabel(p.status)}</Text>
                    </View>
                    <TouchableOpacity onPress={() => deletePost(p.id)}>
                      <Ionicons name="trash-outline" size={17} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>

                {p.mediaUri ? (
                  <Image source={{ uri: p.mediaUri }} style={styles.postThumb} resizeMode="cover" />
                ) : null}

                <Text style={[{ fontSize: 13, color: colors.black, marginTop: 8, textAlign, lineHeight: 19 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {p.caption}
                </Text>

                <View style={[styles.metricsStrip, { flexDirection: isRTL ? 'row-reverse' : 'row', borderTopColor: isDark ? '#334155' : '#E2E8F0' }]}>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black }}>{fmtIQD(p.commentsReplied)}</Text>
                    <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'کۆمێنت' : 'Comments'}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black }}>{fmtIQD(p.messagesReplied)}</Text>
                    <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'نامە' : 'DMs'}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black }}>{fmtIQD(p.likes)}</Text>
                    <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'لایک' : 'Likes'}</Text>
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
  emptyCard: { padding: 34, alignItems: 'center', justifyContent: 'center' },
  createBtn: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  itemCard: { padding: 14 },
  itemTop: { justifyContent: 'space-between', alignItems: 'center' },
  platformBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  postThumb: { width: '100%', height: 150, borderRadius: 12, marginTop: 10 },
  metricsStrip: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, justifyContent: 'space-between' },
  metricCell: { flex: 1, alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  modalCard: { width: '100%', maxWidth: 440, borderRadius: 22, borderWidth: 1, padding: 18, gap: 10 },
  modalHeader: { justifyContent: 'space-between', alignItems: 'center' },
  statusOptionRow: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'space-between' },
});
