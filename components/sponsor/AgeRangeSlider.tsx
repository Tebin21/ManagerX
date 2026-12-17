import React, { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';

interface Props {
  min?: number;
  max?: number;
  low: number;
  high: number;
  onChange: (low: number, high: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

const THUMB_SIZE = 26;

export function AgeRangeSlider({
  min = 18,
  max = 70,
  low,
  high,
  onChange,
  onDragStateChange,
}: Props) {
  const { colors, isDark } = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(280);

  const trackWidthRef = useRef(trackWidth);
  trackWidthRef.current = trackWidth;
  const lowRef = useRef(low);
  lowRef.current = low;
  const highRef = useRef(high);
  highRef.current = high;
  const startLowRef = useRef(low);
  const startHighRef = useRef(high);

  const span = Math.max(1, max - min);

  const valToPx = (val: number) => {
    const usable = Math.max(1, trackWidth - THUMB_SIZE);
    return ((val - min) / span) * usable;
  };

  const lowPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startLowRef.current = lowRef.current;
          onDragStateChange?.(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_evt, gesture) => {
          const usable = Math.max(1, trackWidthRef.current - THUMB_SIZE);
          const deltaVal = Math.round((gesture.dx / usable) * span);
          const nextLow = Math.max(min, Math.min(highRef.current - 1, startLowRef.current + deltaVal));
          if (nextLow !== lowRef.current) {
            onChange(nextLow, highRef.current);
          }
        },
        onPanResponderRelease: () => {
          onDragStateChange?.(false);
        },
        onPanResponderTerminate: () => {
          onDragStateChange?.(false);
        },
      }),
    [min, max, span]
  );

  const highPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startHighRef.current = highRef.current;
          onDragStateChange?.(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_evt, gesture) => {
          const usable = Math.max(1, trackWidthRef.current - THUMB_SIZE);
          const deltaVal = Math.round((gesture.dx / usable) * span);
          const nextHigh = Math.min(max, Math.max(lowRef.current + 1, startHighRef.current + deltaVal));
          if (nextHigh !== highRef.current) {
            onChange(lowRef.current, nextHigh);
          }
        },
        onPanResponderRelease: () => {
          onDragStateChange?.(false);
        },
        onPanResponderTerminate: () => {
          onDragStateChange?.(false);
        },
      }),
    [min, max, span]
  );

  const lowLeft = valToPx(low);
  const highLeft = valToPx(high);

  return (
    <View style={styles.wrap}>
      {/* Live Badge */}
      <View style={styles.topLabels}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.gray500 }}>{min}</Text>
        <View
          style={[
            styles.rangeBadge,
            {
              backgroundColor: `${colors.primary}20`,
              borderColor: colors.primary,
            },
          ]}
        >
          <Text style={{ fontSize: 14, fontWeight: '900', color: colors.black }}>
            {low} - {high}
          </Text>
        </View>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.gray500 }}>{max}</Text>
      </View>

      {/* Slider Track */}
      <View
        style={styles.trackArea}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setTrackWidth(w);
        }}
      >
        {/* Background Track */}
        <View
          style={[
            styles.trackBg,
            { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' },
          ]}
        />

        {/* Active Range Track */}
        <View
          style={[
            styles.trackActive,
            {
              backgroundColor: colors.primary,
              left: lowLeft + THUMB_SIZE / 2,
              width: Math.max(0, highLeft - lowLeft),
            },
          ]}
        />

        {/* Left Thumb (Min Age) */}
        <View
          style={[
            styles.thumb,
            {
              left: lowLeft,
              backgroundColor: '#FFFFFF',
              borderColor: colors.primary,
            },
          ]}
          {...lowPan.panHandlers}
        >
          <View style={[styles.thumbInner, { backgroundColor: colors.primary }]} />
        </View>

        {/* Right Thumb (Max Age) */}
        <View
          style={[
            styles.thumb,
            {
              left: highLeft,
              backgroundColor: '#FFFFFF',
              borderColor: colors.primary,
            },
          ]}
          {...highPan.panHandlers}
        >
          <View style={[styles.thumbInner, { backgroundColor: colors.primary }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  topLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  rangeBadge: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  trackArea: {
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    marginHorizontal: THUMB_SIZE / 2,
  },
  trackActive: {
    position: 'absolute',
    height: 6,
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  thumbInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
