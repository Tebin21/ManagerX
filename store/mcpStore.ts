import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

function generateMcpToken(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let rand = '';
  for (let i = 0; i < 32; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `fsh_mcp_${rand}`;
}

export interface McpSyncStats {
  products: number;
  sales: number;
  debts: number;
  pages: number;
}

interface McpState {
  token: string;
  enabled: boolean;
  allowWrite: boolean;
  lastSyncedAt: string | null;
  lastSyncStats: McpSyncStats | null;
  ensureToken: () => string;
  regenerateToken: () => string;
  setEnabled: (v: boolean) => void;
  setAllowWrite: (v: boolean) => void;
  setSyncMeta: (at: string, stats: McpSyncStats) => void;
}

export const useMcpStore = create<McpState>()(
  persist(
    (set, get) => ({
      token: generateMcpToken(),
      enabled: true,
      allowWrite: true,
      lastSyncedAt: null,
      lastSyncStats: null,
      ensureToken: () => {
        const cur = get().token;
        if (cur && cur.startsWith('fsh_mcp_')) return cur;
        const fresh = generateMcpToken();
        set({ token: fresh });
        return fresh;
      },
      regenerateToken: () => {
        const fresh = generateMcpToken();
        set({ token: fresh });
        return fresh;
      },
      setEnabled: (enabled) => set({ enabled }),
      setAllowWrite: (allowWrite) => set({ allowWrite }),
      setSyncMeta: (lastSyncedAt, lastSyncStats) => set({ lastSyncedAt, lastSyncStats }),
    }),
    {
      name: 'froshiar-mcp-store',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
