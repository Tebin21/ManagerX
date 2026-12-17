import React, { useEffect, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useMainNavStore, type MainNavTab } from '@/store/mainNavStore';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

interface DashboardLiquidNavProps {
  activeTab?: MainNavTab;
}

// Tracks the last visually rendered tab across screen transitions so the
// Liquid Glass lens glides smoothly from the previous slot into the new one.
let lastVisualTab: MainNavTab | null = null;

const SPRING_CONFIG = {
  damping: 19,
  stiffness: 210,
  mass: 0.85,
};

export function DashboardLiquidNav({ activeTab }: DashboardLiquidNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL } = useRTL();
  const { isTablet, isTabletLandscape } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const setActiveMainTab = useMainNavStore((s) => s.setActiveMainTab);

  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const currentTab: MainNavTab =
    activeTab ?? (pathname?.includes('/sponsor') ? 'sponsor' : 'dashboard');

  const dashboardLabel = isAr ? 'الرئيسية' : isKu ? 'داشبۆرد' : 'Dashboard';
  const sponsorLabel = isAr ? 'السبونسر والإعلانات' : isKu ? 'سپۆنسەر و ڕیکلام' : 'Sponsor & Ads';

  const bottomOffset = Math.max(insets.bottom, 10) + 6;
  const maxBarWidth = isTabletLandscape ? 430 : isTablet ? 400 : 352;

  const [trackWidth, setTrackWidth] = useState(0);
  const slotWidth = trackWidth > 0 ? trackWidth / 2 : 0;

  const getTargetX = (tab: MainNavTab, width: number) => {
    if (width <= 0) return 0;
    const slot = width / 2;
    if (isRTL) {
      return tab === 'dashboard' ? slot : 0;
    }
    return tab === 'dashboard' ? 0 : slot;
  };

  const translateX = useSharedValue(0);
  const lensScaleX = useSharedValue(1);
  const lensScaleY = useSharedValue(1);

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w <= 0 || Math.abs(w - trackWidth) < 1) return;
    setTrackWidth(w);

    const startTab = lastVisualTab ?? currentTab;
    translateX.value = getTargetX(startTab, w);

    if (lastVisualTab && lastVisualTab !== currentTab) {
      translateX.value = withSpring(getTargetX(currentTab, w), SPRING_CONFIG);
      lensScaleX.value = withSequence(
        withTiming(1.07, { duration: 110 }),
        withSpring(1, SPRING_CONFIG)
      );
      lensScaleY.value = withSequence(
        withTiming(0.95, { duration: 110 }),
        withSpring(1, SPRING_CONFIG)
      );
    }
    lastVisualTab = currentTab;
  };

  useEffect(() => {
    if (trackWidth <= 0) return;
    const target = getTargetX(currentTab, trackWidth);
    if (lastVisualTab !== currentTab) {
      lensScaleX.value = withSequence(
        withTiming(1.07, { duration: 110 }),
        withSpring(1, SPRING_CONFIG)
      );
      lensScaleY.value = withSequence(
        withTiming(0.95, { duration: 110 }),
        withSpring(1, SPRING_CONFIG)
      );
    }
    translateX.value = withSpring(target, SPRING_CONFIG);
    lastVisualTab = currentTab;
  }, [currentTab, isRTL, trackWidth]);

  const lensAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { scaleX: lensScaleX.value },
      { scaleY: lensScaleY.value },
    ],
  }));

  const handleSelectTab = (target: MainNavTab) => {
    if (target === currentTab) {
      try {
        Haptics.selectionAsync().catch(() => {});
      } catch {}
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch {}

    setActiveMainTab(target);

    if (trackWidth > 0) {
      translateX.value = withSpring(getTargetX(target, trackWidth), SPRING_CONFIG);
      lensScaleX.value = withSequence(
        withTiming(1.08, { duration: 110 }),
        withSpring(1, SPRING_CONFIG)
      );
      lensScaleY.value = withSequence(
        withTiming(0.94, { duration: 110 }),
        withSpring(1, SPRING_CONFIG)
      );
    }

    if (target === 'sponsor') {
      router.replace('/(app)/sponsor' as never);
    } else {
      router.replace('/(app)/dashboard' as never);
    }
  };

  const activeColor = isDark ? '#FDE68A' : '#0EA5E9';
  const activeIconColor = isDark ? colors.primary : '#0284C7';
  const inactiveColor = isDark ? 'rgba(226, 232, 240, 0.78)' : 'rgba(30, 41, 59, 0.72)';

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
            backgroundColor: isDark
              ? 'rgba(15, 23, 42, 0.72)'
              : 'rgba(241, 245, 249, 0.78)',
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.22)'
              : 'rgba(255, 255, 255, 0.95)',
            shadowColor: isDark ? '#000000' : '#0F172A',
          },
          Platform.OS === 'web'
            ? ({
                backdropFilter: 'blur(28px) saturate(190%)',
                WebkitBackdropFilter: 'blur(28px) saturate(190%)',
              } as any)
            : null,
        ]}
      >
        {/* Outer Apple Liquid Glass Specular Sheen */}
        <LinearGradient
          colors={
            isDark
              ? [
                  'rgba(255, 255, 255, 0.16)',
                  'rgba(255, 255, 255, 0.03)',
                  'rgba(148, 163, 184, 0.06)',
                ]
              : [
                  'rgba(255, 255, 255, 0.92)',
                  'rgba(255, 255, 255, 0.42)',
                  'rgba(226, 232, 240, 0.55)',
                ]
          }
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {/* Hairline inner glass rim */}
        <View
          pointerEvents="none"
          style={[
            styles.innerRim,
            {
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.10)'
                : 'rgba(15, 23, 42, 0.06)',
            },
          ]}
        />

        {/* Inner Track */}
        <View
          onLayout={handleTrackLayout}
          style={[
            styles.track,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {/* Sliding Dynamic Liquid Glass Lens */}
          {slotWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.slidingLens,
                {
                  width: slotWidth,
                  shadowColor: isDark ? '#000000' : '#0F172A',
                },
                lensAnimatedStyle,
              ]}
            >
              <LinearGradient
                colors={
                  isDark
                    ? [
                        'rgba(255, 255, 255, 0.24)',
                        'rgba(212, 175, 55, 0.14)',
                        'rgba(255, 255, 255, 0.08)',
                      ]
                    : [
                        'rgba(255, 255, 255, 0.98)',
                        'rgba(240, 249, 255, 0.88)',
                        'rgba(224, 242, 254, 0.78)',
                      ]
                }
                start={{ x: 0.15, y: 0 }}
                end={{ x: 0.85, y: 1 }}
                style={[
                  styles.lensFill,
                  {
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.34)'
                      : 'rgba(255, 255, 255, 1)',
                  },
                ]}
              >
                {/* Top-left liquid refraction highlight */}
                <LinearGradient
                  colors={
                    isDark
                      ? ['rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0)']
                      : ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0)']
                  }
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 0.65 }}
                  style={styles.lensTopHighlight}
                />
                {/* Bottom subtle prismatic rim */}
                <View
                  style={[
                    styles.lensBottomRim,
                    {
                      borderColor: isDark
                        ? 'rgba(212, 175, 55, 0.35)'
                        : 'rgba(56, 189, 248, 0.25)',
                    },
                  ]}
                />
              </LinearGradient>
            </Animated.View>
          )}

          {/* Tab 1: Dashboard */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => handleSelectTab('dashboard')}
            style={styles.tabSlot}
          >
            <Ionicons
              name={currentTab === 'dashboard' ? 'grid' : 'grid-outline'}
              size={22}
              color={currentTab === 'dashboard' ? activeIconColor : inactiveColor}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: currentTab === 'dashboard' ? activeColor : inactiveColor,
                  fontWeight: currentTab === 'dashboard' ? '800' : '600',
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {dashboardLabel}
            </Text>
          </TouchableOpacity>

          {/* Tab 2: Sponsor & Ads */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => handleSelectTab('sponsor')}
            style={styles.tabSlot}
          >
            <Ionicons
              name={currentTab === 'sponsor' ? 'rocket' : 'rocket-outline'}
              size={22}
              color={currentTab === 'sponsor' ? activeIconColor : inactiveColor}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: currentTab === 'sponsor' ? activeColor : inactiveColor,
                  fontWeight: currentTab === 'sponsor' ? '800' : '600',
                },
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
    left: 18,
    right: 18,
    alignItems: 'center',
    zIndex: 40,
  },
  glassShell: {
    width: '100%',
    borderRadius: 999,
    borderWidth: 1.3,
    padding: 5,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 16,
  },
  innerRim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 1,
    margin: 1,
  },
  track: {
    position: 'relative',
    alignItems: 'center',
    height: 58,
  },
  slidingLens: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    padding: 1,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  lensFill: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1.4,
    overflow: 'hidden',
  },
  lensTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    height: '52%',
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
  },
  lensBottomRim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderBottomWidth: 1.2,
    borderLeftWidth: 0.5,
    borderRightWidth: 0.5,
    borderTopWidth: 0,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 8,
    zIndex: 2,
  },
  tabLabel: {
    fontSize: 11.5,
    textAlign: 'center',
  },
});
