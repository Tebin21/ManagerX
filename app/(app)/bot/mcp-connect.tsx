import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/common/AppHeader';
import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { buildMcpUrl, syncMcpSnapshotToCloud } from '@/lib/mcp/mcpSync';
import { useRTL } from '@/lib/rtl';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { useLanguageStore } from '@/store/languageStore';
import { useMcpStore } from '@/store/mcpStore';

type AiClientTab = 'claude' | 'chatgpt' | 'gemini';

export default function BotMcpConnectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const {
    token,
    enabled,
    allowWrite,
    lastSyncedAt,
    lastSyncStats,
    ensureToken,
    regenerateToken,
    setEnabled,
    setAllowWrite,
  } = useMcpStore();

  const [activeClient, setActiveClient] = useState<AiClientTab>('claude');
  const [syncing, setSyncing] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const safeToken = ensureToken();
  const mcpUrl = buildMcpUrl(safeToken);

  const onPrimaryText =
    colors.primary.toLowerCase() === '#d4af37' || colors.primary.toLowerCase() === '#f59e0b'
      ? '#0F172A'
      : '#FFFFFF';

  const handleSyncNow = async (silent = false) => {
    setSyncing(true);
    try {
      const res = await syncMcpSnapshotToCloud();
      if (!silent) {
        if (res.ok) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          Alert.alert(
            isKu ? 'هاوکاتکردن سەرکەوتوو بوو' : 'Synced!',
            isKu
              ? 'هەموو داتاکانی فرۆش، کۆگا، قەرز و پەیجەکان بۆ MCP نوێکرانەوە.'
              : 'All store & social bot data synced to your MCP endpoint.',
          );
        } else {
          Alert.alert(isKu ? 'هەڵە' : 'Sync Failed', res.error || 'Sync error');
        }
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    handleSyncNow(true);
  }, []);

  const handleCopyUrl = async () => {
    await Clipboard.setStringAsync(mcpUrl);
    setCopiedUrl(true);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleCopyToken = async () => {
    await Clipboard.setStringAsync(safeToken);
    setCopiedToken(true);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedToken(false), 1800);
  };

  const handleRegenerate = () => {
    Alert.alert(
      isKu ? 'نوێکردنەوەی تۆکەن' : 'Regenerate Token?',
      isKu
        ? 'ئەگەر تۆکەنەکە نوێ بکەیتەوە، پێویستە لینکە نوێیەکە لە Claude / ChatGPT / Gemini دابنێیتەوە.'
        : 'Regenerating the token invalidates the previous MCP URL. Continue?',
      [
        { text: isKu ? 'پاشگەزبوونەوە' : 'Cancel', style: 'cancel' },
        {
          text: isKu ? 'نوێکردنەوە' : 'Regenerate',
          style: 'destructive',
          onPress: async () => {
            regenerateToken();
            await handleSyncNow(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          },
        },
      ],
    );
  };

  const handleToggleEnabled = async (v: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    setEnabled(v);
    setTimeout(() => handleSyncNow(true), 80);
  };

  const handleToggleWrite = async (v: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    setAllowWrite(v);
    setTimeout(() => handleSyncNow(true), 80);
  };

  const [copiedPromptIdx, setCopiedPromptIdx] = useState<number | null>(null);

  const clientGuides: Record<
    AiClientTab,
    { title: string; color: string; url: string; urlLabel: string; steps: string[] }
  > = {
    claude: {
      title: 'Claude (Web • Desktop • Mobile)',
      color: '#D97706',
      url: 'https://claude.ai/settings/connectors',
      urlLabel: 'claude.ai/settings/connectors',
      steps: isKu
        ? [
            '١. لە لینکەکەی خوارەوە بڕۆ بۆ Customize → Connectors (یان Settings → Connectors).',
            '٢. کلیک لە Add (+) بکە و Add custom connector هەڵبژێرە.',
            '٣. ناو: Froshiar — و ئەم MCP URLـەی سەرەوە دابنێ، پاشان Add بکە.',
            '٤. لە چاتی Claudeدا دەتوانیت داوای ئامار، کۆگا، قەرز، پۆست و کۆمێنتەکان بکەیت!',
          ]
        : [
            '1. Open Customize → Connectors (or Settings → Connectors) via the link below.',
            '2. Click Add (+) and select Add custom connector.',
            '3. Name it "Froshiar" and paste the MCP URL above.',
            '4. Start asking Claude about your sales, stock, debts, or social pages!',
          ],
    },
    chatgpt: {
      title: 'ChatGPT (Apps & Connectors)',
      color: '#10B981',
      url: 'https://chatgpt.com/#settings/Connectors',
      urlLabel: 'chatgpt.com/#settings/Connectors',
      steps: isKu
        ? [
            '١. لە لینکەکەی خوارەوە بڕۆ بۆ Apps & Connectors (یان Settings → Connectors).',
            '٢. کلیک لە Add (+) بکە و Add custom MCP server هەڵبژێرە.',
            '٣. ناو: Froshiar — و Server URL: لینکی MCPـەکە دابنێ.',
            '٤. لە بەشی Authentication هەڵبژێرە No authentication (چونکە تۆکەن لە ناو لینکەکەدایە) و Create بکە.',
          ]
        : [
            '1. Open Apps & Connectors (or Settings → Connectors) via the link below.',
            '2. Click Add (+) and choose Add custom MCP server.',
            '3. Name: "Froshiar" — Server URL: paste the MCP URL above.',
            '4. Choose Authentication: No authentication (token is in the URL) and click Create.',
          ],
    },
    gemini: {
      title: 'Google Gemini (Web • Mobile • Enterprise)',
      color: '#3B82F6',
      url: 'https://gemini.google.com/apps',
      urlLabel: 'gemini.google.com/apps',
      steps: isKu
        ? [
            '١. لە لینکەکەی خوارەوە بڕۆ بۆ Settings → Connected Apps (Personal Intelligence).',
            '٢. بژاردەی Add MCP Server هەڵبژێرە و MCP URLـەکەی سەرەوە دابنێ.',
            '٣. دوای بەستنەوە لە وێب، لە ئەپی مۆبایلی جێمینایش خۆکارانە چالاک دەبێت.',
            '٤. ئێستا دەتوانیت بە کوردی پرسیار لە جێمینای بکەیت دەربارەی فرۆشیار!',
          ]
        : [
            '1. Open Settings → Connected Apps (Personal Intelligence) via the link below.',
            '2. Select Add MCP Server and paste the MCP URL above.',
            '3. Once linked on web, it also works automatically in the Gemini mobile app.',
            '4. Ask Gemini anything about your Froshiar store!',
          ],
    },
  };

  const samplePrompts = isKu
    ? [
        'پوختەی فرۆشتن، کۆگا و قەرزەکانی فرۆشگاکەم بهێنە',
        'کام کاڵایانەم کەم ماوە لە کۆگا؟',
        'نامە و کۆمێنتە وەڵامنەدراوەکانی ئینستاگرام و فەیسبووکم پیشان بدە',
      ]
    : [
        'Give me a summary of my Froshiar store sales, stock, and debts',
        'Which products are running low on stock?',
        'Show my unreplied Instagram & Facebook messages and comments',
      ];

  const activeGuide = clientGuides[activeClient];

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'ربط MCP (Claude / ChatGPT / Gemini)' : isKu ? 'بەستنەوەی MCP' : 'MCP Connector'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          isTablet && contentContainerStyle,
        ]}
      >
        {/* Hero Card */}
        <LinearGradient
          colors={isDark ? ['#1E293B', '#0F172A'] : ['#1E293B', '#111827']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={styles.heroIconBox}>
                <Ionicons name="git-network-outline" size={22} color="#D4AF37" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTitle, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }, { textAlign }]}>
                  {isKu ? 'سێرڤەری فەرمی MCP' : 'Froshiar Remote MCP'}
                </Text>
                <Text style={[styles.heroSub, isKu && { fontFamily: SETTINGS_KURDISH_FONT }, { textAlign }]}>
                  Claude • ChatGPT • Google Gemini
                </Text>
              </View>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: enabled ? '#10B98128' : '#F59E0B28' }]}>
              <View style={[styles.statusDot, { backgroundColor: enabled ? '#10B981' : '#F59E0B' }]} />
              <Text style={[{ fontSize: 11.5, fontWeight: '800', color: enabled ? '#34D399' : '#FBBF24' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {enabled ? (isKu ? 'چالاکە' : 'Active') : isKu ? 'وەستاوە' : 'Paused'}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroDesc, isKu && { fontFamily: SETTINGS_KURDISH_FONT }, { textAlign }]}>
            {isKu
              ? 'لەم بەشەوە ئەپی فرۆشیار ڕاستەوخۆ دەبەستیتەوە بە Claude، ChatGPT یان Gemini بۆ ئەوەی لە چاتی خۆیانەوە هەموو زانیاری و کارەکانی فرۆشگاکەت کۆنترۆڵ بکەیت.'
              : 'Connect your Froshiar store directly to Claude, ChatGPT, or Gemini using the official Model Context Protocol (StreamableHTTP).'}
          </Text>
        </LinearGradient>

        {/* Controls Card */}
        <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
          <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'چالاککردنی دەستگەیشتنی MCP' : 'Enable MCP Access'}
              </Text>
              <Text style={[styles.cardSub, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isKu ? 'ڕێگەدان بە خوێندنەوەی داتاکان لە ڕێگەی AI' : 'Allow AI clients to read your store & social data'}
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={handleToggleEnabled}
              trackColor={{ false: colors.gray300, true: '#10B981' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.gray200 }]} />

          <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'ڕێگەدان بە پۆستکردن و وەڵامدانەوە' : 'Allow AI Write Actions'}
              </Text>
              <Text style={[styles.cardSub, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isKu ? 'وەڵامدانەوەی کۆمێنت و پۆستکردن لە ڕێگەی Claude/ChatGPT/Gemini' : 'Let connected AI reply to comments and publish posts'}
              </Text>
            </View>
            <Switch
              value={allowWrite}
              onValueChange={handleToggleWrite}
              trackColor={{ false: colors.gray300, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Connection URL & Token Card */}
        <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
          <Text style={[styles.cardTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? 'لینکی سێرڤەری MCP (بۆ Claude / ChatGPT / Gemini)' : 'MCP Server URL'}
          </Text>

          <View style={[styles.codeBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: colors.gray200 }]}>
            <Text selectable numberOfLines={2} style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>
              {mcpUrl}
            </Text>
          </View>

          <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleCopyUrl}
              style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primary }]}
            >
              <Ionicons name={copiedUrl ? 'checkmark' : 'copy-outline'} size={17} color={onPrimaryText} />
              <Text style={[styles.primaryBtnText, { color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {copiedUrl ? (isKu ? 'لینک کۆپی کرا ✓' : 'URL Copied ✓') : isKu ? 'کۆپی کردنی لینک' : 'Copy MCP URL'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleCopyToken}
              style={[styles.outlineBtn, { borderColor: colors.gray300 }]}
            >
              <Ionicons name={copiedToken ? 'checkmark' : 'key-outline'} size={16} color={colors.black} />
              <Text style={[{ fontSize: 12.5, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {copiedToken ? (isKu ? 'کۆپی کرا' : 'Copied') : isKu ? 'تۆکەن' : 'Token'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleRegenerate}
              style={[styles.outlineBtn, { borderColor: '#EF444455', backgroundColor: '#EF444412' }]}
            >
              <Ionicons name="refresh" size={16} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Sync Data Card */}
        <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
          <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'هاوکاتکردنی داتاکان بۆ MCP' : 'Sync Store & Bot Data'}
              </Text>
              <Text style={[styles.cardSub, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {lastSyncStats
                  ? isKu
                    ? `${lastSyncStats.products} کاڵا • ${lastSyncStats.sales} فرۆشتن • ${lastSyncStats.debts} قەرز • ${lastSyncStats.pages} پەیج`
                    : `${lastSyncStats.products} products • ${lastSyncStats.sales} sales • ${lastSyncStats.debts} debts • ${lastSyncStats.pages} pages`
                  : isKu
                  ? 'هێشتا هاوکات نەکراوە'
                  : 'Not synced yet'}
              </Text>
              {lastSyncedAt && (
                <Text style={{ fontSize: 11, color: '#10B981', marginTop: 3, textAlign }}>
                  {isKu ? 'دوایین نوێکردنەوە: ' : 'Last synced: '}
                  {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              )}
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={syncing}
            onPress={() => handleSyncNow(false)}
            style={[styles.primaryBtn, { backgroundColor: '#10B981', opacity: syncing ? 0.75 : 1 }]}
          >
            {syncing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
            )}
            <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {syncing
                ? isKu
                  ? 'لە هاوکاتکردندایە...'
                  : 'Syncing...'
                : isKu
                ? 'نوێکردنەوەی داتاکان بۆ MCP ئێستا'
                : 'Sync Data to MCP Now'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Platform Setup Guides */}
        <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
          <Text style={[styles.cardTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? 'چۆنیەتی بەستنەوە' : 'How to Connect'}
          </Text>

          <View style={[styles.tabsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {(['claude', 'chatgpt', 'gemini'] as AiClientTab[]).map((tab) => {
              const selected = activeClient === tab;
              const label = tab === 'claude' ? 'Claude' : tab === 'chatgpt' ? 'ChatGPT' : 'Gemini';
              return (
                <TouchableOpacity
                  key={tab}
                  activeOpacity={0.85}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setActiveClient(tab);
                  }}
                  style={[
                    styles.tabBtn,
                    {
                      backgroundColor: selected ? clientGuides[tab].color : isDark ? '#0F172A' : '#F1F5F9',
                      borderColor: selected ? clientGuides[tab].color : colors.gray200,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '800',
                      color: selected ? '#FFFFFF' : colors.black,
                    }}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.guideBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: colors.gray200 }]}>
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: activeGuide.color, textAlign }}>
              {activeGuide.title}
            </Text>
            {activeGuide.steps.map((step, idx) => (
              <Text
                key={idx}
                style={[{ fontSize: 12.5, lineHeight: 20, color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}
              >
                {step}
              </Text>
            ))}

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                Linking.openURL(activeGuide.url).catch(() => {});
              }}
              style={{
                marginTop: 6,
                flexDirection: isRTL ? 'row-reverse' : 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: `${activeGuide.color}18`,
                borderWidth: 1,
                borderColor: `${activeGuide.color}55`,
              }}
            >
              <Ionicons name="open-outline" size={16} color={activeGuide.color} />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: activeGuide.color }}>
                {activeGuide.urlLabel}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[{ fontSize: 13, fontWeight: '800', color: colors.black, textAlign, marginTop: 4 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? 'نموونەی داواکاری (کلیک بکە بۆ کۆپی):' : 'Try These Prompts (Tap to Copy):'}
          </Text>
          <View style={{ gap: 8 }}>
            {samplePrompts.map((p, idx) => (
              <TouchableOpacity
                key={idx}
                activeOpacity={0.8}
                onPress={async () => {
                  await Clipboard.setStringAsync(p);
                  setCopiedPromptIdx(idx);
                  Haptics.selectionAsync().catch(() => {});
                  setTimeout(() => setCopiedPromptIdx(null), 1500);
                }}
                style={{
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.gray200,
                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                }}
              >
                <Text style={[{ flex: 1, fontSize: 12.5, color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {p}
                </Text>
                <Ionicons
                  name={copiedPromptIdx === idx ? 'checkmark' : 'copy-outline'}
                  size={15}
                  color={copiedPromptIdx === idx ? '#10B981' : colors.primary}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: { padding: 16, gap: 14 },
  heroCard: {
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  heroIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(212, 175, 55, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 17, fontWeight: '900', color: '#FFFFFF' },
  heroSub: { fontSize: 12, color: '#D4AF37', fontWeight: '700', marginTop: 2 },
  heroDesc: { fontSize: 12.5, lineHeight: 20, color: '#CBD5E1' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  cardSub: { fontSize: 12, marginTop: 2 },
  divider: { height: 1, width: '100%' },
  codeBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  btnRow: {
    gap: 8,
    alignItems: 'center',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '800' },
  outlineBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
  },
  tabsRow: { gap: 8 },
  tabBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
});
