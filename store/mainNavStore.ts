import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type MainNavTab = 'dashboard' | 'sponsor' | 'bot';

interface MainNavState {
  activeMainTab: MainNavTab;
  setActiveMainTab: (tab: MainNavTab) => void;
}

export const useMainNavStore = create<MainNavState>()(
  persist(
    (set) => ({
      activeMainTab: 'dashboard',
      setActiveMainTab: (tab) => set({ activeMainTab: tab }),
    }),
    {
      name: '@froshiar_main_nav_tab',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
