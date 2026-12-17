import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import { BotPlatform } from '@/lib/bot/types';
import { useResponsive } from '@/hooks/useResponsive';

const PLATFORMS: {
  id: BotPlatform;
  nameKu: string;
  nameEn: string;
  subKu: string;
  subEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  placeholder: string;
}[] = [
  {
    id: 'instagram',
    nameKu: 'ئینستاگرام (Instagram)',
    nameEn: 'Instagram',
    subKu: 'پۆست، ڕیلز، وەڵامی کۆمێنت و نامە (DM)',
    subEn: 'Posts, Reels, auto-reply comments & DMs',
    icon: 'logo-instagram',
    color: '#E1306C',
    placeholder: '@your_store_ig',
  },
  {
    id: 'facebook',
    nameKu: 'فەیسبووک (Facebook)',
    nameEn: 'Facebook Page',
    subKu: 'پەیج، ڤیدیۆ، کۆمێنت و مەسنجەر',
    subEn: 'Page posts, videos, comments & Messenger',
    icon: 'logo-facebook',
    color: '#1877F2',
    placeholder: 'fb.com/yourpage',
  },
  {
    id: 'tiktok',
    nameKu: 'تیکتۆک (TikTok)',
    nameEn: 'TikTok',
    subKu: 'ڤیدیۆ و وەڵامی کۆمێنتەکان',
    subEn: 'Videos & comment replies',
    icon: 'logo-tiktok',
    color: '#111827',
    placeholder: '@your_store_tiktok',
  },
  {
    id: 'youtube',
    nameKu: 'یوتیوب (YouTube)',
    nameEn: 'YouTube',
    subKu: 'شۆرتس، ڤیدیۆ و کۆمێنتەکان',
    subEn: 'Shorts, videos & comments',
    icon: 'logo-youtube',
    color: '#FF0000',
    placeholder: '@your_channel',
  },
];

export default function BotAccountsScreen() {
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const { contentContainerStyle } = useResponsive();
  const isKu = language === 'ku';

  const { rules, togglePlatformConnection, updateRules } = useBotStore();
  const [handles, setHandles] = useState<Partial<Record<BotPlatform, string>>>({});

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';
  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';
  const pageBg = isDark ? colors.white : '#F8FAFC';

  const handleToggleAccount = (pl: (typeof PLATFORMS)[number]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const isConnected = rules.connectedPlatforms.includes(pl.id);
    if (!isConnected && !handles[pl.id]?.trim()) {
      togglePlatformConnection(pl.id);
      Alert.alert(
        isKu ? 'گرێدرا' : 'Connected',
        isKu
          ? `هەژماری ${pl.nameKu} چالاک کرا بۆ بۆتەکەم.`
          : `${pl.nameEn} is now connected to My Bot.`,
      );
      return;
    }
    togglePlatformConnection(pl.id);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: pageBg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: cardBg, borderBottomColor: borderCol }]}>
        <View style={[styles.headerInner, contentContainerStyle, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.back();
            }}
            style={[styles.iconBtn, { backgroundColor: isDark ? colors.gray200 : '#F1F5F9' }]}
          >
            <Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: textPrimary }]} numberOfLines={1}>
            {isKu ? 'بەستنەوەی ئەکاونتەکان' : 'Connect Accounts'}
          </Text>

          <View style={styles.iconBtnSpacer} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary Banner */}
        <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={[styles.summaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.summaryBadge, { backgroundColor: `${colors.primary}20` }]}>
              <Ionicons name="link" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.summaryTitle, { color: textPrimary }]}>
                {isKu
                  ? `${rules.connectedPlatforms.length} لە ٤ پلاتفۆرم گرێدراوە`
                  : `${rules.connectedPlatforms.length} of 4 Platforms Connected`}
              </Text>
              <Text style={[styles.summarySub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
                {isKu
                  ? 'ئەکاونتەکانت ببەستەرەوە بۆ بڵاوکردنەوەی پۆست و وەڵامدانەوەی ئۆتۆماتیکی'
                  : 'Connect your accounts for automated posting & AI replies'}
              </Text>
            </View>
          </View>
        </View>

        {/* Platform Connection Cards */}
        {PLATFORMS.map((pl) => {
          const isConnected = rules.connectedPlatforms.includes(pl.id);
          const iconColor = pl.id === 'tiktok' ? (isDark ? '#F8FAFC' : '#111827') : pl.color;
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
                  <Text style={[styles.accountSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
                    {isKu ? pl.subKu : pl.subEn}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleToggleAccount(pl)}
                  activeOpacity={0.85}
                  style={[
                    styles.connectBtn,
                    {
                      backgroundColor: isConnected ? '#10B98120' : colors.primary,
                      borderColor: isConnected ? '#10B981' : colors.primary,
                    },
                  ]}
                >
                  <Text style={[styles.connectBtnText, { color: isConnected ? '#10B981' : '#FFFFFF' }]}>
                    {isConnected ? (isKu ? 'گرێدراوە' : 'Connected') : (isKu ? 'بەستنەوە' : 'Connect')}
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                value={handles[pl.id] ?? ''}
                onChangeText={(val) => setHandles((prev) => ({ ...prev, [pl.id]: val }))}
                placeholder={pl.placeholder}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerInner: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnSpacer: {
    width: 40,
    height: 40,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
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
