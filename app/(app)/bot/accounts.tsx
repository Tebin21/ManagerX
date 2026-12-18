import React, { useEffect, useState } from 'react';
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
import { parseOAuthCallbackUrl, startSocialOAuth } from '@/lib/bot/botSocialClient';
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

  const { rules, connections, setPlatformConnection, disconnectPlatform, updateRules } = useBotStore();
  const [connectingPlatform, setConnectingPlatform] = useState<BotPlatform | null>(null);
  const [manualOpenFor, setManualOpenFor] = useState<BotPlatform | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [manualTargetId, setManualTargetId] = useState('');
  const [manualName, setManualName] = useState('');

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';
  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';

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
          refreshToken: parsed.refreshToken,
          pageId: parsed.pageId,
          igUserId: parsed.igUserId,
          connectedAt: new Date().toISOString(),
          mode: 'oauth',
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        Alert.alert(
          isKu ? 'بە سەرکەوتوویی بەسترایەوە' : 'Connected',
          isKu
            ? `ئەکاونتی ${parsed.accountName || parsed.platform} بە ڕاستی بەسترایەوە بە بۆتەکەم.`
            : `${parsed.accountName || parsed.platform} is now connected.`,
        );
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
  }, [isKu, setPlatformConnection]);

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
    setPlatformConnection(platform, {
      platform,
      connected: true,
      accountName: manualName.trim() || `${platform.toUpperCase()} Token`,
      accountId: manualTargetId.trim() || undefined,
      pageId: platform === 'facebook' ? manualTargetId.trim() || undefined : undefined,
      igUserId: platform === 'instagram' ? manualTargetId.trim() || undefined : undefined,
      accessToken: manualToken.trim(),
      connectedAt: new Date().toISOString(),
      mode: 'manual_token',
    });
    setManualOpenFor(null);
    setManualToken('');
    setManualTargetId('');
    setManualName('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
                  ? 'بەستنەوەی فەرمی OAuth بۆ بڵاوکردنەوەی ڕاستەقینەی پۆست و وەڵامدانەوەی کۆمێنت و نامەکان'
                  : 'Official OAuth connection for real publishing & AI auto-replies'}
              </Text>
            </View>
          </View>
        </View>

        {/* Platform Connection Cards */}
        {PLATFORMS.map((pl) => {
          const conn = connections?.[pl.id];
          const isConnected = Boolean(conn?.connected && conn?.accessToken);
          const isConnecting = connectingPlatform === pl.id;
          const iconColor = pl.id === 'tiktok' ? (isDark ? '#F8FAFC' : '#111827') : pl.color;
          const isManualOpen = manualOpenFor === pl.id;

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
