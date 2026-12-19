import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { useRTL } from '@/lib/rtl';
import { useAuthStore } from '@/store/authStore';
import { useBotDmAutoReplyWatcher } from '@/lib/bot/useBotDmAutoReplyWatcher';
import { useHasHydrated } from '@/lib/useHasHydrated';
import { useOnlineStoreStore } from '@/store/onlineStoreStore';
import { startAutoSync } from '@/lib/onlineStore/syncEngine';
import { useOnlineStoreSubscriptionStore } from '@/store/onlineStoreSubscriptionStore';
import { runLegacyMigrationCheckOnce } from '@/lib/onlineStoreSubscription/subscription';
import { useBusinessStore } from '@/store/businessStore';
import { useManagementStore } from '@/store/managementStore';

export default function AppLayout() {
  useBotDmAutoReplyWatcher();
  const { isRTL } = useRTL();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const userId = user?.id ?? null;
  const userEmail = user?.email ?? null;
  const isDeletingAccount = useAuthStore((s) => s.isDeletingAccount);
  const authHydrated = useHasHydrated(useAuthStore);
  const pendingCloudConflict = useBusinessStore((s) => s.pendingCloudConflict);
  const isSetupComplete = useBusinessStore((s) => s.isSetupComplete);
  const isReconciling = useBusinessStore((s) => s.isReconciling);

  // Guards every screen under (app) — dashboard, inventory, sales, purchases,
  // reports, settings, and all other business modules. If the Google session
  // is missing or expires while inside the app, bounce back to Login.
  // Suppressed during Delete Account (isDeletingAccount) — Firebase's
  // deleteUser() can flip `user` to null via onAuthStateChanged before the
  // rest of that flow's local cleanup finishes; without this guard, this
  // effect would yank the Settings screen out from under it mid-flight.
  // Also bounces to the cloud-data-conflict screen if a sign-in just detected
  // an unresolved local-vs-cloud data conflict (see store/businessStore.ts) —
  // the app shell must not be reachable until the user resolves it.
  useEffect(() => {
    if (!authHydrated || isDeletingAccount) return;
    if (!user) {
      router.replace('/(onboarding)/login');
    } else if (pendingCloudConflict) {
      router.replace('/(onboarding)/cloud-data-conflict' as never);
    } else if (!isSetupComplete && !isReconciling) {
      const isEmployee = useManagementStore.getState().isEmployee;
      if (!isEmployee) {
        router.replace('/(onboarding)/setup' as never);
      }
    }
  }, [authHydrated, user, isDeletingAccount, pendingCloudConflict, isSetupComplete, isReconciling, router]);

  // Online Store auto-sync — starts the NetInfo/AppState listeners once and loads
  // the current store status so the dashboard card has data immediately.
  useEffect(() => {
    if (!userId) return;
    startAutoSync();
    useOnlineStoreStore.getState().load().then(async () => {
      try {
        const { isOnlineStoreActivatedByAdmin } = await import('@/lib/onlineStore/storeActivationService');
        const active = await isOnlineStoreActivatedByAdmin();
        if (active) {
          await useOnlineStoreStore.getState().syncWithSubscription(true);
        }
      } catch {}
    });
    runLegacyMigrationCheckOnce().finally(() => {
      useOnlineStoreSubscriptionStore.getState().loadSubscription();
    });

    const appStateSub = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        useOnlineStoreStore.getState().load();
        useOnlineStoreSubscriptionStore.getState().loadSubscription();
      }
    });

    // Employee & User Account Live Limits & Permissions listener
    const {
      isEmployee,
      currentEmployeeAccount,
      initEmployeeLiveSubscription,
      initCurrentUserLiveSubscription,
      initManagerSubscription,
      clearEmployeeSession,
    } = useManagementStore.getState();

    // Live account limits subscription for current logged-in user (demo, registered owner, or manager)
    let unsubCurrentUser: (() => void) | undefined;
    if (userEmail) {
      unsubCurrentUser = initCurrentUserLiveSubscription(userEmail);
    }

    // Verification check: Only genuine employee accounts should retain employee state
    const isRealEmployee = Boolean(
      isEmployee &&
      currentEmployeeAccount?.email &&
      userEmail &&
      currentEmployeeAccount.email.trim().toLowerCase() === userEmail.trim().toLowerCase()
    );

    if (isEmployee && !isRealEmployee) {
      // Residue from previous employee session; user is a normal user/manager!
      clearEmployeeSession();
    }

    let unsubEmployee: (() => void) | undefined;
    if (isRealEmployee && currentEmployeeAccount?.email) {
      unsubEmployee = initEmployeeLiveSubscription(currentEmployeeAccount.email);
    }

    // Manager Live Listener (detects if user manages any employee accounts)
    // Strictly forbidden for employee accounts — employees never manage staff
    let unsubManager: (() => void) | undefined;
    if (userEmail && !isRealEmployee) {
      unsubManager = initManagerSubscription(userEmail);
    }

    return () => {
      appStateSub.remove();
      unsubCurrentUser?.();
      unsubEmployee?.();
      unsubManager?.();
    };
  }, [userId, userEmail]);

  return (
    <ErrorBoundary>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: isRTL ? 'slide_from_left' : 'slide_from_right',
        }}
      >
        <Stack.Screen name="dashboard/index" options={{ animation: 'none' }} />
        <Stack.Screen name="sponsor/index" options={{ animation: 'none' }} />
        <Stack.Screen name="bot/index" options={{ animation: 'none' }} />
      </Stack>
    </ErrorBoundary>
  );
}
