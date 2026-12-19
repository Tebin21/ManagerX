import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { BotAccountConnection, BotAutomationRules, BotMetaPage, BotMetaStats, BotPlatform, BotPostItem } from '@/lib/bot/types';

interface BotState {
  posts: BotPostItem[];
  rules: BotAutomationRules;
  connections: Partial<Record<BotPlatform, BotAccountConnection>>;
  addPost: (post: Omit<BotPostItem, 'id' | 'createdAt' | 'commentsReplied' | 'messagesReplied' | 'likes'>) => BotPostItem;
  deletePost: (id: string) => void;
  togglePlatformConnection: (platform: BotPlatform) => void;
  setPlatformConnection: (platform: BotPlatform, connection: BotAccountConnection) => void;
  updatePlatformPages: (platform: BotPlatform, pages: BotMetaPage[], stats?: BotMetaStats) => void;
  toggleMetaPageActive: (platform: BotPlatform, pageId: string) => void;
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
        dmGreetingTemplate: 'سڵاو {name} گیان 🌸\nسوپاس بۆ پەیامەکەت!',
        dmBusinessInfo: '',
        dmAutoReplyMode: 'ai_plus_greeting',
        dmIncludeSenderName: true,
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
      updatePlatformPages: (platform, pages, stats) => {
        const existing = get().connections?.[platform];
        if (!existing) return;
        const activePage = pages.find((p) => p.active) || pages[0];
        set({
          connections: {
            ...get().connections,
            [platform]: {
              ...existing,
              pages,
              activePageId: activePage?.id || existing.activePageId,
              pageId: activePage?.id || existing.pageId,
              igUserId: activePage?.igAccount?.id || existing.igUserId,
              accessToken: activePage?.accessToken || existing.accessToken,
              accountName:
                platform === 'instagram'
                  ? activePage?.igAccount?.username
                    ? `@${activePage.igAccount.username}`
                    : activePage?.name || existing.accountName
                  : activePage?.name || existing.accountName,
              stats: stats ?? existing.stats,
            },
          },
        });
      },
      toggleMetaPageActive: (platform, pageId) => {
        const existing = get().connections?.[platform];
        if (!existing?.pages) return;
        const nextPages = existing.pages.map((p) =>
          p.id === pageId ? { ...p, active: !p.active } : p,
        );
        const primary = nextPages.find((p) => p.active);
        set({
          connections: {
            ...get().connections,
            [platform]: {
              ...existing,
              pages: nextPages,
              activePageId: primary?.id,
              pageId: primary?.id || existing.pageId,
              igUserId: primary?.igAccount?.id || existing.igUserId,
              accessToken: primary?.accessToken || existing.userAccessToken || existing.accessToken,
              accountName:
                platform === 'instagram'
                  ? primary?.igAccount?.username
                    ? `@${primary.igAccount.username}`
                    : primary?.name || existing.accountName
                  : primary?.name || existing.accountName,
            },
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
