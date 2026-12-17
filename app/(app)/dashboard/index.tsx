import React from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, StatusBar, Platform } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BexDreLogoButton } from '@/components/dashboard/BexDreLogoButton';
import { BusinessHeader } from '@/components/dashboard/BusinessHeader';
import { DashboardQuickMenu } from '@/components/dashboard/DashboardQuickMenu';
import { ModuleGrid } from '@/components/dashboard/ModuleGrid';

import { OnlineStoreCard } from '@/components/dashboard/OnlineStoreCard';
import { SupportFooter } from '@/components/ui/SupportFooter';
import { ManagerBannerButton } from '@/components/dashboard/ManagerBannerButton';
import { DashboardLiquidNav } from '@/components/dashboard/DashboardLiquidNav';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { useModuleStore } from '@/store/moduleStore';
import { useManagementStore } from '@/store/managementStore';
import { useAuthStore } from '@/store/authStore';
import { getGoogleDriveConfig } from '@/lib/googleDriveBackup';
import { isAdminEmail } from '@/lib/adminNotificationService';

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isTablet, isTabletLandscape, contentContainerStyle } = useResponsive();
  const showDashboardNavigation = useModuleStore((s) => s.showDashboardNavigation ?? true);
  const isEmployee = useManagementStore((s) => s.isEmployee);
  const managedEmployees = useManagementStore((s) => s.managedEmployees);
  const user = useAuthStore((s) => s.user);
  const isDemoAccount =
    !user?.email ||
    user.email.toLowerCase().trim() === 'demo@froshiar.store' ||
    user.id === 'dev_user_1';
  // Strict tenant scoping: mobile app strictly shows staff managed by this user
  const displayEmployees = managedEmployees;
  const isAdmin = isAdminEmail(user?.email);
  const hasEmployees = Boolean(managedEmployees && managedEmployees.length > 0);

  // Management banner is strictly visible ONLY for store owners/managers who actually have employees assigned to them,
  // or super admins. Normal accounts without assigned employees will NEVER see it.
  const showManagementBanner =
    !isEmployee &&
    !isDemoAccount &&
    Boolean(user?.email) &&
    (hasEmployees || isAdmin);

  const [isDriveConnected, setIsDriveConnected] = React.useState(false);

  React.useEffect(() => {
    if (isDemoAccount) {
      useManagementStore.getState().resetAllManagementState();
    }
  }, [isDemoAccount]);

  React.useEffect(() => {
    getGoogleDriveConfig()
      .then((cfg) => setIsDriveConnected(!!cfg.isConnected))
      .catch(() => {});
  }, []);

  // Ensure proper breathing space below the status bar / Dynamic Island (iPhone Dynamic Island is ~54-59pt)
  const safeTopPadding = Platform.OS === 'ios' ? Math.max(insets.top, 54) + 10 : Math.max(insets.top, 24) + 8;

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Scrollable Content (Hero Banner, Logo & Settings, Modules and Store scroll naturally) */}
      <ScrollView
        style={styles.scrollFlex}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 16) + 96 },
        ]}
      >
        <View style={[styles.bodyWrapper, isTablet && contentContainerStyle]}>
          {/* 1. Large Floating Hero Banner (Crossfades cleanly in place) */}
          {showDashboardNavigation && (
            <Animated.View entering={FadeIn.duration(260)} style={{ paddingTop: safeTopPadding }}>
              <BusinessHeader />
            </Animated.View>
          )}

          {/* 2. Bar with BexDre Logo & Settings Button (Positioned below the banner) */}
          <View
            style={[
              styles.sectionHeader,
              {
                paddingTop: showDashboardNavigation ? 4 : safeTopPadding,
                paddingBottom: 10,
              },
            ]}
          >
            <BexDreLogoButton />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <DashboardQuickMenu />

              <TouchableOpacity
                onPress={() => router.push('/(app)/settings' as never)}
                activeOpacity={0.7}
                style={[
                  styles.settingsBtn,
                  {
                    backgroundColor: colors.softBlue,
                    borderColor: colors.primary + '1F',
                    width: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                    height: isTabletLandscape ? 60 : isTablet ? 52 : 44,
                    borderRadius: isTabletLandscape ? 20 : isTablet ? 16 : 14,
                  },
                ]}
                hitSlop={8}
              >
                <Ionicons name="settings-outline" size={isTabletLandscape ? 32 : isTablet ? 28 : 22} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* 3-6. Modules & Cards rise smoothly from bottom to top */}
          <Animated.View entering={FadeInDown.duration(300)}>
            {showManagementBanner && (
              <ManagerBannerButton
                employees={displayEmployees}
                isDriveConnected={isDriveConnected}
              />
            )}

            <ModuleGrid />

            <OnlineStoreCard />

            <SupportFooter compact />
          </Animated.View>
        </View>
      </ScrollView>

      {/* Floating Apple Liquid Glass Bottom Nav */}
      <DashboardLiquidNav activeTab="dashboard" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen:  { flex: 1 },
  scrollFlex: { flex: 1 },
  scroll:  { flexGrow: 1 },
  bodyWrapper: {
    width: '100%',
  },
  sectionHeader: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical:   10,
  },
  settingsBtn: {
    width:          44,
    height:         44,
    borderRadius:   14,
    borderWidth:    1,
    alignItems:     'center',
    justifyContent: 'center',
  },
});
