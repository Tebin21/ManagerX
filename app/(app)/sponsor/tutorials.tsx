import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

export default function SponsorTutorialsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const tutorials = useSponsorStore((s) => s.settings.tutorials);
  const [filter, setFilter] = useState<'all' | 'general' | 'tiktok' | 'instagram' | 'facebook' | 'youtube'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return tutorials;
    return tutorials.filter((t) => t.platform === filter);
  }, [tutorials, filter]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'الشروحات' : isKu ? 'فێرکارییەکانی سپۆنسەر' : 'Sponsor Tutorials'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.pillsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {(['all', 'general', 'tiktok', 'instagram', 'facebook', 'youtube'] as const).map((f) => {
            const active = filter === f;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setFilter(f)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? colors.primary : (isDark ? '#1E293B' : '#FFFFFF'),
                    borderColor: active ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                  },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#0F172A' : colors.black }}>
                  {f === 'all' ? (isKu ? 'هەمووی' : 'All') : f === 'general' ? (isKu ? 'گشتی' : 'General') : f.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <View style={[styles.emptyIcon, { backgroundColor: 'rgba(212, 175, 55, 0.14)' }]}>
              <Ionicons name="play-circle-outline" size={40} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'فێرکارییەکان بەم زووانە دادەنرێن' : 'Tutorials Coming Soon'}
            </Text>
            <Text style={[styles.emptySub, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu
                ? 'هەر کاتێک ڤیدیۆ و فێرکاری نوێ لە ئەدمین پانێڵەوە زیادکران، ڕاستەوخۆ لێرە دەردەکەون.'
                : 'New video tutorials added from the Admin Panel will appear here automatically.'}
            </Text>
          </PremiumCard>
        ) : (
          filtered.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.84}
              onPress={() => {
                if (item.videoUrl) Linking.openURL(item.videoUrl).catch(() => {});
              }}
            >
              <PremiumCard style={styles.tutCard}>
                <View style={[styles.tutRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.playBox, { backgroundColor: 'rgba(212, 175, 55, 0.16)' }]}>
                    <Ionicons name="play" size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text style={[{ fontSize: 14.5, fontWeight: '800', color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? item.titleAr || item.titleKu : isKu ? item.titleKu : item.titleEn || item.titleKu}
                    </Text>
                    <Text style={[{ fontSize: 12.5, color: colors.gray500, marginTop: 3, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                      {isAr ? item.descAr || item.descKu : isKu ? item.descKu : item.descEn || item.descKu}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700', marginTop: 6 }}>
                      {item.platform.toUpperCase()}{item.duration ? ` • ${item.duration}` : ''}
                    </Text>
                  </View>
                </View>
              </PremiumCard>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  pillsRow: { gap: 8 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  emptyCard: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  tutCard: { padding: 14 },
  tutRow: { alignItems: 'center', gap: 12 },
  playBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
