import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  TextInput,
  Alert,
  Linking,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import { useAuthStore } from '@/store/authStore';
import { BotPlatform } from '@/lib/bot/types';
import {
  fetchMetaOverview,
  MetaOverviewPost,
  parseOAuthCallbackUrl,
  startSocialOAuth,
} from '@/lib/bot/botSocialClient';
import { useResponsive } from '@/hooks/useResponsive';

const PLATFORMS: {
  id: BotPlatform;
  nameKu: string;
  nameEn: string;
  subKu: string;
  subEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  {
    id: 'instagram',
    nameKu: 'ئینستاگرام (Instagram)',
    nameEn: 'Instagram',
    subKu: 'پۆست، ڕیلز، وەڵامی کۆمێنت و نامە (DM)',
    subEn: 'Posts, Reels, auto-reply comments & DMs',
    icon: 'logo-instagram',
    color: '#E1306C',
  },
  {
    id: 'facebook',
    nameKu: 'فەیسبووک (Facebook)',
    nameEn: 'Facebook Page',
    subKu: 'پەیج، ڤیدیۆ، کۆمێنت و مەسنجەر',
    subEn: 'Page posts, videos, comments & Messenger',
    icon: 'logo-facebook',
    color: '#1877F2',
  },
  {
    id: 'tiktok',
    nameKu: 'تیکتۆک (TikTok)',
    nameEn: 'TikTok',
    subKu: 'ڤیدیۆ و وەڵامی کۆمێنتەکان',
    subEn: 'Videos & comment replies',
    icon: 'logo-tiktok',
    color: '#111827',
  },
  {
    id: 'youtube',
    nameKu: 'یوتیوب (YouTube)',
    nameEn: 'YouTube',
    subKu: 'شۆرتس، ڤیدیۆ و کۆمێنتەکان',
    subEn: 'Shorts, videos & comments',
    icon: 'logo-youtube',
    color: '#FF0000',
  },
];

export default function BotAccountsScreen() {
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const { contentContainerStyle } = useResponsive();
  const user = useAuthStore((s) => s.user);
  const isKu = language === 'ku';

  const {
    rules,
    connections,
    setPlatformConnection,
    updatePlatformPages,
    toggleMetaPageActive,
    disconnectPlatform,
    updateRules,
  } = useBotStore();
  const [connectingPlatform, setConnectingPlatform] = useState<BotPlatform | null>(null);
  const [syncingPlatform, setSyncingPlatform] = useState<BotPlatform | null>(null);
  const [livePostsByPlatform, setLivePostsByPlatform] = useState<Partial<Record<BotPlatform, MetaOverviewPost[]>>>({});
  const [syncNoticeByPlatform, setSyncNoticeByPlatform] = useState<Partial<Record<BotPlatform, string>>>({});
  const [manualOpenFor, setManualOpenFor] = useState<BotPlatform | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [manualTargetId, setManualTargetId] = useState('');
  const [manualName, setManualName] = useState('');

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';
  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';

  const syncMetaAccount = useCallback(
    async (
      platform: 'instagram' | 'facebook',
      override?: { userAccessToken?: string; accessToken?: string; activePageId?: string },
    ) => {
      const conn = connections?.[platform];
      const userTok = override?.userAccessToken || conn?.userAccessToken;
      const accTok = override?.accessToken || conn?.accessToken;
      if (!userTok && !accTok) return;
      setSyncingPlatform(platform);
      try {
        const res = await fetchMetaOverview({
          userAccessToken: userTok,
          accessToken: accTok,
          activePageId: override?.activePageId || conn?.activePageId,
          platform,
        });
        if (res.ok && res.pages) {
          updatePlatformPages(platform, res.pages, res.stats);
          if (res.posts) {
            setLivePostsByPlatform((prev) => ({ ...prev, [platform]: res.posts }));
          }
          setSyncNoticeByPlatform((prev) => ({ ...prev, [platform]: res.notice || '' }));
          if (res.pages.length === 0 && res.notice) {
            Alert.alert(isKu ? 'زانیاری Meta API' : 'Meta API Notice', res.notice);
          }
        } else {
          const errMsg = res.error || res.notice || 'Meta overview request failed';
          setSyncNoticeByPlatform((prev) => ({ ...prev, [platform]: errMsg }));
          Alert.alert(isKu ? 'هەڵە' : 'Error', errMsg);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Network error';
        setSyncNoticeByPlatform((prev) => ({ ...prev, [platform]: msg }));
      } finally {
        setSyncingPlatform(null);
      }
    },
    [connections, isKu, updatePlatformPages],
  );

  useEffect(() => {
    const handleCallback = (url: string) => {
      const parsed = parseOAuthCallbackUrl(url);
      if (!parsed || !parsed.platform) return;
      setConnectingPlatform(null);
      if (parsed.status === 'ok' && parsed.accessToken) {
        setPlatformConnection(parsed.platform, {
          platform: parsed.platform,
          connected: true,
          accountName: parsed.accountName || parsed.platform.toUpperCase(),
          accountId: parsed.accountId,
          accessToken: parsed.accessToken,
          userAccessToken: parsed.userAccessToken,
          refreshToken: parsed.refreshToken,
          pageId: parsed.pageId,
          igUserId: parsed.igUserId,
          connectedAt: new Date().toISOString(),
          mode: 'oauth',
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (parsed.platform === 'instagram' || parsed.platform === 'facebook') {
          syncMetaAccount(parsed.platform, {
            userAccessToken: parsed.userAccessToken,
            accessToken: parsed.accessToken,
            activePageId: parsed.pageId,
          });
        }
      } else {
        const msg =
          parsed.reason === 'missing_config'
            ? isKu
              ? 'کلیلەکانی OAuth بۆ ئەم پلاتفۆرمە لە ئەدمین پانێڵ دانەنراون.'
              : 'OAuth keys are not configured in the Admin Panel yet.'
            : parsed.reason || (isKu ? 'بەستنەوە تەواو نەبوو' : 'Connection cancelled or failed.');
        Alert.alert(isKu ? 'ئاگاداری' : 'Notice', msg);
      }
    };

    const sub = Linking.addEventListener('url', ({ url }) => handleCallback(url));
    Linking.getInitialURL().then((u) => {
      if (u) handleCallback(u);
    });
    return () => sub.remove();
  }, [isKu, setPlatformConnection, syncMetaAccount]);

  const handleOAuthConnect = async (pl: (typeof PLATFORMS)[number]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const existing = connections?.[pl.id];
    if (existing?.connected) {
      Alert.alert(
        isKu ? 'پچڕاندنی بەستنەوە' : 'Disconnect Account',
        isKu
          ? `دڵنیایت دەتەوێت ئەکاونتی ${existing.accountName || pl.nameKu} لاببەیت؟`
          : `Disconnect ${existing.accountName || pl.nameEn}?`,
        [
          { text: isKu ? 'نەخێر' : 'Cancel', style: 'cancel' },
          {
            text: isKu ? 'بەڵێ، لایببە' : 'Disconnect',
            style: 'destructive',
            onPress: () => disconnectPlatform(pl.id),
          },
        ],
      );
      return;
    }

    try {
      setConnectingPlatform(pl.id);
      await startSocialOAuth(pl.id, user?.email);
    } catch {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'نەتوانرا پەڕەی چوونەژوورەوە بکرێتەوە' : 'Could not open OAuth login.');
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleSaveManualToken = (platform: BotPlatform) => {
    if (!manualToken.trim()) {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'تکایە Access Token بنووسە' : 'Please enter an Access Token');
      return;
    }
    const tok = manualToken.trim();
    setPlatformConnection(platform, {
      platform,
      connected: true,
      accountName: manualName.trim() || `${platform.toUpperCase()} Token`,
      accountId: manualTargetId.trim() || undefined,
      pageId: platform === 'facebook' ? manualTargetId.trim() || undefined : undefined,
      igUserId: platform === 'instagram' ? manualTargetId.trim() || undefined : undefined,
      accessToken: tok,
      userAccessToken: tok,
      connectedAt: new Date().toISOString(),
      mode: 'manual_token',
    });
    setManualOpenFor(null);
    setManualToken('');
    setManualTargetId('');
    setManualName('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (platform === 'instagram' || platform === 'facebook') {
      syncMetaAccount(platform, { userAccessToken: tok, accessToken: tok });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.gray50 }]}>
      <AppHeader title={isKu ? 'بەستنەوەی ئەکاونتەکان' : 'Connect Accounts'} />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary Banner */}
        <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.summaryBadge, { backgroundColor: `${colors.primary}20` }]}>
              <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.summaryTitle, { color: textPrimary }]}>
                {isKu
                  ? `${rules.connectedPlatforms.length} لە ٤ پلاتفۆرم بەستراوەتەوە`
                  : `${rules.connectedPlatforms.length} of 4 Platforms Connected`}
              </Text>
              <Text style={[styles.summarySub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
                {isKu
                  ? 'ئەکاونتەکانت ببەستەرەوە، پەیجە چالاکەکان دیاری بکە و ئاماری پۆست و کۆمێنت و نامەکان ببینە'
                  : 'Connect via OAuth, toggle active pages, and view live posts, comments & messages'}
              </Text>
            </View>
          </View>
        </View>

        {/* Platform Connection Cards */}
        {PLATFORMS.map((pl) => {
          const conn = connections?.[pl.id];
          const isConnected = Boolean(conn?.connected && conn?.accessToken);
          const isConnecting = connectingPlatform === pl.id;
          const isSyncing = syncingPlatform === pl.id;
          const isMeta = pl.id === 'instagram' || pl.id === 'facebook';
          const iconColor = pl.id === 'tiktok' ? (isDark ? '#F8FAFC' : '#111827') : pl.color;
          const isManualOpen = manualOpenFor === pl.id;
          const pages = (conn?.pages || []).filter((pg) =>
            pl.id === 'instagram' ? Boolean(pg.igAccount?.id) : true,
          );
          const stats = conn?.stats;
          const livePosts = livePostsByPlatform[pl.id] || [];

          return (
            <View
              key={pl.id}
              style={[
                styles.accountCard,
                {
                  backgroundColor: cardBg,
                  borderColor: isConnected ? '#10B98166' : borderCol,
                },
              ]}
            >
              <View style={[styles.accountTop, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={[styles.platformIconBox, { backgroundColor: isDark ? colors.gray200 : '#F1F5F9' }]}>
                  <Ionicons name={pl.icon} size={24} color={iconColor} />
                </View>

                <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                  <Text style={[styles.accountName, { color: textPrimary }]}>
                    {isKu ? pl.nameKu : pl.nameEn}
                  </Text>
                  <Text
                    style={[
                      styles.accountSub,
                      { color: isConnected ? '#10B981' : textSecondary, textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {isConnected
                      ? `${isKu ? 'بەستراوە:' : 'Connected:'} ${conn?.accountName || pl.nameEn}`
                      : isKu
                        ? pl.subKu
                        : pl.subEn}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleOAuthConnect(pl)}
                  disabled={isConnecting}
                  activeOpacity={0.85}
                  style={[
                    styles.connectBtn,
                    {
                      backgroundColor: isConnected ? '#10B98120' : colors.primary,
                      borderColor: isConnected ? '#10B981' : colors.primary,
                    },
                  ]}
                >
                  {isConnecting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.connectBtnText, { color: isConnected ? '#10B981' : '#FFFFFF' }]}>
                      {isConnected
                        ? isKu ? 'بەستراوە' : 'Connected'
                        : isKu ? 'بەستنەوە' : 'Connect'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Meta Pages & Stats Section when Connected */}
              {isConnected && isMeta && (
                <View style={[styles.metaDetailsBox, { borderTopColor: borderCol }]}>
                  <View style={[styles.syncRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={[styles.syncTitle, { color: textPrimary }]}>
                      {pl.id === 'instagram'
                        ? isKu ? `هەژمارەکانی ئینستاگرام (${pages.length})` : `Instagram Accounts (${pages.length})`
                        : isKu ? `پەیجەکانی فەیسبووک (${pages.length})` : `Facebook Pages (${pages.length})`}
                    </Text>
                    <TouchableOpacity
                      onPress={() => syncMetaAccount(pl.id as 'instagram' | 'facebook')}
                      disabled={isSyncing}
                      style={[styles.syncBtn, { backgroundColor: `${colors.primary}18`, flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                    >
                      {isSyncing ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <Ionicons name="refresh" size={14} color={colors.primary} />
                      )}
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.primary }}>
                        {isKu ? 'نوێکردنەوە' : 'Sync'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Live Stats Strip */}
                  {stats && (
                    <View style={[styles.statsStrip, { flexDirection: isRTL ? 'row-reverse' : 'row', backgroundColor: isDark ? colors.gray200 : '#F8FAFC' }]}>
                      <View style={styles.statCell}>
                        <Text style={[styles.statNum, { color: textPrimary }]}>{stats.postsCount.toLocaleString('en-US')}</Text>
                        <Text style={[styles.statLbl, { color: textSecondary }]}>{isKu ? 'پۆست' : 'Posts'}</Text>
                      </View>
                      <View style={styles.statCell}>
                        <Text style={[styles.statNum, { color: '#10B981' }]}>{stats.commentsCount.toLocaleString('en-US')}</Text>
                        <Text style={[styles.statLbl, { color: textSecondary }]}>{isKu ? 'کۆمێنت' : 'Comments'}</Text>
                      </View>
                      <View style={styles.statCell}>
                        <Text style={[styles.statNum, { color: '#3B82F6' }]}>{stats.messagesCount.toLocaleString('en-US')}</Text>
                        <Text style={[styles.statLbl, { color: textSecondary }]}>{isKu ? 'نامە' : 'Messages'}</Text>
                      </View>
                    </View>
                  )}

                  {/* Pages List with Active/Inactive Switch */}
                  {pages.length === 0 ? (
                    <View style={{ gap: 4 }}>
                      <Text style={{ fontSize: 12, color: textSecondary, textAlign: isRTL ? 'right' : 'left', lineHeight: 18 }}>
                        {pl.id === 'instagram'
                          ? isKu
                            ? 'هیچ هەژمارێکی Instagram Business نەدۆزرایەوە. دڵنیابە لە Meta Dashboard مۆڵەتی instagram_basic چالاکە و ئەکاونتی ئینستاگرامەکەت بەستراوەتەوە بە پەیجێکی فەیسبووکەوە.'
                            : 'No Instagram Business account found. Ensure instagram_basic is enabled in Meta Dashboard and your IG is linked to a Facebook Page.'
                          : isKu
                            ? 'هیچ پەیجێک نەدۆزرایەوە — پەنجە بنێ بە «نوێکردنەوە».'
                            : 'No pages loaded yet — tap Sync to fetch your pages.'}
                      </Text>
                      {!!syncNoticeByPlatform[pl.id] && (
                        <Text style={{ fontSize: 11, color: '#F59E0B', textAlign: isRTL ? 'right' : 'left' }}>
                          {syncNoticeByPlatform[pl.id]}
                        </Text>
                      )}
                    </View>
                  ) : (
                    pages.map((pg) => {
                      const displayTitle =
                        pl.id === 'instagram'
                          ? pg.igAccount?.username
                            ? `@${pg.igAccount.username}`
                            : pg.igAccount?.name || pg.name
                          : pg.name;
                      const displaySub =
                        pl.id === 'instagram'
                          ? `${isKu ? 'پەیجی پەیوەستکراو:' : 'Linked Page:'} ${pg.name}`
                          : pg.igAccount?.username
                            ? `IG: @${pg.igAccount.username}`
                            : isKu
                              ? 'پەیجی فەیسبووک'
                              : 'Facebook Page';
                      const avatarUrl =
                        pl.id === 'instagram'
                          ? pg.igAccount?.profilePictureUrl || pg.pictureUrl
                          : pg.pictureUrl;
                      return (
                        <View
                          key={pg.id}
                          style={[
                            styles.pageRow,
                            {
                              borderColor: pg.active ? `${colors.primary}66` : borderCol,
                              backgroundColor: isDark ? colors.gray200 : '#F8FAFC',
                              flexDirection: isRTL ? 'row-reverse' : 'row',
                            },
                          ]}
                        >
                          {avatarUrl ? (
                            <Image source={{ uri: avatarUrl }} style={styles.pageAvatar} />
                          ) : (
                            <View style={[styles.pageAvatar, { backgroundColor: `${colors.primary}20`, alignItems: 'center', justifyContent: 'center' }]}>
                              <Ionicons name={pl.id === 'instagram' ? 'logo-instagram' : 'storefront-outline'} size={16} color={colors.primary} />
                            </View>
                          )}
                          <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                            <Text style={[styles.pageName, { color: textPrimary }]} numberOfLines={1}>
                              {displayTitle}
                            </Text>
                            <Text style={[styles.pageMeta, { color: textSecondary }]} numberOfLines={1}>
                              {displaySub}
                            </Text>
                          </View>
                          <Switch
                            value={pg.active}
                            onValueChange={() => {
                              Haptics.selectionAsync().catch(() => {});
                              toggleMetaPageActive(pl.id, pg.id);
                            }}
                            trackColor={{ false: '#64748B', true: colors.primary }}
                          />
                        </View>
                      );
                    })
                  )}

                  {/* Recent Live Posts Preview */}
                  {livePosts.length > 0 && (
                    <View style={{ gap: 6, marginTop: 4 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: textSecondary, textAlign: isRTL ? 'right' : 'left' }}>
                        {isKu ? 'دواین پۆستەکانی پەیج:' : 'Recent Posts:'}
                      </Text>
                      {livePosts.slice(0, 3).map((lp) => (
                        <View
                          key={lp.id}
                          style={[
                            styles.livePostRow,
                            { backgroundColor: isDark ? colors.gray200 : '#F8FAFC', borderColor: borderCol, flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <Text style={{ flex: 1, fontSize: 12, color: textPrimary, textAlign: isRTL ? 'right' : 'left' }} numberOfLines={1}>
                            {lp.caption || (isKu ? 'پۆست بەبێ نووسین' : 'Media post')}
                          </Text>
                          <Text style={{ fontSize: 11, color: textSecondary }}>
                            {`${lp.likes} ❤️ • ${lp.comments} 💬`}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {!isConnected && (
                <TouchableOpacity
                  onPress={() => setManualOpenFor(isManualOpen ? null : pl.id)}
                  style={{ alignSelf: isRTL ? 'flex-end' : 'flex-start' }}
                >
                  <Text style={{ fontSize: 11.5, color: colors.primary, fontWeight: '600' }}>
                    {isManualOpen
                      ? isKu ? 'داخستنی تۆکنی دەستی' : 'Hide manual token'
                      : isKu ? 'یان Access Token بە دەستی دابنێ' : 'Or enter Access Token manually'}
                  </Text>
                </TouchableOpacity>
              )}

              {isManualOpen && !isConnected && (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <TextInput
                    value={manualName}
                    onChangeText={setManualName}
                    placeholder={isKu ? 'ناوی پەیج / ئەکاونت (دڵخواز)' : 'Account / Page name (optional)'}
                    placeholderTextColor={textSecondary}
                    style={[
                      styles.handleInput,
                      {
                        color: textPrimary,
                        backgroundColor: isDark ? colors.gray200 : '#F8FAFC',
                        borderColor: borderCol,
                        textAlign: isRTL ? 'right' : 'left',
                      },
                    ]}
                  />
                  {(pl.id === 'facebook' || pl.id === 'instagram') && (
                    <TextInput
                      value={manualTargetId}
                      onChangeText={setManualTargetId}
                      placeholder={pl.id === 'instagram' ? 'Instagram Business ID (igUserId)' : 'Facebook Page ID'}
                      placeholderTextColor={textSecondary}
                      style={[
                        styles.handleInput,
                        {
                          color: textPrimary,
                          backgroundColor: isDark ? colors.gray200 : '#F8FAFC',
                          borderColor: borderCol,
                          textAlign: 'left',
                        },
                      ]}
                    />
                  )}
                  <TextInput
                    value={manualToken}
                    onChangeText={setManualToken}
                    placeholder="Access Token (EAAG...)"
                    placeholderTextColor={textSecondary}
                    secureTextEntry
                    style={[
                      styles.handleInput,
                      {
                        color: textPrimary,
                        backgroundColor: isDark ? colors.gray200 : '#F8FAFC',
                        borderColor: borderCol,
                        textAlign: 'left',
                      },
                    ]}
                  />
                  <TouchableOpacity
                    onPress={() => handleSaveManualToken(pl.id)}
                    style={[styles.saveTokenBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
                      {isKu ? 'پاشەکەوتکردنی تۆکن' : 'Save Token'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}

        {/* Auto-Reply Rules Card */}
        <View style={[styles.rulesCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.rulesTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
            {isKu ? 'ڕێکخستنەکانی وەڵامدانەوەی بۆت' : 'Bot Auto-Reply Rules'}
          </Text>

          <View style={[styles.ruleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.ruleLabel, { color: textPrimary }]}>
                {isKu ? 'وەڵامی ئۆتۆماتیکی کۆمێنتەکان' : 'Auto-Reply Comments'}
              </Text>
            </View>
            <Switch
              value={rules.autoReplyComments}
              onValueChange={(val) => updateRules({ autoReplyComments: val })}
              trackColor={{ false: '#64748B', true: colors.primary }}
            />
          </View>

          <View style={[styles.ruleRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: borderCol, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.ruleLabel, { color: textPrimary }]}>
                {isKu ? 'وەڵامی ئۆتۆماتیکی نامەکان (DM)' : 'Auto-Reply Direct Messages'}
              </Text>
            </View>
            <Switch
              value={rules.autoReplyMessages}
              onValueChange={(val) => updateRules({ autoReplyMessages: val })}
              trackColor={{ false: '#64748B', true: colors.primary }}
            />
          </View>

          <View style={[styles.ruleRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: borderCol, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.ruleLabel, { color: textPrimary }]}>
                {isKu ? 'ناردنی نرخی کاڵاکان بە خۆکاری' : 'Include Product Prices'}
              </Text>
            </View>
            <Switch
              value={rules.includeProductPrices}
              onValueChange={(val) => updateRules({ includeProductPrices: val })}
              trackColor={{ false: '#64748B', true: colors.primary }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  summaryRow: {
    alignItems: 'center',
    gap: 12,
  },
  summaryBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  summarySub: {
    fontSize: 12,
    marginTop: 2,
  },
  accountCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  accountTop: {
    alignItems: 'center',
    gap: 12,
  },
  platformIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  accountSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  connectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 84,
    alignItems: 'center',
  },
  connectBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  metaDetailsBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 10,
  },
  syncRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  syncBtn: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  statsStrip: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    justifyContent: 'space-around',
  },
  statCell: {
    alignItems: 'center',
    gap: 2,
  },
  statNum: {
    fontSize: 16,
    fontWeight: '800',
  },
  statLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  pageRow: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
    gap: 10,
  },
  pageAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  pageName: {
    fontSize: 13,
    fontWeight: '700',
  },
  pageMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  livePostRow: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 8,
  },
  handleInput: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  saveTokenBtn: {
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  rulesCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 4,
  },
  rulesTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  ruleRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  ruleLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
