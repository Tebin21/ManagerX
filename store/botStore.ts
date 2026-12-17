import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { BotAutomationRules, BotPlatform, BotPostItem } from '@/lib/bot/types';

interface BotState {
  posts: BotPostItem[];
  rules: BotAutomationRules;
  addPost: (post: Omit<BotPostItem, 'id' | 'createdAt' | 'commentsReplied' | 'messagesReplied' | 'likes'>) => BotPostItem;
  deletePost: (id: string) => void;
  togglePlatformConnection: (platform: BotPlatform) => void;
  updateRules: (patch: Partial<BotAutomationRules>) => void;
}

export const useBotStore = create<BotState>()(
  persist(
    (set, get) => ({
      posts: [],
      rules: {
        autoReplyComments: true,
        autoReplyMessages: true,
        replyTone: 'friendly',
        includeProductPrices: true,
        connectedPlatforms: ['instagram', 'facebook'],
      },
      addPost: (input) => {
        const item: BotPostItem = {
          ...input,
          id: `bot_post_${Date.now()}`,
          commentsReplied: 0,
          messagesReplied: 0,
          likes: 0,
          createdAt: new Date().toISOString(),
        };
        set({ posts: [item, ...get().posts] });
        return item;
      },
      deletePost: (id) => set({ posts: get().posts.filter((p) => p.id !== id) }),
      togglePlatformConnection: (platform) => {
        const cur = get().rules.connectedPlatforms;
        const exists = cur.includes(platform);
        set({
          rules: {
            ...get().rules,
            connectedPlatforms: exists
              ? cur.filter((p) => p !== platform)
              : [...cur, platform],
          },
        });
      },
      updateRules: (patch) => set({ rules: { ...get().rules, ...patch } }),
    }),
    {
      name: '@froshiar_bot_store_v1',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
