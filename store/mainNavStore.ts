import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type MainNavTab = 'dashboard' | 'sponsor' | 'bot';

export type VisibleHubTabs = Record<MainNavTab, boolean>;

const DEFAULT_VISIBLE_TABS: VisibleHubTabs = {
  dashboard: true,
  sponsor: true,
  bot: true,
};

interface MainNavState {
  activeMainTab: MainNavTab;
  setActiveMainTab: (tab: MainNavTab) => void;
  visibleHubTabs: VisibleHubTabs;
  setHubTabVisible: (tab: MainNavTab, visible: boolean) => boolean;
}

export const useMainNavStore = create<MainNavState>()(
  persist(
    (set, get) => ({
      activeMainTab: 'dashboard',
      setActiveMainTab: (tab) => set({ activeMainTab: tab }),
      visibleHubTabs: DEFAULT_VISIBLE_TABS,
      setHubTabVisible: (tab, visible) => {
        const current = get().visibleHubTabs ?? DEFAULT_VISIBLE_TABS;
        const next: VisibleHubTabs = { ...DEFAULT_VISIBLE_TABS, ...current, [tab]: visible };
        const enabledTabs = (['dashboard', 'sponsor', 'bot'] as MainNavTab[]).filter((t) => next[t]);
        if (enabledTabs.length === 0) {
          return false;
        }
        const active = get().activeMainTab;
        const nextActive = next[active] ? active : enabledTabs[0];
        set({ visibleHubTabs: next, activeMainTab: nextActive });
        return true;
      },
    }),
    {
      name: '@froshiar_main_nav_tab',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
