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
  autoReplyComments: boolean;
  autoReplyMessages: boolean;
  commentsReplied: number;
  messagesReplied: number;
  likes: number;
  createdAt: string;
}

export interface BotAutomationRules {
  autoReplyComments: boolean;
  autoReplyMessages: boolean;
  replyTone: 'friendly' | 'formal' | 'sales';
  includeProductPrices: boolean;
  connectedPlatforms: BotPlatform[];
}
