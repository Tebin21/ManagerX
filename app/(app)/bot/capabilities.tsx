import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useAppTheme } from '@/contexts/ThemeContext';
import { useLanguageStore } from '@/store/languageStore';
import { useResponsive } from '@/hooks/useResponsive';
import { BotPlatform } from '@/lib/bot/types';
import { useBotStore } from '@/store/botStore';

type CapFilter = 'all' | BotPlatform;

interface PlatformCapability {
  id: BotPlatform;
  nameKu: string;
  nameAr: string;
  nameEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  badgeKu: string;
  badgeAr: string;
  badgeEn: string;
  itemsKu: { title: string; desc: string; icon: keyof typeof Ionicons.glyphMap }[];
  itemsAr: { title: string; desc: string; icon: keyof typeof Ionicons.glyphMap }[];
  itemsEn: { title: string; desc: string; icon: keyof typeof Ionicons.glyphMap }[];
}

const CAPABILITIES: PlatformCapability[] = [
  {
    id: 'instagram',
    nameKu: 'ئینستاگرام (Instagram)',
    nameAr: 'إنستغرام (Instagram)',
    nameEn: 'Instagram',
    icon: 'logo-instagram',
    color: '#E1306C',
    badgeKu: 'پۆست • ڕیلز • DM • کۆمێنت',
    badgeAr: 'منشورات • ريلز • رسائل • تعليقات',
    badgeEn: 'Posts • Reels • DMs • Comments',
    itemsKu: [
      { title: 'بڵاوکردنەوەی پۆست و ڕیلز', desc: 'پۆستکردنی وێنە، کارۆسێل و ڕیلز بە کاپشن و هاشتاگی AI.', icon: 'images-outline' },
      { title: 'خشتەدانانی کاتی بڵاوکردنەوە', desc: 'دیاریکردنی ڕۆژ و کاتژمێر بۆ بڵاوکردنەوەی ئۆتۆماتیکی.', icon: 'calendar-outline' },
      { title: 'وەڵامدانەوەی ئۆتۆماتیکی کۆمێنت', desc: 'وەڵامی خێرا و زیرەک بۆ کۆمێنتەکان بە کوردی، عەرەبی و ئینگلیزی.', icon: 'chatbubble-ellipses-outline' },
      { title: 'وەڵامدانەوەی نامەکان (DM)', desc: 'وەڵامدانەوەی پرسیاری کڕیاران و ناردنی نرخی کاڵاکان بە خۆکاری.', icon: 'paper-plane-outline' },
    ],
    itemsAr: [
      { title: 'نشر المنشورات والريلز', desc: 'نشر الصور والكاروسيل والريلز مع وصف وهاشتاغات بالذكاء الاصطناعي.', icon: 'images-outline' },
      { title: 'جدولة النشر التلقائي', desc: 'تحديد اليوم والوقت للنشر التلقائي في أفضل الأوقات.', icon: 'calendar-outline' },
      { title: 'الرد التلقائي على التعليقات', desc: 'ردود ذكية وفورية بالكردية والعربية والإنجليزية.', icon: 'chatbubble-ellipses-outline' },
      { title: 'الرد على الرسائل (DM)', desc: 'الإجابة على استفسارات العملاء وإرسال أسعار المنتجات تلقائياً.', icon: 'paper-plane-outline' },
    ],
    itemsEn: [
      { title: 'Publish Posts & Reels', desc: 'Post images, carousels, and Reels with AI-generated captions and hashtags.', icon: 'images-outline' },
      { title: 'Smart Scheduling', desc: 'Schedule posts for specific dates and peak engagement hours.', icon: 'calendar-outline' },
      { title: 'Auto-Reply Comments', desc: 'Instant AI replies in Kurdish, Arabic, and English.', icon: 'chatbubble-ellipses-outline' },
      { title: 'Auto-Reply DMs & Prices', desc: 'Answer customer inquiries and share product prices automatically.', icon: 'paper-plane-outline' },
    ],
  },
  {
    id: 'facebook',
    nameKu: 'فەیسبووک (Facebook)',
    nameAr: 'فيسبوك (Facebook)',
    nameEn: 'Facebook Page',
    icon: 'logo-facebook',
    color: '#1877F2',
    badgeKu: 'پەیج • مەسنجەر • کۆمێنت',
    badgeAr: 'صفحة • ماسنجر • تعليقات',
    badgeEn: 'Page • Messenger • Comments',
    itemsKu: [
      { title: 'بەڕێوەبردنی پۆستی پەیج', desc: 'بڵاوکردنەوەی وێنە، ڤیدیۆ و نووسینی ڕیکلامی بۆ پەیجەکەت.', icon: 'newspaper-outline' },
      { title: 'وەڵامدانەوەی کۆمێنتەکان', desc: 'دۆزینەوەی پرسیارەکان لە کۆمێنت و وەڵامدانەوەیان بە شێوازی فرۆشتن.', icon: 'chatbubbles-outline' },
      { title: 'وەڵامدانەوەی مەسنجەر', desc: 'پەیوەندیکردن لەگەڵ کڕیاران لە Messenger و ڕوونکردنەوەی نرخ و گەیاندن.', icon: 'chatbox-ellipses-outline' },
      { title: 'ڕاپۆرتی کارلێکی پەیج', desc: 'کۆکردنەوەی ئاماری کۆمێنت و نامە وەڵامدراوەکان.', icon: 'bar-chart-outline' },
    ],
    itemsAr: [
      { title: 'إدارة منشورات الصفحة', desc: 'نشر الصور والفيديوهات والمحتوى التسويقي على صفحتك.', icon: 'newspaper-outline' },
      { title: 'الرد على تعليقات الصفحة', desc: 'التعرف على الأسئلة في التعليقات والرد عليها بأسلوب احترافي.', icon: 'chatbubbles-outline' },
      { title: 'ردود ماسنجر التلقائية', desc: 'التواصل مع العملاء في Messenger وتوضيح الأسعار والتوصيل.', icon: 'chatbox-ellipses-outline' },
      { title: 'تقارير تفاعل الصفحة', desc: 'متابعة إحصائيات الردود على التعليقات والرسائل.', icon: 'bar-chart-outline' },
    ],
    itemsEn: [
      { title: 'Page Post Publishing', desc: 'Publish photos, videos, and promotional posts to your Facebook Page.', icon: 'newspaper-outline' },
      { title: 'Comment Automation', desc: 'Detect customer questions in comments and reply with sales-ready answers.', icon: 'chatbubbles-outline' },
      { title: 'Messenger Auto-Reply', desc: 'Respond to Messenger DMs with pricing and delivery details.', icon: 'chatbox-ellipses-outline' },
      { title: 'Page Engagement Reports', desc: 'Track replied comments, DMs, and post performance.', icon: 'bar-chart-outline' },
    ],
  },
  {
    id: 'tiktok',
    nameKu: 'تیکتۆک (TikTok)',
    nameAr: 'تيك توك (TikTok)',
    nameEn: 'TikTok',
    icon: 'logo-tiktok',
    color: '#111827',
    badgeKu: 'ڤیدیۆ • کاپشن • کۆمێنت',
    badgeAr: 'فيديو • وصف • تعليقات',
    badgeEn: 'Videos • Captions • Comments',
    itemsKu: [
      { title: 'بڵاوکردنەوە و خشتەدانانی ڤیدیۆ', desc: 'ئامادەکردن و بڵاوکردنەوەی ڤیدیۆی کورت بە کاپشنی سەرنجڕاکێش.', icon: 'videocam-outline' },
      { title: 'هاشتاگ و ترێندەکان بە AI', desc: 'پێشنیارکردنی باشترین هاشتاگ بۆ زیادکردنی بینەر (FYP).', icon: 'pricetag-outline' },
      { title: 'وەڵامدانەوەی کۆمێنتی ڤیدیۆ', desc: 'وەڵامدانەوەی خێرای کۆمێنتەکان بۆ بەرزکردنەوەی ئەکتیڤی.', icon: 'chatbubble-outline' },
    ],
    itemsAr: [
      { title: 'نشر وجدولة الفيديوهات', desc: 'تجهيز ونشر المقاطع القصيرة مع وصف جذاب.', icon: 'videocam-outline' },
      { title: 'هاشتاغات الترند بالذكاء الاصطناعي', desc: 'اقتراح أفضل الهاشتاغات لزيادة المشاهدات.', icon: 'pricetag-outline' },
      { title: 'الرد على تعليقات الفيديو', desc: 'ردود سريعة على التعليقات لرفع التفاعل.', icon: 'chatbubble-outline' },
    ],
    itemsEn: [
      { title: 'Video Publishing & Scheduling', desc: 'Prepare and schedule short-form videos with engaging captions.', icon: 'videocam-outline' },
      { title: 'AI Trend Hashtags', desc: 'Generate relevant hashtags to boost organic reach.', icon: 'pricetag-outline' },
      { title: 'Video Comment Replies', desc: 'Reply to viewer comments quickly to increase engagement.', icon: 'chatbubble-outline' },
    ],
  },
  {
    id: 'youtube',
    nameKu: 'یوتیوب (YouTube)',
    nameAr: 'يوتيوب (YouTube)',
    nameEn: 'YouTube',
    icon: 'logo-youtube',
    color: '#FF0000',
    badgeKu: 'Shorts • ڤیدیۆ • کۆمێنت',
    badgeAr: 'شورتس • فيديو • تعليقات',
    badgeEn: 'Shorts • Videos • Comments',
    itemsKu: [
      { title: 'بڵاوکردنەوەی YouTube Shorts', desc: 'ناردنی ڤیدیۆی کورت و ئاسایی بۆ کەناڵەکەت بە ناونیشانی AI.', icon: 'play-circle-outline' },
      { title: 'ناونیشان و وەسفی SEO', desc: 'نووسینی وەسف و کلیلە وشە بۆ دۆزینەوەی ئاسان لە گەڕاندا.', icon: 'search-outline' },
      { title: 'وەڵامدانەوەی کۆمێنتی کەناڵ', desc: 'وەڵامدانەوەی پرسیاری بینەران لەسەر ڤیدیۆکان.', icon: 'chatbox-outline' },
    ],
    itemsAr: [
      { title: 'نشر YouTube Shorts', desc: 'نشر الفيديوهات القصيرة والعادية مع عناوين ذكية.', icon: 'play-circle-outline' },
      { title: 'عناوين ووصف SEO', desc: 'كتابة وصف وكلمات مفتاحية لزيادة الظهور في البحث.', icon: 'search-outline' },
      { title: 'الرد على تعليقات القناة', desc: 'الرد التلقائي على أسئلة المشاهدين.', icon: 'chatbox-outline' },
    ],
    itemsEn: [
      { title: 'Publish YouTube Shorts', desc: 'Upload Shorts and regular videos with AI-crafted titles.', icon: 'play-circle-outline' },
      { title: 'SEO Titles & Descriptions', desc: 'Optimize descriptions and keywords for better search discovery.', icon: 'search-outline' },
      { title: 'Channel Comment Replies', desc: 'Automatically respond to viewer comments on your videos.', icon: 'chatbox-outline' },
    ],
  },
];

const FILTER_TABS: {
  id: CapFilter;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  { id: 'all', icon: 'apps', color: '#D4AF37' },
  { id: 'instagram', icon: 'logo-instagram', color: '#E1306C' },
  { id: 'facebook', icon: 'logo-facebook', color: '#1877F2' },
  { id: 'tiktok', icon: 'logo-tiktok', color: '#111827' },
  { id: 'youtube', icon: 'logo-youtube', color: '#FF0000' },
];

export default function BotCapabilitiesScreen() {
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const { isRTL, language } = useLanguageStore();
  const { width: windowWidth } = useWindowDimensions();
  const { isTablet, contentContainerStyle } = useResponsive();
  const { rules } = useBotStore();

  const isKu = language === 'ku';
  const isAr = language === 'ar';

  const [filter, setFilter] = useState<CapFilter>('all');

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#64748B';
  const cardBg = isDark ? colors.gray100 : '#FFFFFF';
  const borderCol = isDark ? colors.gray200 : '#E2E8F0';
  const pageBg = isDark ? colors.white : '#F8FAFC';

  const navMaxWidth = isTablet ? Math.min(windowWidth - 32, 680) : windowWidth - 32;
  const catGap = isTablet ? 12 : 10;
  const rawBtnSize = Math.floor((navMaxWidth - catGap * 4) / 5);
  const catBtnSize = Math.max(44, Math.min(isTablet ? 64 : 56, rawBtnSize));

  const visibleCapabilities = useMemo(() => {
    if (filter === 'all') return CAPABILITIES;
    return CAPABILITIES.filter((c) => c.id === filter);
  }, [filter]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: pageBg }]} edges={['top']}>
      {/* Responsive Header */}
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

          <Text style={[styles.headerTitle, { color: textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
            {isAr ? 'صلاحيات وقدرات البوت' : isKu ? 'دەسەڵات و تواناکانی بۆت' : 'Bot Capabilities'}
          </Text>

          <View style={styles.iconBtnSpacer} />
        </View>
      </View>

      {/* Responsive 5-Icon Platform Filter Bar */}
      <View style={[styles.filterWrap, contentContainerStyle]}>
        <View style={[styles.filterBar, { gap: catGap, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            const iconCol = active
              ? '#FFFFFF'
              : tab.id === 'tiktok'
                ? isDark
                  ? '#F8FAFC'
                  : '#111827'
                : tab.color;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilter(tab.id);
                }}
                activeOpacity={0.85}
                style={[
                  styles.filterBtn,
                  {
                    width: catBtnSize,
                    height: catBtnSize,
                    backgroundColor: active ? colors.primary : cardBg,
                    borderColor: active ? colors.primary : borderCol,
                  },
                ]}
              >
                <Ionicons name={tab.icon} size={Math.round(catBtnSize * 0.42)} color={iconCol} />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
        showsVerticalScrollIndicator={false}
      >
        {/* Overview Hero Card */}
        <View style={[styles.overviewCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={[styles.overviewRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.overviewIcon, { backgroundColor: `${colors.primary}20` }]}>
              <Ionicons name="shield-checkmark" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.overviewTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
                {isAr
                  ? 'ما الذي يمكن للبوت فعله نيابةً عنك؟'
                  : isKu
                    ? 'بۆتەکەم چ دەسەڵاتێکی هەیە؟'
                    : 'What can My Bot do for you?'}
              </Text>
              <Text style={[styles.overviewSub, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
                {isAr
                  ? 'يعمل البوت بنظام الأدوات الذكية (MCP) لنشر المحتوى وجدولته والرد التلقائي على التعليقات والرسائل في جميع المنصات.'
                  : isKu
                    ? 'بۆتەکەم بە سیستەمی زیرەکی (MCP) کار دەکات بۆ بڵاوکردنەوە، خشتەدانان، و وەڵامدانەوەی ئۆتۆماتیکی کۆمێنت و نامەکان لە هەموو پلاتفۆرمەکان.'
                    : 'Powered by MCP-style AI tools to publish, schedule, and auto-reply to comments and DMs across every connected platform.'}
              </Text>
            </View>
          </View>
        </View>

        {/* Platform Cards */}
        {visibleCapabilities.map((pl) => {
          const isConnected = rules.connectedPlatforms.includes(pl.id);
          const iconCol = pl.id === 'tiktok' ? (isDark ? '#F8FAFC' : '#111827') : pl.color;
          const items = isAr ? pl.itemsAr : isKu ? pl.itemsKu : pl.itemsEn;
          const title = isAr ? pl.nameAr : isKu ? pl.nameKu : pl.nameEn;
          const badge = isAr ? pl.badgeAr : isKu ? pl.badgeKu : pl.badgeEn;

          return (
            <View key={pl.id} style={[styles.platformCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <View style={[styles.platformHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={[styles.platformIconBox, { backgroundColor: isDark ? colors.gray200 : '#F1F5F9' }]}>
                  <Ionicons name={pl.icon} size={22} color={iconCol} />
                </View>

                <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                  <Text style={[styles.platformTitle, { color: textPrimary }]}>{title}</Text>
                  <Text style={[styles.platformBadgeText, { color: textSecondary }]}>{badge}</Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: isConnected ? '#10B98120' : isDark ? colors.gray200 : '#F1F5F9' },
                  ]}
                >
                  <Text style={[styles.statusPillText, { color: isConnected ? '#10B981' : textSecondary }]}>
                    {isConnected
                      ? (isAr ? 'مرتبط' : isKu ? 'گرێدراوە' : 'Connected')
                      : (isAr ? 'متاح' : isKu ? 'ئامادەیە' : 'Ready')}
                  </Text>
                </View>
              </View>

              <View style={styles.itemsList}>
                {items.map((item, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.capItemRow,
                      {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: borderCol,
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
                    <View style={[styles.capItemIcon, { backgroundColor: `${colors.primary}15` }]}>
                      <Ionicons name={item.icon} size={17} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                      <Text style={[styles.capItemTitle, { color: textPrimary, textAlign: isRTL ? 'right' : 'left' }]}>
                        {item.title}
                      </Text>
                      <Text style={[styles.capItemDesc, { color: textSecondary, textAlign: isRTL ? 'right' : 'left' }]}>
                        {item.desc}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        {/* Quick Actions */}
        <View style={[styles.ctaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push('/(app)/bot/accounts' as never);
            }}
            activeOpacity={0.85}
            style={[styles.ctaBtn, { backgroundColor: cardBg, borderColor: borderCol }]}
          >
            <Ionicons name="link-outline" size={18} color={colors.primary} />
            <Text style={[styles.ctaBtnText, { color: textPrimary }]} numberOfLines={1}>
              {isAr ? 'ربط الحسابات' : isKu ? 'بەستنەوەی ئەکاونتەکان' : 'Connect Accounts'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push('/(app)/bot/ai-assistant' as never);
            }}
            activeOpacity={0.85}
            style={[styles.ctaBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
            <Text style={[styles.ctaBtnText, { color: '#FFFFFF' }]} numberOfLines={1}>
              {isAr ? 'تشغيل الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد' : 'Open AI Bot'}
            </Text>
          </TouchableOpacity>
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
  filterWrap: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  filterBar: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtn: {
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  overviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
  },
  overviewRow: {
    alignItems: 'flex-start',
    gap: 12,
  },
  overviewIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  overviewSub: {
    fontSize: 12.5,
    lineHeight: 19,
    marginTop: 4,
  },
  platformCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  platformHeader: {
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
  platformTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  platformBadgeText: {
    fontSize: 11.5,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  itemsList: {
    marginTop: 2,
  },
  capItemRow: {
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 10,
  },
  capItemIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  capItemTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  capItemDesc: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  ctaRow: {
    gap: 10,
    marginTop: 4,
  },
  ctaBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
