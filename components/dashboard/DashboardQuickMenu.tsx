import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { useAppTheme } from '@/contexts/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { useRTL } from '@/lib/rtl';
import { QuickDollarRateModal } from './QuickDollarRateModal';

interface DashboardQuickMenuProps {
  hideCurrency?: boolean;
}

export function DashboardQuickMenu({ hideCurrency = false }: DashboardQuickMenuProps) {
  const router = useRouter();
  const { colors, isDark, toggle } = useAppTheme();
  const { isTablet, isTabletLandscape } = useResponsive();
  const { isRTL } = useRTL();

  const [dollarModalOpen, setDollarModalOpen] = useState(false);

  const btnSize = isTabletLandscape ? 60 : isTablet ? 52 : 44;
  const btnRadius = isTabletLandscape ? 20 : isTablet ? 16 : 14;
  const iconSize = isTabletLandscape ? 28 : isTablet ? 24 : 20;

  const handleToggleTheme = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toggle();
  };

  const handleOpenDollarModal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setDollarModalOpen(true);
  };

  const handleOpenFeedback = () => {
    Haptics.selectionAsync().catch(() => {});
    router.push('/(app)/feedback' as never);
  };

  return (
    <>
      <View
        style={[
          styles.container,
          {
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 8,
          },
        ]}
      >
        {/* 1. Dark / Light Mode Toggle */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleToggleTheme}
          style={[
            styles.actionBtn,
            {
              width: btnSize,
              height: btnSize,
              borderRadius: btnRadius,
              backgroundColor: colors.softBlue,
              borderColor: colors.primary + '1F',
            },
          ]}
          hitSlop={8}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={iconSize}
            color={colors.primary}
          />
        </TouchableOpacity>

        {/* 2. Dollar Exchange Rate (hidden in Sponsor Hub) */}
        {!hideCurrency && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleOpenDollarModal}
            style={[
              styles.actionBtn,
              {
                width: btnSize,
                height: btnSize,
                borderRadius: btnRadius,
                backgroundColor: colors.softBlue,
                borderColor: colors.primary + '1F',
              },
            ]}
            hitSlop={8}
          >
            <Ionicons
              name="logo-usd"
              size={iconSize}
              color={colors.primary}
            />
          </TouchableOpacity>
        )}

        {/* 3. Feedback & Suggestions */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleOpenFeedback}
          style={[
            styles.actionBtn,
            {
              width: btnSize,
              height: btnSize,
              borderRadius: btnRadius,
              backgroundColor: colors.softBlue,
              borderColor: colors.primary + '1F',
            },
          ]}
          hitSlop={8}
        >
          <Ionicons
            name="chatbox-ellipses-outline"
            size={iconSize}
            color={colors.primary}
          />
        </TouchableOpacity>
      </View>

      {!hideCurrency && (
        <QuickDollarRateModal
          visible={dollarModalOpen}
          onClose={() => setDollarModalOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  actionBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
