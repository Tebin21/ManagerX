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

export interface BotAccountConnection {
  platform: BotPlatform;
  connected: boolean;
  accountName?: string;
  accountId?: string;
  accessToken?: string;
  refreshToken?: string;
  pageId?: string;
  igUserId?: string;
  connectedAt?: string;
  mode?: 'oauth' | 'manual_token';
}

export interface BotAutomationRules {
  autoReplyComments: boolean;
  autoReplyMessages: boolean;
  replyTone: 'friendly' | 'formal' | 'sales';
  includeProductPrices: boolean;
  connectedPlatforms: BotPlatform[];
}
