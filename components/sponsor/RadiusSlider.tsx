import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, PanResponder, TextInput } from 'react-native';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';

interface Props {
  min?: number;
  max?: number;
  value: number;
  onChange: (val: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

const THUMB_SIZE = 22;

export function RadiusSlider({
  min = 1,
  max = 80,
  value,
  onChange,
  onDragStateChange,
}: Props) {
  const { colors, isDark } = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(180);
  const [textVal, setTextVal] = useState(String(value));

  useEffect(() => {
    setTextVal(String(value));
  }, [value]);

  const trackWidthRef = useRef(trackWidth);
  trackWidthRef.current = trackWidth;
  const valRef = useRef(value);
  valRef.current = value;
  const startValRef = useRef(value);

  const span = Math.max(1, max - min);
  const clamped = Math.max(min, Math.min(max, value));
  const usable = Math.max(1, trackWidth - THUMB_SIZE);
  const thumbLeft = ((clamped - min) / span) * usable;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startValRef.current = valRef.current;
          onDragStateChange?.(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_evt, gesture) => {
          const curUsable = Math.max(1, trackWidthRef.current - THUMB_SIZE);
          const delta = Math.round((gesture.dx / curUsable) * span);
          const next = Math.max(min, Math.min(max, startValRef.current + delta));
          if (next !== valRef.current) {
            onChange(next);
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

  return (
    <View style={styles.row}>
      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.gray500, minWidth: 14 }}>
        {min}
      </Text>

      <View
        style={styles.trackArea}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setTrackWidth(w);
        }}
      >
        <View
          style={[
            styles.trackBg,
            { backgroundColor: isDark ? '#334155' : '#CBD5E1' },
          ]}
        />
        <View
          style={[
            styles.trackFill,
            {
              backgroundColor: '#10B981',
              left: THUMB_SIZE / 2,
              width: thumbLeft,
            },
          ]}
        />
        <View
          style={[
            styles.thumb,
            {
              left: thumbLeft,
              backgroundColor: '#FFFFFF',
              borderColor: '#10B981',
            },
          ]}
          {...pan.panHandlers}
        />
      </View>

      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.gray500, minWidth: 22, textAlign: 'right' }}>
        {max}
      </Text>

      <TextInput
        value={textVal}
        onChangeText={(t) => {
          const clean = t.replace(/[^0-9]/g, '').slice(0, 2);
          setTextVal(clean);
          const n = parseInt(clean, 10);
          if (Number.isFinite(n) && n >= min && n <= max) {
            onChange(n);
          }
        }}
        onBlur={() => {
          const n = parseInt(textVal, 10);
          const safe = Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : clamped;
          setTextVal(String(safe));
          onChange(safe);
        }}
        keyboardType="number-pad"
        maxLength={2}
        style={[
          styles.numInput,
          {
            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
            borderColor: isDark ? '#334155' : '#CBD5E1',
            color: colors.black,
          },
        ]}
      />

      <Text style={{ fontSize: 13, fontWeight: '800', color: colors.black }}>km</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  trackArea: {
    flex: 1,
    height: 32,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 5,
    borderRadius: 2.5,
    marginHorizontal: THUMB_SIZE / 2,
  },
  trackFill: {
    position: 'absolute',
    height: 5,
    borderRadius: 2.5,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  numInput: {
    width: 50,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    paddingVertical: 0,
  },
});
