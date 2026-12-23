export type PaymentMethodId = 'fib' | 'qi' | 'fastpay' | 'asiapay';

export type SponsorPlatform = 'tiktok' | 'instagram' | 'facebook_instagram' | 'facebook' | 'youtube';

export type SponsorObjective =
  | 'views'
  | 'reach'
  | 'engagement'
  | 'messages'
  | 'profile_visits'
  | 'page_likes'
  | 'followers'
  | 'traffic'
  | 'leads'
  | 'sales'
  | 'subscribers';

export type SponsorMessageChannel = 'instagram' | 'whatsapp' | 'messenger';

export type SponsorRequestStatus = 'pending' | 'approved' | 'rejected';

export type SponsorCampaignStatus = 'pending' | 'active' | 'completed' | 'rejected';

export interface SponsorPaymentMethodConfig {
  id: PaymentMethodId;
  name: string;
  nameKu: string;
  nameAr: string;
  enabled: boolean;
  accountNumber: string;
  accountName: string;
  qrImageUrl: string;
  instructionsKu: string;
  instructionsEn: string;
  instructionsAr: string;
}

export interface SponsorTutorialItem {
  id: string;
  titleKu: string;
  titleEn: string;
  titleAr: string;
  descKu: string;
  descEn: string;
  descAr: string;
  platform: SponsorPlatform | 'general';
  videoUrl: string;
  duration?: string;
  createdAt: string;
}

export interface BotOAuthConfig {
  metaAppId?: string;
  metaAppSecret?: string;
  tiktokClientKey?: string;
  tiktokClientSecret?: string;
  youtubeClientId?: string;
  youtubeClientSecret?: string;
}

export interface SponsorSettings {
  enabledIOS: boolean;
  enabledAndroid: boolean;
  commissionPercent: number;
  minFeeUSD: number;
  minBudgetUSD: number;
  exchangeRateIQD: number;
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
  globalTopUpNote?: string;
  metaPartnerBusinessId?: string;
  paymentMethods: Record<PaymentMethodId, SponsorPaymentMethodConfig>;
  tutorials: SponsorTutorialItem[];
  botTutorials?: SponsorTutorialItem[];
  dashboardTutorials?: SponsorTutorialItem[];
  botTutorialPlatforms?: Partial<Record<SponsorPlatform | 'general', boolean>>;
  botOAuthConfig?: BotOAuthConfig;
  updatedAt?: string;
}

export interface SponsorWallet {
  email: string;
  balanceIQD: number;
  balanceUSD: number;
  totalTopUpIQD: number;
  totalTopUpUSD: number;
  totalSpentIQD: number;
  totalSpentUSD: number;
  updatedAt: string;
}

export interface SponsorTopUp {
  id: string;
  email: string;
  displayName?: string;
  businessName?: string;
  amountIQD: number;
  amountUSD: number;
  method: PaymentMethodId;
  screenshotUrl: string;
  status: SponsorRequestStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SponsorCampaignMetrics {
  spent: number;
  reach: number;
  views: number;
  clicks: number;
  messages: number;
}

export interface SponsorCampaign {
  id: string;
  email: string;
  businessName?: string;
  platform: SponsorPlatform;
  objective: SponsorObjective;
  messageChannel?: SponsorMessageChannel;
  postUrl: string;
  sparkCode?: string;
  targetCities: string[];
  ageRange: string;
  gender: 'all' | 'male' | 'female';
  notes?: string;
  budgetUSD: number;
  feeUSD: number;
  totalUSD: number;
  totalIQD?: number;
  durationDays: number;
  status: SponsorCampaignStatus;
  metrics: SponsorCampaignMetrics;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}
