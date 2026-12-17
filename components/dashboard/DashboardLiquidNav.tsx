import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

export function DashboardLiquidNav() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL } = useRTL();
  const { isTablet, isTabletLandscape } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const dashboardLabel = isAr ? 'الرئيسية' : isKu ? 'داشبۆرد' : 'Dashboard';
  const sponsorLabel = isAr ? 'السبونسر والإعلانات' : isKu ? 'سپۆنسەر و ڕیکلام' : 'Sponsor & Ads';

  const bottomOffset = Math.max(insets.bottom, 10) + 8;
  const maxBarWidth = isTabletLandscape ? 460 : isTablet ? 430 : 372;

  const handlePressDashboard = () => {
    try {
      Haptics.selectionAsync().catch(() => {});
    } catch {}
  };

  const handlePressSponsor = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch {}
    router.push('/(app)/sponsor' as never);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.glassShell,
          {
            maxWidth: maxBarWidth,
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.84)' : 'rgba(255, 255, 255, 0.86)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.92)',
            shadowColor: isDark ? '#000000' : '#0F172A',
          },
          Platform.OS === 'web'
            ? ({ backdropFilter: 'blur(24px) saturate(180%)', WebkitBackdropFilter: 'blur(24px) saturate(180%)' } as any)
            : null,
        ]}
      >
        {/* Subtle Apple Liquid Glass top specular sheen */}
        <LinearGradient
          colors={
            isDark
              ? ['rgba(255, 255, 255, 0.12)', 'rgba(255, 255, 255, 0.01)', 'rgba(212, 175, 55, 0.06)']
              : ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.45)', 'rgba(212, 175, 55, 0.08)']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {/* Hairline inner ring */}
        <View
          pointerEvents="none"
          style={[
            styles.innerRing,
            {
              borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)',
            },
          ]}
        />

        <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {/* Button 1: Dashboard (Active Pill) */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handlePressDashboard}
            style={[
              styles.pillBtn,
              styles.activePill,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? 'rgba(212, 175, 55, 0.22)' : 'rgba(212, 175, 55, 0.18)',
                borderColor: isDark ? 'rgba(212, 175, 55, 0.42)' : 'rgba(212, 175, 55, 0.38)',
              },
            ]}
          >
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: colors.primary },
              ]}
            >
              <Ionicons name="grid" size={16} color="#0F172A" />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.pillText,
                { color: isDark ? '#FEF3C7' : '#0F172A' },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {dashboardLabel}
            </Text>
          </TouchableOpacity>

          {/* Button 2: Sponsor & Ads */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePressSponsor}
            style={[
              styles.pillBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.045)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.06)',
              },
            ]}
          >
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: isDark ? 'rgba(212, 175, 55, 0.16)' : 'rgba(212, 175, 55, 0.15)',
                },
              ]}
            >
              <Ionicons name="megaphone" size={16} color={colors.primary} />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.pillText,
                { color: isDark ? '#F1F5F9' : '#1E293B' },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {sponsorLabel}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 40,
  },
  glassShell: {
    width: '100%',
    borderRadius: 999,
    borderWidth: 1.2,
    padding: 6,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 14,
  },
  innerRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 0.75,
  },
  row: {
    alignItems: 'center',
    gap: 6,
  },
  pillBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  activePill: {
    shadowColor: '#D4AF37',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
});
