import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirebaseFirestore, doc, onSnapshot } from '@/lib/firebase';

export type GlobalLimitValue = number | 'unlimited';

export type UsageLimitField =
  | 'maxItems'
  | 'maxQuantity'
  | 'maxSales'
  | 'maxInvoices'
  | 'maxQuotations';

export interface GlobalUsageLimitsConfig {
  enabled: boolean;
  maxItems: GlobalLimitValue;
  maxQuantity: GlobalLimitValue;
  maxSales: GlobalLimitValue;
  maxInvoices: GlobalLimitValue;
  maxQuotations: GlobalLimitValue;
  updatedAt?: string;
  updatedBy?: string;
}

const STORAGE_KEY = '@froshiar_global_usage_limits';

interface RemoteUsageLimitsState {
  config: GlobalUsageLimitsConfig | null;
  isLoading: boolean;
  initSubscription: () => () => void;
}

let activeUnsub: (() => void) | null = null;
let subscriberCount = 0;

export const useRemoteUsageLimitsStore = create<RemoteUsageLimitsState>((set) => ({
  config: null,
  isLoading: true,

  initSubscription: () => {
    subscriberCount += 1;
    if (activeUnsub) {
      return () => {
        subscriberCount = Math.max(0, subscriberCount - 1);
        if (subscriberCount === 0 && activeUnsub) {
          activeUnsub();
          activeUnsub = null;
        }
      };
    }

    // 1. Hydrate immediately from local AsyncStorage for instant offline startup
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as GlobalUsageLimitsConfig;
          set({ config: parsed, isLoading: false });
        } catch {}
      })
      .catch(() => {});

    // 2. Subscribe silently to Firestore app_config/global_usage_limits (no notifications)
    try {
      const db = getFirebaseFirestore();
      const docRef = doc(db, 'app_config', 'global_usage_limits');
      activeUnsub = onSnapshot(
        docRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as GlobalUsageLimitsConfig;
            set({ config: data, isLoading: false });
            AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
          } else {
            set({ config: null, isLoading: false });
            AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
          }
        },
        (err) => {
          console.warn('[RemoteUsageLimits] Firestore snapshot error:', err);
          set({ isLoading: false });
        }
      );
    } catch (err) {
      console.warn('[RemoteUsageLimits] Failed to subscribe:', err);
      set({ isLoading: false });
    }

    return () => {
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0 && activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }
    };
  },
}));

/**
 * Resolves the global limit for a given usage field from the Admin Panel config
 * (`app_config/global_usage_limits`). Falls back to `builtInDefault` if no
 * global config is set or if global overrides are disabled.
 */
export function resolveGlobalLimit(
  field: UsageLimitField,
  builtInDefault: number
): GlobalLimitValue {
  const cfg = useRemoteUsageLimitsStore.getState().config;
  if (!cfg || cfg.enabled === false) {
    return builtInDefault;
  }
  const value = cfg[field];
  if (value === 'unlimited') {
    return 'unlimited';
  }
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return builtInDefault;
}
