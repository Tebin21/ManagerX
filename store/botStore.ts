import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { BotAccountConnection, BotAutomationRules, BotPlatform, BotPostItem } from '@/lib/bot/types';

interface BotState {
  posts: BotPostItem[];
  rules: BotAutomationRules;
  connections: Partial<Record<BotPlatform, BotAccountConnection>>;
  addPost: (post: Omit<BotPostItem, 'id' | 'createdAt' | 'commentsReplied' | 'messagesReplied' | 'likes'>) => BotPostItem;
  deletePost: (id: string) => void;
  togglePlatformConnection: (platform: BotPlatform) => void;
  setPlatformConnection: (platform: BotPlatform, connection: BotAccountConnection) => void;
  disconnectPlatform: (platform: BotPlatform) => void;
  updateRules: (patch: Partial<BotAutomationRules>) => void;
}

export const useBotStore = create<BotState>()(
  persist(
    (set, get) => ({
      posts: [],
      connections: {},
      rules: {
        autoReplyComments: true,
        autoReplyMessages: true,
        replyTone: 'friendly',
        includeProductPrices: true,
        connectedPlatforms: [],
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
      setPlatformConnection: (platform, connection) => {
        const cur = get().rules.connectedPlatforms;
        const nextConnected = connection.connected
          ? Array.from(new Set([...cur, platform]))
          : cur.filter((p) => p !== platform);
        set({
          connections: {
            ...get().connections,
            [platform]: connection,
          },
          rules: {
            ...get().rules,
            connectedPlatforms: nextConnected,
          },
        });
      },
      disconnectPlatform: (platform) => {
        const nextConns = { ...get().connections };
        delete nextConns[platform];
        set({
          connections: nextConns,
          rules: {
            ...get().rules,
            connectedPlatforms: get().rules.connectedPlatforms.filter((p) => p !== platform),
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
