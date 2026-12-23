import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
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
import { useSponsorStore } from '@/store/sponsorStore';
import type { SponsorCampaign, SponsorCampaignStatus, SponsorPlatform } from '@/lib/sponsor/types';
import { MODAL_SUPPORTED_ORIENTATIONS } from '@/constants/theme';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

const STATUS_COLORS: Record<SponsorCampaignStatus, string> = {
  pending: '#F59E0B',
  active: '#10B981',
  completed: '#3B82F6',
  rejected: '#EF4444',
};

const PLATFORM_COLORS: Record<SponsorPlatform, string> = {
  tiktok: '#EC4899',
  instagram: '#E1306C',
  facebook_instagram: '#8B5CF6',
  facebook: '#1877F2',
  youtube: '#EF4444',
};

const PLATFORM_LABEL = (pf: SponsorPlatform) =>
  pf === 'facebook_instagram' ? 'FB & IG' : pf.toUpperCase();

export default function SponsorHistoryScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const { campaigns } = useSponsorStore();
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | SponsorCampaignStatus>('all');
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<'all' | SponsorPlatform>('all');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const selectedCampaign = useMemo(
    () => (selectedCampaignId ? campaigns.find((c) => c.id === selectedCampaignId) || null : null),
    [campaigns, selectedCampaignId],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (platformFilter !== 'all' && c.platform !== platformFilter) return false;
      if (q) {
        const hay = `${c.postUrl} ${c.platform} ${c.notes || ''} ${c.targetCities.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, search, statusFilter, platformFilter]);

  const statusLabel = (st: SponsorCampaignStatus) => {
    if (st === 'pending') return isAr ? 'قيد الانتظار' : isKu ? 'چاوەڕوان' : 'Pending';
    if (st === 'active') return isAr ? 'نشط' : isKu ? 'چالاک' : 'Active';
    if (st === 'completed') return isAr ? 'مكتمل' : isKu ? 'تەواوبوو' : 'Completed';
    return isAr ? 'مرفوض' : isKu ? 'ڕەتکراوە' : 'Rejected';
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'سجل الإعلانات' : isKu ? 'مێژووی پۆست و کەمپەینەکان' : 'Sponsored Posts'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        {/* Compact Top Filter Bar: Search Icon + Status Select Dropdown */}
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
                backgroundColor: searchOpen || search.trim() ? colors.primary : (isDark ? '#1E293B' : '#FFFFFF'),
                borderColor: searchOpen || search.trim() ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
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
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setStatusPickerOpen(true);
            }}
            style={[
              styles.statusSelectBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: statusFilter !== 'all' ? STATUS_COLORS[statusFilter] : (isDark ? '#334155' : '#E2E8F0'),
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

        {/* Expandable Search Input */}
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
              placeholder={isKu ? 'گەڕان بەدوای لینک یان شار...' : 'Search link or city...'}
              placeholderTextColor={colors.gray400}
              style={[styles.searchInput, { color: colors.black, textAlign }]}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={colors.gray400} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* 5 Square Platform Icon Buttons */}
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
                    backgroundColor: active ? `${color}1C` : (isDark ? '#1E293B' : '#FFFFFF'),
                    borderColor: active ? color : (isDark ? '#334155' : '#E2E8F0'),
                  },
                ]}
              >
                {pf === 'facebook_instagram' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                    <Ionicons
                      name="logo-facebook"
                      size={16}
                      color={active ? '#1877F2' : (isDark ? '#CBD5E1' : '#334155')}
                    />
                    <Ionicons
                      name="logo-instagram"
                      size={16}
                      color={active ? '#E1306C' : (isDark ? '#CBD5E1' : '#334155')}
                    />
                  </View>
                ) : (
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
                    color={active ? color : (isDark ? '#CBD5E1' : '#334155')}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* List */}
        {filtered.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <Ionicons name="megaphone-outline" size={44} color={colors.gray400} />
            <Text style={[{ fontSize: 14, fontWeight: '700', color: colors.gray500, marginTop: 10 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'هیچ سپۆنسەرێک نەدۆزرایەوە' : 'No campaigns found'}
            </Text>
          </PremiumCard>
        ) : (
          filtered.map((c) => {
            const stColor = STATUS_COLORS[c.status];
            const pfColor = PLATFORM_COLORS[c.platform];
            const spendPct = c.budgetUSD > 0 ? Math.min(100, Math.round((c.metrics.spent / c.budgetUSD) * 100)) : 0;
            return (
              <TouchableOpacity key={c.id} activeOpacity={0.82} onPress={() => setSelectedCampaignId(c.id)}>
                <PremiumCard style={styles.itemCard}>
                  <View style={[styles.itemTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={[styles.platformBadge, { backgroundColor: `${pfColor}18` }]}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: pfColor }}>{PLATFORM_LABEL(c.platform)}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${stColor}18`, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 5 }]}>
                      {c.status === 'active' && (
                        <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#10B981' }} />
                      )}
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: stColor }}>
                        {c.status === 'active' ? `LIVE • ${statusLabel(c.status)}` : statusLabel(c.status)}
                      </Text>
                    </View>
                  </View>

                  <Text numberOfLines={1} style={{ fontSize: 13, color: colors.primary, fontWeight: '600', marginTop: 8 }}>
                    {c.postUrl}
                  </Text>

                  <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.black }}>
                      ${c.metrics.spent.toFixed(2)} / ${c.budgetUSD.toFixed(2)} ({c.durationDays} {isKu ? 'ڕۆژ' : 'd'})
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.gray500 }}>
                      {new Date(c.updatedAt || c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>

                  {/* Live Budget Progress Bar */}
                  {(c.status === 'active' || c.status === 'completed' || c.metrics.spent > 0) && (
                    <View style={{ marginTop: 8, gap: 4 }}>
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: isDark ? '#0F172A' : '#E2E8F0', overflow: 'hidden' }}>
                        <View style={{ width: `${spendPct}%`, height: '100%', backgroundColor: stColor, borderRadius: 3 }} />
                      </View>
                    </View>
                  )}

                  {/* 4 Metrics Strip */}
                  <View style={[styles.metricsStrip, { flexDirection: isRTL ? 'row-reverse' : 'row', borderTopColor: colors.gray200 }]}>
                    <View style={styles.metricCell}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#EC4899' }}>{fmtIQD(c.metrics.views)}</Text>
                      <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'بینەر' : 'Views'}</Text>
                    </View>
                    <View style={styles.metricCell}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#06B6D4' }}>{fmtIQD(c.metrics.reach)}</Text>
                      <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'گەیشتن' : 'Reach'}</Text>
                    </View>
                    <View style={styles.metricCell}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#3B82F6' }}>{fmtIQD(c.metrics.clicks)}</Text>
                      <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'کرتە' : 'Clicks'}</Text>
                    </View>
                    <View style={styles.metricCell}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#10B981' }}>{fmtIQD(c.metrics.messages)}</Text>
                      <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'نامە' : 'Msgs'}</Text>
                    </View>
                  </View>
                </PremiumCard>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Status Select Picker Modal */}
      <Modal
        visible={statusPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusPickerOpen(false)}
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setStatusPickerOpen(false)} />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[{ fontSize: 15.5, fontWeight: '900', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'هەڵبژاردنی دۆخ' : 'Select Status'}
              </Text>
              <TouchableOpacity onPress={() => setStatusPickerOpen(false)}>
                <Ionicons name="close" size={22} color={colors.black} />
              </TouchableOpacity>
            </View>
            {(['all', 'pending', 'active', 'completed', 'rejected'] as const).map((st) => {
              const active = statusFilter === st;
              const dotColor = st === 'all' ? colors.primary : STATUS_COLORS[st];
              return (
                <TouchableOpacity
                  key={st}
                  activeOpacity={0.82}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setStatusFilter(st);
                    setStatusPickerOpen(false);
                  }}
                  style={[
                    styles.statusOptionRow,
                    {
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      backgroundColor: active ? `${dotColor}18` : (isDark ? '#1E293B' : '#F8FAFC'),
                      borderColor: active ? dotColor : (isDark ? '#334155' : '#E2E8F0'),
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

      {/* Campaign Detail Modal (Live Real-Time Updates) */}
      <Modal
        visible={!!selectedCampaign}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedCampaignId(null)}
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setSelectedCampaignId(null)} />
          {selectedCampaign && (
            <View style={[styles.modalCard, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
              <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                  {selectedCampaign.status === 'active' && (
                    <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: '#10B981' }} />
                  )}
                  <Text style={[{ fontSize: 16, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {PLATFORM_LABEL(selectedCampaign.platform)} • {statusLabel(selectedCampaign.status)}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedCampaignId(null)}>
                  <Ionicons name="close" size={22} color={colors.black} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => Linking.openURL(selectedCampaign.postUrl).catch(() => {})}
                style={[styles.linkBox, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' }]}
              >
                <Text style={{ fontSize: 12.5, color: colors.primary, fontWeight: '700' }}>{selectedCampaign.postUrl}</Text>
              </TouchableOpacity>

              {/* Live Metrics Grid inside Modal */}
              <View style={[styles.metricsStrip, { flexDirection: isRTL ? 'row-reverse' : 'row', borderTopColor: colors.gray200, borderBottomWidth: 1, borderBottomColor: colors.gray200, paddingBottom: 10, marginTop: 4 }]}>
                <View style={styles.metricCell}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#EC4899' }}>{fmtIQD(selectedCampaign.metrics.views)}</Text>
                  <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'بینەر' : 'Views'}</Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#06B6D4' }}>{fmtIQD(selectedCampaign.metrics.reach)}</Text>
                  <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'گەیشتن' : 'Reach'}</Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#3B82F6' }}>{fmtIQD(selectedCampaign.metrics.clicks)}</Text>
                  <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'کرتە' : 'Clicks'}</Text>
                </View>
                <View style={styles.metricCell}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#10B981' }}>{fmtIQD(selectedCampaign.metrics.messages)}</Text>
                  <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{isKu ? 'نامە' : 'Msgs'}</Text>
                </View>
              </View>

              <View style={[styles.detailRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={{ color: colors.gray500 }}>{isKu ? 'بودجە + کۆمیشن' : 'Budget + Fee'}</Text>
                <Text style={{ color: colors.black, fontWeight: '800' }}>
                  ${selectedCampaign.budgetUSD.toFixed(2)} + ${selectedCampaign.feeUSD.toFixed(2)} = ${selectedCampaign.totalUSD.toFixed(2)}
                </Text>
              </View>
              <View style={[styles.detailRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={{ color: colors.gray500 }}>{isKu ? 'پارەی سەرفکراو' : 'Amount Spent'}</Text>
                <Text style={{ color: '#10B981', fontWeight: '800' }}>${selectedCampaign.metrics.spent.toFixed(2)}</Text>
              </View>
              <View style={[styles.detailRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={{ color: colors.gray500 }}>{isKu ? 'دوایین نوێکردنەوە' : 'Live Synced'}</Text>
                <Text style={{ color: colors.black, fontWeight: '700' }}>
                  {new Date(selectedCampaign.updatedAt || selectedCampaign.createdAt).toLocaleString()}
                </Text>
              </View>
              <View style={[styles.detailRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={{ color: colors.gray500 }}>{isKu ? 'شارەکان' : 'Cities'}</Text>
                <Text style={{ color: colors.black, fontWeight: '700' }}>{selectedCampaign.targetCities.join(', ')}</Text>
              </View>
              {selectedCampaign.adminNote ? (
                <View style={[styles.noteBox, { backgroundColor: isDark ? '#1E293B' : '#FFFBEB' }]}>
                  <Text style={{ fontSize: 12.5, color: colors.black }}>{selectedCampaign.adminNote}</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 10 },
  topFilterRow: {
    gap: 10,
    alignItems: 'center',
  },
  searchIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusSelectBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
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
  statusOptionRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchBox: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 14 },
  pillsRow: { gap: 8, paddingVertical: 2 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  emptyCard: { padding: 36, alignItems: 'center', justifyContent: 'center' },
  itemCard: { padding: 14 },
  itemTop: { justifyContent: 'space-between', alignItems: 'center' },
  platformBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  metaRow: { justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  metricsStrip: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    justifyContent: 'space-between',
  },
  metricCell: { flex: 1, alignItems: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  modalHeader: { justifyContent: 'space-between', alignItems: 'center' },
  linkBox: { padding: 12, borderRadius: 12 },
  detailRow: { justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  noteBox: { padding: 12, borderRadius: 12, marginTop: 4 },
});
