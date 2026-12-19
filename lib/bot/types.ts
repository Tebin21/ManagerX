export type BotPlatform = 'instagram' | 'facebook' | 'facebook_instagram' | 'tiktok' | 'youtube';

export type BotPostStatus = 'published' | 'scheduled' | 'draft';

export interface BotPostItem {
  id: string;
  platform: BotPlatform;
  caption: string;
  mediaType: 'image' | 'video' | 'text';
  mediaUri?: string;
  status: BotPostStatus;
  scheduledAt?: string;
  externalPostId?: string;
  publishedUrl?: string;
  autoReplyComments: boolean;
  autoReplyMessages: boolean;
  commentsReplied: number;
  messagesReplied: number;
  likes: number;
  createdAt: string;
}

export interface BotMetaIgAccount {
  id: string;
  username?: string;
  name?: string;
  profilePictureUrl?: string;
  followersCount?: number;
  mediaCount?: number;
}

export interface BotMetaPage {
  id: string;
  name: string;
  pictureUrl?: string;
  accessToken?: string;
  followersCount?: number;
  active: boolean;
  igAccount?: BotMetaIgAccount;
}

export interface BotMetaStats {
  postsCount: number;
  commentsCount: number;
  messagesCount: number;
  followersCount: number;
  syncedAt: string;
}

export interface BotAccountConnection {
  platform: BotPlatform;
  connected: boolean;
  accountName?: string;
  accountId?: string;
  accessToken?: string;
  userAccessToken?: string;
  refreshToken?: string;
  pageId?: string;
  igUserId?: string;
  pages?: BotMetaPage[];
  activePageId?: string;
  stats?: BotMetaStats;
  connectedAt?: string;
  mode?: 'oauth' | 'manual_token';
}

export interface BotAutomationRules {
  autoReplyComments: boolean;
  autoReplyMessages: boolean;
  replyTone: 'friendly' | 'formal' | 'sales';
  includeProductPrices: boolean;
  connectedPlatforms: BotPlatform[];
  dmGreetingTemplate?: string;
  dmBusinessInfo?: string;
  dmAutoReplyMode?: 'ai_plus_greeting' | 'greeting_only';
  dmIncludeSenderName?: boolean;
}
