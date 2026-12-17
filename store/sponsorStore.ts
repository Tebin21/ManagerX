import { create } from 'zustand';
import {
  DEFAULT_SPONSOR_SETTINGS,
  subscribeSponsorSettings,
  subscribeSponsorWallet,
  subscribeUserCampaigns,
  subscribeUserTopUps,
} from '@/lib/sponsor/sponsorService';
import type {
  SponsorCampaign,
  SponsorSettings,
  SponsorTopUp,
  SponsorWallet,
} from '@/lib/sponsor/types';

interface SponsorState {
  settings: SponsorSettings;
  wallet: SponsorWallet;
  topups: SponsorTopUp[];
  campaigns: SponsorCampaign[];
  isLoading: boolean;
  draftTargetCities: string[];
  draftCityRadii: Record<string, number>;
  setDraftTargetCities: (cities: string[]) => void;
  setDraftCityRadii: (radii: Record<string, number>) => void;
  initForUser: (email: string | null | undefined) => () => void;
}

const EMPTY_WALLET: SponsorWallet = {
  email: '',
  balanceIQD: 0,
  balanceUSD: 0,
  totalTopUpIQD: 0,
  totalTopUpUSD: 0,
  totalSpentIQD: 0,
  totalSpentUSD: 0,
  updatedAt: '',
};

let activeCleanup: (() => void) | null = null;
let activeEmailKey: string | null = null;

export const useSponsorStore = create<SponsorState>((set) => ({
  settings: DEFAULT_SPONSOR_SETTINGS,
  wallet: EMPTY_WALLET,
  topups: [],
  campaigns: [],
  isLoading: true,
  draftTargetCities: [],
  draftCityRadii: {},
  setDraftTargetCities: (cities) => set({ draftTargetCities: cities }),
  setDraftCityRadii: (radii) => set({ draftCityRadii: radii }),

  initForUser: (email) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (activeCleanup && activeEmailKey === cleanEmail) {
      return activeCleanup;
    }
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    activeEmailKey = cleanEmail;

    const unsubSettings = subscribeSponsorSettings((settings) => {
      set({ settings });
    });

    if (!cleanEmail) {
      set({ wallet: EMPTY_WALLET, topups: [], campaigns: [], isLoading: false });
      activeCleanup = () => {
        unsubSettings();
        activeCleanup = null;
        activeEmailKey = null;
      };
      return activeCleanup;
    }

    const unsubWallet = subscribeSponsorWallet(cleanEmail, (wallet) => {
      set({ wallet, isLoading: false });
    });
    const unsubTopUps = subscribeUserTopUps(cleanEmail, (topups) => {
      set({ topups });
    });
    const unsubCampaigns = subscribeUserCampaigns(cleanEmail, (campaigns) => {
      set({ campaigns, isLoading: false });
    });

    activeCleanup = () => {
      unsubSettings();
      unsubWallet();
      unsubTopUps();
      unsubCampaigns();
      activeCleanup = null;
      activeEmailKey = null;
    };
    return activeCleanup;
  },
}));
