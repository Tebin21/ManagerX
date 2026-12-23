import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  LayoutChangeEvent,
  PanResponder,
  useWindowDimensions,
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
// Liquid Glass lens glides smoothly without jumping on mount.
let lastVisualTab: MainNavTab | null = null;

const SPRING_CONFIG = {
  damping: 20,
  stiffness: 230,
  mass: 0.8,
};

const TAB_ORDER_LTR: MainNavTab[] = ['dashboard', 'sponsor', 'bot'];
const TAB_ORDER_RTL: MainNavTab[] = ['bot', 'sponsor', 'dashboard'];

export function DashboardLiquidNav({ activeTab }: DashboardLiquidNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL } = useRTL();
  const { isTablet, isTabletLandscape } = useResponsive();
  const { width: windowWidth } = useWindowDimensions();
  const lang = useLanguageStore((s) => s.language);
  const setActiveMainTab = useMainNavStore((s) => s.setActiveMainTab);
  const visibleHubTabs = useMainNavStore((s) => s.visibleHubTabs);

  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const currentTab: MainNavTab =
    activeTab ??
    (pathname?.includes('/bot')
      ? 'bot'
      : pathname?.includes('/sponsor')
      ? 'sponsor'
      : 'dashboard');

  const orderedTabs = useMemo(() => {
    const base = isRTL ? TAB_ORDER_RTL : TAB_ORDER_LTR;
    const filtered = base.filter((t) => visibleHubTabs?.[t] !== false);
    return filtered.length > 0 ? filtered : (['dashboard'] as MainNavTab[]);
  }, [isRTL, visibleHubTabs]);

  // If the user disabled the current hub tab from Settings, redirect to first enabled tab
  useEffect(() => {
    if (visibleHubTabs && visibleHubTabs[currentTab] === false && orderedTabs.length > 0) {
      const fallback = orderedTabs[0];
      setActiveMainTab(fallback);
      if (fallback === 'sponsor') {
        router.replace('/(app)/sponsor' as never);
      } else if (fallback === 'bot') {
        router.replace('/(app)/bot' as never);
      } else {
        router.replace('/(app)/dashboard' as never);
      }
    }
  }, [visibleHubTabs, currentTab, orderedTabs, setActiveMainTab, router]);

  const dashboardLabel = isAr ? 'الرئيسية' : isKu ? 'داشبۆرد' : 'Dashboard';
  const sponsorLabel = isAr ? 'السبونسر' : isKu ? 'سپۆنسەر' : 'Sponsor';
  const botLabel = isAr ? 'بوتي' : isKu ? 'بۆتەکەم' : 'My Bot';

  const bottomOffset = Math.max(insets.bottom, 10) + 6;
  const baseBarWidth = isTabletLandscape
    ? 390
    : isTablet
      ? 360
      : Math.max(268, Math.min(344, Math.round(windowWidth - 36)));
  const barWidth = orderedTabs.length === 2 ? Math.round(baseBarWidth * 0.72) : baseBarWidth;

  const [trackWidth, setTrackWidth] = useState(0);
  const [dragHoverTab, setDragHoverTab] = useState<MainNavTab | null>(null);
  const tabCount = Math.max(1, orderedTabs.length);
  const slotWidth = trackWidth > 0 ? trackWidth / tabCount : 0;

  const getTargetX = (tab: MainNavTab, width: number, tabs: MainNavTab[] = orderedTabs) => {
    if (width <= 0 || tabs.length === 0) return 0;
    const slot = width / tabs.length;
    const idx = tabs.indexOf(tab);
    return Math.max(0, idx) * slot;
  };

  const getTabFromCenterX = (centerX: number, width: number, tabs: MainNavTab[]): MainNavTab => {
    if (tabs.length === 0) return 'dashboard';
    const slot = width / tabs.length;
    const idx = Math.max(0, Math.min(tabs.length - 1, Math.floor(centerX / slot)));
    return tabs[idx];
  };

  const translateX = useSharedValue(0);
  const lensScaleX = useSharedValue(1);
  const lensScaleY = useSharedValue(1);

  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartLensXRef = useRef(0);
  const lastDragTabRef = useRef<MainNavTab>(currentTab);
  const trackWidthRef = useRef(0);
  const currentTabRef = useRef<MainNavTab>(currentTab);
  const orderedTabsRef = useRef<MainNavTab[]>(orderedTabs);

  trackWidthRef.current = trackWidth;
  currentTabRef.current = currentTab;
  orderedTabsRef.current = orderedTabs;

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w <= 0 || Math.abs(w - trackWidth) < 1) return;
    setTrackWidth(w);
    trackWidthRef.current = w;

    const startTab = lastVisualTab ?? currentTab;
    translateX.value = getTargetX(startTab, w, orderedTabsRef.current);
    lastVisualTab = currentTab;
  };

  useEffect(() => {
    if (trackWidth <= 0) return;
    translateX.value = withSpring(getTargetX(currentTab, trackWidth, orderedTabs), SPRING_CONFIG);
    lastVisualTab = currentTab;
    setDragHoverTab(null);
  }, [currentTab, isRTL, trackWidth, orderedTabs]);

  const commitTab = (target: MainNavTab) => {
    const w = trackWidthRef.current;
    const cur = currentTabRef.current;

    if (w > 0) {
      const targetX = getTargetX(target, w, orderedTabsRef.current);
      translateX.value = withSpring(targetX, SPRING_CONFIG);
      lensScaleX.value = withSequence(
        withTiming(1.08, { duration: 95 }),
        withSpring(1, SPRING_CONFIG)
      );
      lensScaleY.value = withSequence(
        withTiming(0.94, { duration: 95 }),
        withSpring(1, SPRING_CONFIG)
      );
    }

    if (target === cur) {
      try {
        Haptics.selectionAsync().catch(() => {});
      } catch {}
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch {}

    lastVisualTab = target;
    setActiveMainTab(target);

    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    // Let the Liquid Glass lens visibly glide across before switching screen
    navTimerRef.current = setTimeout(() => {
      if (target === 'sponsor') {
        router.replace('/(app)/sponsor' as never);
      } else if (target === 'bot') {
        router.replace('/(app)/bot' as never);
      } else {
        router.replace('/(app)/dashboard' as never);
      }
    }, 165);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          dragStartLensXRef.current = translateX.value;
          lastDragTabRef.current = currentTabRef.current;
          lensScaleX.value = withSpring(1.05, { damping: 18, stiffness: 260 });
          lensScaleY.value = withSpring(1.05, { damping: 18, stiffness: 260 });
          try {
            Haptics.selectionAsync().catch(() => {});
          } catch {}
        },
        onPanResponderMove: (_evt, gestureState) => {
          const w = trackWidthRef.current;
          const tabs = orderedTabsRef.current;
          if (w <= 0 || tabs.length === 0) return;
          const slot = w / tabs.length;
          const maxLeft = slot * (tabs.length - 1);
          const clampedX = Math.max(0, Math.min(maxLeft, dragStartLensXRef.current + gestureState.dx));
          translateX.value = clampedX;

          const hovered = getTabFromCenterX(clampedX + slot / 2, w, tabs);
          if (hovered !== lastDragTabRef.current) {
            lastDragTabRef.current = hovered;
            setDragHoverTab(hovered);
            try {
              Haptics.selectionAsync().catch(() => {});
            } catch {}
          }
        },
        onPanResponderRelease: (evt, gestureState) => {
          const w = trackWidthRef.current;
          const tabs = orderedTabsRef.current;
          setDragHoverTab(null);

          if (w <= 0 || tabs.length === 0) return;
          const slot = w / tabs.length;

          // Tap (minimal finger movement)
          if (Math.abs(gestureState.dx) < 8 && Math.abs(gestureState.dy) < 8) {
            const touchX = evt.nativeEvent.locationX;
            const tappedTab = getTabFromCenterX(touchX, w, tabs);
            commitTab(tappedTab);
            return;
          }

          // Drag / Flick release
          const maxLeft = slot * (tabs.length - 1);
          const projectedX = Math.max(
            0,
            Math.min(maxLeft, translateX.value + gestureState.vx * 65)
          );
          const targetTab = getTabFromCenterX(projectedX + slot / 2, w, tabs);
          commitTab(targetTab);
        },
        onPanResponderTerminate: () => {
          setDragHoverTab(null);
          const w = trackWidthRef.current;
          if (w > 0) {
            translateX.value = withSpring(
              getTargetX(currentTabRef.current, w, orderedTabsRef.current),
              SPRING_CONFIG
            );
          }
          lensScaleX.value = withSpring(1, SPRING_CONFIG);
          lensScaleY.value = withSpring(1, SPRING_CONFIG);
        },
      }),
    []
  );

  const lensAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { scaleX: lensScaleX.value },
      { scaleY: lensScaleY.value },
    ],
  }));

  const visualActiveTab = dragHoverTab ?? currentTab;
  const activeColor = isDark ? '#FDE68A' : '#0284C7';
  const activeIconColor = isDark ? colors.primary : '#0284C7';
  const inactiveColor = isDark ? 'rgba(226, 232, 240, 0.78)' : 'rgba(30, 41, 59, 0.72)';

  if (orderedTabs.length <= 1) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.glassShell,
          {
            width: barWidth,
            backgroundColor: isDark
              ? 'rgba(15, 23, 42, 0.72)'
              : 'rgba(241, 245, 249, 0.78)',
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.24)'
              : 'rgba(255, 255, 255, 0.96)',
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

        {/* Interactive Track (supports both tap and press-and-drag scrubbing) */}
        <View
          onLayout={handleTrackLayout}
          {...panResponder.panHandlers}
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
                        'rgba(255, 255, 255, 0.25)',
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
                      ? 'rgba(255, 255, 255, 0.36)'
                      : 'rgba(255, 255, 255, 1)',
                  },
                ]}
              >
                <LinearGradient
                  colors={
                    isDark
                      ? ['rgba(255, 255, 255, 0.30)', 'rgba(255, 255, 255, 0)']
                      : ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0)']
                  }
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 0.65 }}
                  style={styles.lensTopHighlight}
                />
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
          {visibleHubTabs?.dashboard !== false && (
          <View pointerEvents="none" style={styles.tabSlot}>
            <Ionicons
              name={visualActiveTab === 'dashboard' ? 'grid' : 'grid-outline'}
              size={18}
              color={visualActiveTab === 'dashboard' ? activeIconColor : inactiveColor}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: visualActiveTab === 'dashboard' ? activeColor : inactiveColor,
                  fontWeight: visualActiveTab === 'dashboard' ? '800' : '600',
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {dashboardLabel}
            </Text>
          </View>
          )}

          {/* Tab 2: Sponsor */}
          {visibleHubTabs?.sponsor !== false && (
          <View pointerEvents="none" style={styles.tabSlot}>
            <Ionicons
              name={visualActiveTab === 'sponsor' ? 'rocket' : 'rocket-outline'}
              size={18}
              color={visualActiveTab === 'sponsor' ? activeIconColor : inactiveColor}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: visualActiveTab === 'sponsor' ? activeColor : inactiveColor,
                  fontWeight: visualActiveTab === 'sponsor' ? '800' : '600',
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {sponsorLabel}
            </Text>
          </View>
          )}

          {/* Tab 3: My Bot */}
          {visibleHubTabs?.bot !== false && (
          <View pointerEvents="none" style={styles.tabSlot}>
            <Ionicons
              name={visualActiveTab === 'bot' ? 'hardware-chip' : 'hardware-chip-outline'}
              size={18}
              color={visualActiveTab === 'bot' ? activeIconColor : inactiveColor}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: visualActiveTab === 'bot' ? activeColor : inactiveColor,
                  fontWeight: visualActiveTab === 'bot' ? '800' : '600',
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {botLabel}
            </Text>
          </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 40,
  },
  glassShell: {
    borderRadius: 999,
    borderWidth: 1.2,
    padding: 4,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 14,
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
    height: 46,
  },
  slidingLens: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    padding: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 5,
  },
  lensFill: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1.3,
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
    borderBottomWidth: 1.1,
    borderLeftWidth: 0.5,
    borderRightWidth: 0.5,
    borderTopWidth: 0,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
    zIndex: 2,
  },
  tabLabel: {
    fontSize: 10.5,
    textAlign: 'center',
  },
});
