import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { TopUpModal } from '@/components/sponsor/TopUpModal';
import { CityPickerModal, getCityLabel } from '@/components/sponsor/CityPickerModal';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useBusinessStore } from '@/store/businessStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { calculateSponsorFee, submitSponsorCampaign } from '@/lib/sponsor/sponsorService';
import type { SponsorObjective, SponsorPlatform } from '@/lib/sponsor/types';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

const PLATFORMS: Array<{
  id: SponsorPlatform;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  isCombo?: boolean;
}> = [
  { id: 'tiktok', icon: 'logo-tiktok', color: '#EC4899' },
  { id: 'instagram', icon: 'logo-instagram', color: '#E1306C' },
  { id: 'facebook_instagram', icon: 'logo-facebook', color: '#8B5CF6', isCombo: true },
  { id: 'facebook', icon: 'logo-facebook', color: '#1877F2' },
  { id: 'youtube', icon: 'logo-youtube', color: '#EF4444' },
];

const MIN_BUDGET_USD = 5;
const MAX_BUDGET_USD = 150;
const MIN_DURATION_DAYS = 1;
const MAX_DURATION_DAYS = 40;

export default function NewSponsorCampaignScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const businessName = useBusinessStore((s) => s.name);
  const { settings, wallet } = useSponsorStore();

  const [platform, setPlatform] = useState<SponsorPlatform>('tiktok');
  const [objective, setObjective] = useState<SponsorObjective>('views');
  const [postUrl, setPostUrl] = useState('');
  const [sparkCode, setSparkCode] = useState('');
  const [selectedCities, setSelectedCities] = useState<string[]>(['erbil']);
  const [minAgeText, setMinAgeText] = useState('18');
  const [maxAgeText, setMaxAgeText] = useState('45');

  const clampAges = (rawMin: string, rawMax: string) => {
    const parsedMin = parseInt(rawMin, 10);
    const parsedMax = parseInt(rawMax, 10);
    const safeMax = Math.max(18, Math.min(70, Number.isFinite(parsedMax) ? parsedMax : 45));
    const safeMin = Math.max(18, Math.min(safeMax, Number.isFinite(parsedMin) ? parsedMin : 18));
    return { safeMin, safeMax };
  };

  const adjustAge = (which: 'min' | 'max', delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const { safeMin, safeMax } = clampAges(minAgeText, maxAgeText);
    if (which === 'min') {
      const next = Math.max(18, Math.min(safeMax, safeMin + delta));
      setMinAgeText(String(next));
    } else {
      const next = Math.max(safeMin, Math.min(70, safeMax + delta));
      setMaxAgeText(String(next));
    }
  };
  const [gender, setGender] = useState<'all' | 'male' | 'female'>('all');
  const [budgetText, setBudgetText] = useState('25');
  const [durationDays, setDurationDays] = useState(5);

  const adjustBudget = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const cur = parseInt(budgetText, 10) || MIN_BUDGET_USD;
    const next = Math.max(MIN_BUDGET_USD, Math.min(MAX_BUDGET_USD, cur + delta));
    setBudgetText(String(next));
  };

  const adjustDuration = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setDurationDays((prev) => Math.max(MIN_DURATION_DAYS, Math.min(MAX_DURATION_DAYS, prev + delta)));
  };
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);

  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const budgetUSD = Math.max(0, parseFloat(budgetText) || 0);
  const feeUSD = useMemo(() => calculateSponsorFee(budgetUSD, settings), [budgetUSD, settings]);
  const totalUSD = Number((budgetUSD + feeUSD).toFixed(2));
  const totalIQD = Math.round(totalUSD * rate);
  const balanceIQD = wallet.balanceIQD ?? Math.round(wallet.balanceUSD * rate);
  const hasEnoughBalance = balanceIQD >= totalIQD;

  const objectivesByPlatform = useMemo<
    Record<
      SponsorPlatform,
      Array<{ id: SponsorObjective; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }>
    >
  >(
    () => ({
      tiktok: [
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'eye-outline', color: '#EC4899' },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'کارلێک' : 'Engage', icon: 'heart-outline', color: '#F43F5E' },
        { id: 'followers', label: isAr ? 'متابعين' : isKu ? 'فۆڵۆو' : 'Followers', icon: 'person-add-outline', color: '#8B5CF6' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981' },
        { id: 'traffic', label: isAr ? 'زيارات' : isKu ? 'سەردان' : 'Traffic', icon: 'link-outline', color: '#3B82F6' },
        { id: 'leads', label: isAr ? 'عملاء' : isKu ? 'کڕیار' : 'Leads', icon: 'document-text-outline', color: '#F59E0B' },
      ],
      instagram: [
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'play-circle-outline', color: '#E1306C' },
        { id: 'reach', label: isAr ? 'وصول' : isKu ? 'گەیشتن' : 'Reach', icon: 'megaphone-outline', color: '#8B5CF6' },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'کارلێک' : 'Engage', icon: 'heart-outline', color: '#F43F5E' },
        { id: 'followers', label: isAr ? 'متابعين' : isKu ? 'فۆڵۆو' : 'Followers', icon: 'person-add-outline', color: '#EC4899' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981' },
        { id: 'traffic', label: isAr ? 'زيارات' : isKu ? 'سەردان' : 'Traffic', icon: 'link-outline', color: '#3B82F6' },
        { id: 'leads', label: isAr ? 'عملاء' : isKu ? 'کڕیار' : 'Leads', icon: 'document-text-outline', color: '#F59E0B' },
        { id: 'sales', label: isAr ? 'مبيعات' : isKu ? 'فرۆشتن' : 'Sales', icon: 'bag-check-outline', color: '#22C55E' },
      ],
      facebook_instagram: [
        { id: 'reach', label: isAr ? 'وصول' : isKu ? 'گەیشتن' : 'Reach', icon: 'megaphone-outline', color: '#8B5CF6' },
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'eye-outline', color: '#EC4899' },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'کارلێک' : 'Engage', icon: 'thumbs-up-outline', color: '#1877F2' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981' },
        { id: 'traffic', label: isAr ? 'زيارات' : isKu ? 'سەردان' : 'Traffic', icon: 'link-outline', color: '#3B82F6' },
        { id: 'leads', label: isAr ? 'عملاء' : isKu ? 'کڕیار' : 'Leads', icon: 'document-text-outline', color: '#F59E0B' },
        { id: 'followers', label: isAr ? 'متابعين' : isKu ? 'فۆڵۆو' : 'Followers', icon: 'person-add-outline', color: '#E1306C' },
        { id: 'sales', label: isAr ? 'مبيعات' : isKu ? 'فرۆشتن' : 'Sales', icon: 'bag-check-outline', color: '#22C55E' },
      ],
      facebook: [
        { id: 'reach', label: isAr ? 'وصول' : isKu ? 'گەیشتن' : 'Reach', icon: 'megaphone-outline', color: '#1877F2' },
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'eye-outline', color: '#6366F1' },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'کارلێک' : 'Engage', icon: 'thumbs-up-outline', color: '#3B82F6' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981' },
        { id: 'traffic', label: isAr ? 'زيارات' : isKu ? 'سەردان' : 'Traffic', icon: 'link-outline', color: '#0EA5E9' },
        { id: 'leads', label: isAr ? 'عملاء' : isKu ? 'کڕیار' : 'Leads', icon: 'document-text-outline', color: '#F59E0B' },
        { id: 'followers', label: isAr ? 'متابعين' : isKu ? 'فۆڵۆو' : 'Followers', icon: 'person-add-outline', color: '#8B5CF6' },
        { id: 'sales', label: isAr ? 'مبيعات' : isKu ? 'فرۆشتن' : 'Sales', icon: 'bag-check-outline', color: '#22C55E' },
      ],
      youtube: [
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'play-circle-outline', color: '#EF4444' },
        { id: 'reach', label: isAr ? 'وصول' : isKu ? 'گەیشتن' : 'Reach', icon: 'megaphone-outline', color: '#F97316' },
        { id: 'subscribers', label: isAr ? 'مشتركين' : isKu ? 'سەبسکرایب' : 'Subs', icon: 'person-add-outline', color: '#EC4899' },
        { id: 'traffic', label: isAr ? 'زيارات' : isKu ? 'سەردان' : 'Traffic', icon: 'link-outline', color: '#3B82F6' },
      ],
    }),
    [isAr, isKu]
  );

  const objectives = objectivesByPlatform[platform];

  const handleSelectPlatform = (nextPlatform: SponsorPlatform) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPlatform(nextPlatform);
    const list = objectivesByPlatform[nextPlatform];
    if (!list.some((o) => o.id === objective)) {
      setObjective(list[0].id);
    }
  };

  const selectedCitiesSummary = useMemo(
    () => selectedCities.map((id) => getCityLabel(id, lang)).join('، '),
    [selectedCities, lang]
  );

  const handleSubmit = async () => {
    if (!user?.email) {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'تکایە سەرەتا بچۆ ژوورەوە.' : 'Please sign in first.');
      return;
    }
    if (!postUrl.trim() || !postUrl.trim().startsWith('http')) {
      Alert.alert(
        isKu ? 'لینک پێویستە' : 'Link Required',
        isKu ? 'تکایە لینکی تەواوی پۆست یان ڤیدیۆکە بنووسە (بە https دەست پێ بکات).' : 'Please enter a valid post or video URL.'
      );
      return;
    }
    if (budgetUSD < MIN_BUDGET_USD || budgetUSD > MAX_BUDGET_USD) {
      Alert.alert(
        isKu ? 'بودجە نادروستە' : 'Invalid Budget',
        isKu
          ? `بودجە دەبێت لە نێوان $${MIN_BUDGET_USD} تا $${MAX_BUDGET_USD} بێت.`
          : `Budget must be between $${MIN_BUDGET_USD} and $${MAX_BUDGET_USD}.`
      );
      return;
    }
    if (!hasEnoughBalance) {
      Alert.alert(
        isKu ? 'باڵانس بەش ناکات' : 'Insufficient Balance',
        isKu ? 'تکایە سەرەتا باڵانس بخەرە سەر ئەکاونتەکەت.' : 'Please top up your balance first.',
        [
          { text: isKu ? 'سەرخستنی باڵانس' : 'Top Up', onPress: () => setTopUpOpen(true) },
          { text: isKu ? 'داخستن' : 'Close', style: 'cancel' },
        ]
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitSponsorCampaign({
        email: user.email,
        businessName: businessName || '',
        platform,
        objective,
        postUrl: postUrl.trim(),
        sparkCode: sparkCode.trim(),
        targetCities: selectedCities,
        ageRange: (() => {
          const { safeMin, safeMax } = clampAges(minAgeText, maxAgeText);
          return `${safeMin} - ${safeMax}`;
        })(),
        gender,
        notes: notes.trim(),
        budgetUSD,
        feeUSD,
        exchangeRateIQD: rate,
        durationDays,
      });
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
      Alert.alert(
        isKu ? 'کەمپەین نێردرا' : 'Campaign Submitted',
        isKu ? 'کەمپەینەکەت نێردرا و پارەکە لە باڵانس بڕدرا.' : 'Your campaign has been submitted for review.',
        [{ text: isKu ? 'باشە' : 'OK', onPress: () => router.replace('/(app)/sponsor/history' as never) }]
      );
    } catch (err: any) {
      const msg = err?.message === 'INSUFFICIENT_BALANCE'
        ? (isKu ? 'باڵانسی ئەکاونتەکەت بەش ناکات.' : 'Insufficient wallet balance.')
        : (isKu ? 'نەتوانرا کەمپەین بنێردرێت.' : 'Could not submit campaign.');
      Alert.alert(isKu ? 'هەڵە' : 'Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'إنشاء إعلان جديد' : isKu ? 'دروستکردنی سپۆنسەر' : 'New Sponsor Ad'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}>
        {/* Platform Selector */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'اختر المنصة' : isKu ? 'پلاتفۆرم هەڵبژێرە' : 'Select Platform'}
          </Text>
          <View style={[styles.platformRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {PLATFORMS.map((p) => {
              const active = platform === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  activeOpacity={0.8}
                  onPress={() => handleSelectPlatform(p.id)}
                  style={[
                    styles.platformIconBtn,
                    p.isCombo && { flex: 1.5 },
                    {
                      backgroundColor: active ? `${p.color}22` : (isDark ? '#1E293B' : '#F8FAFC'),
                      borderColor: active ? p.color : (isDark ? '#334155' : '#E2E8F0'),
                    },
                  ]}
                >
                  {p.isCombo ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Ionicons name="logo-facebook" size={20} color="#1877F2" />
                      <Text style={{ fontSize: 12, fontWeight: '900', color: active ? '#8B5CF6' : colors.gray400 }}>
                        &
                      </Text>
                      <Ionicons name="logo-instagram" size={20} color="#E1306C" />
                    </View>
                  ) : (
                    <Ionicons name={p.icon} size={22} color={p.color} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.secTitle, { color: colors.black, textAlign, marginTop: 16 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'هدف الإعلان' : isKu ? 'ئامانجی سپۆنسەر' : 'Campaign Objective'}
          </Text>
          <View style={[styles.objectiveGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {objectives.map((o) => {
              const active = objective === o.id;
              return (
                <TouchableOpacity
                  key={o.id}
                  activeOpacity={0.82}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setObjective(o.id);
                  }}
                  style={[
                    styles.objectiveSquare,
                    {
                      backgroundColor: active ? `${o.color}1C` : (isDark ? '#1E293B' : '#F8FAFC'),
                      borderColor: active ? o.color : (isDark ? '#334155' : '#E2E8F0'),
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.objectiveIconCircle,
                      { backgroundColor: active ? `${o.color}2C` : (isDark ? '#0F172A' : '#E2E8F0') },
                    ]}
                  >
                    <Ionicons name={o.icon} size={18} color={active ? o.color : colors.gray500} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      { fontSize: 11, fontWeight: '700', color: active ? colors.black : colors.gray500, textAlign: 'center' },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                    ]}
                  >
                    {o.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </PremiumCard>

        {/* Post Link & Spark Code */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'رابط المنشور أو الفيديو' : isKu ? 'لینکی پۆست یان ڤیدیۆ' : 'Post or Video Link'}
          </Text>
          <TextInput
            value={postUrl}
            onChangeText={setPostUrl}
            placeholder={
              platform === 'tiktok'
                ? 'https://www.tiktok.com/@...'
                : platform === 'youtube'
                  ? 'https://www.youtube.com/...'
                  : platform === 'facebook'
                    ? 'https://www.facebook.com/...'
                    : 'https://www.instagram.com/...'
            }
            placeholderTextColor={colors.gray400}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[
              styles.input,
              {
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                color: colors.black,
                textAlign: 'left',
                writingDirection: 'ltr',
              },
            ]}
          />

          {platform === 'tiktok' && (
            <>
              <Text
                style={[
                  styles.secTitle,
                  { color: colors.gray500, textAlign, marginTop: 12, fontSize: 12 },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              >
                {isAr
                  ? 'كود Spark Ad · اختياري'
                  : isKu
                    ? 'کۆدی Spark Ad · ئارەزوومەندانە'
                    : 'Spark Ad Code (Optional)'}
              </Text>
              <TextInput
                value={sparkCode}
                onChangeText={setSparkCode}
                placeholder="#..."
                placeholderTextColor={colors.gray400}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    color: colors.black,
                    textAlign: 'left',
                    writingDirection: 'ltr',
                  },
                ]}
              />
            </>
          )}
        </PremiumCard>

        {/* Targeting */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'المدن المستهدفة' : isKu ? 'شارەکان' : 'Target Cities'}
          </Text>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setCityPickerOpen(true)}
            style={[
              styles.citySelectorBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={[styles.citySelectorIcon, { backgroundColor: `${colors.primary}20` }]}>
              <Ionicons name="location" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={[
                  { fontSize: 13.5, fontWeight: '700', color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {selectedCitiesSummary}
              </Text>
              <Text
                style={[
                  { fontSize: 11.5, color: colors.gray500, textAlign, marginTop: 2 },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              >
                {isKu ? 'گەڕان و دیاریکردن لەسەر نەخشە' : 'Search or pick on map'}
              </Text>
            </View>
            <View style={[styles.cityCountPill, { backgroundColor: `${colors.primary}20` }]}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.primary }}>
                {selectedCities.length}
              </Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.gray400} />
          </TouchableOpacity>

          {/* Age Range with fixed '-' and +/- buttons + manual input */}
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.smallLabel, { color: colors.gray500, textAlign }]}>
              {isAr ? 'الفئة العمرية' : isKu ? 'تەمەن' : 'Age Range'}
            </Text>
            <View style={styles.ageStepperRow}>
              {/* Min Age Control */}
              <View
                style={[
                  styles.ageBox,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => adjustAge('min', -1)}
                  style={[styles.ageStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="remove" size={16} color={colors.black} />
                </TouchableOpacity>
                <TextInput
                  value={minAgeText}
                  onChangeText={(t) => setMinAgeText(t.replace(/[^0-9]/g, '').slice(0, 2))}
                  onBlur={() => {
                    const { safeMin, safeMax } = clampAges(minAgeText, maxAgeText);
                    setMinAgeText(String(safeMin));
                    setMaxAgeText(String(safeMax));
                  }}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={[styles.ageInput, { color: colors.black }]}
                />
                <TouchableOpacity
                  onPress={() => adjustAge('min', 1)}
                  style={[styles.ageStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="add" size={16} color={colors.black} />
                </TouchableOpacity>
              </View>

              {/* Fixed Dash */}
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.gray400, paddingHorizontal: 4 }}>
                -
              </Text>

              {/* Max Age Control */}
              <View
                style={[
                  styles.ageBox,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => adjustAge('max', -1)}
                  style={[styles.ageStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="remove" size={16} color={colors.black} />
                </TouchableOpacity>
                <TextInput
                  value={maxAgeText}
                  onChangeText={(t) => setMaxAgeText(t.replace(/[^0-9]/g, '').slice(0, 2))}
                  onBlur={() => {
                    const { safeMin, safeMax } = clampAges(minAgeText, maxAgeText);
                    setMinAgeText(String(safeMin));
                    setMaxAgeText(String(safeMax));
                  }}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={[styles.ageInput, { color: colors.black }]}
                />
                <TouchableOpacity
                  onPress={() => adjustAge('max', 1)}
                  style={[styles.ageStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="add" size={16} color={colors.black} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Gender */}
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.smallLabel, { color: colors.gray500, textAlign }]}>
              {isAr ? 'الجنس' : isKu ? 'ڕەگەز' : 'Gender'}
            </Text>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 }}>
              {(['all', 'male', 'female'] as const).map((g) => {
                const active = gender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    onPress={() => setGender(g)}
                    style={[
                      styles.genderBtn,
                      {
                        backgroundColor: active ? colors.primary : (isDark ? '#1E293B' : '#F8FAFC'),
                        borderColor: active ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#0F172A' : colors.black }}>
                      {g === 'all' ? (isKu ? 'هەموو' : 'All') : g === 'male' ? (isKu ? 'نێر' : 'Male') : (isKu ? 'مێ' : 'Female')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </PremiumCard>

        {/* Budget & Duration Side-by-Side Circular Gauges */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? 'بودجە بە دۆلار و ماوە بە ڕۆژ' : 'Budget (USD) & Duration'}
          </Text>

          <View style={[styles.gaugesRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {/* Budget Circle */}
            <View
              style={[
                styles.gaugePanel,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Text style={[{ fontSize: 11.5, fontWeight: '700', color: colors.gray500, marginBottom: 8 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'الميزانية ($5-$150)' : isKu ? 'بودجە ($5 - $150)' : 'Budget ($5-$150)'}
              </Text>

              <View style={styles.gaugeControlsWrap}>
                <TouchableOpacity
                  onPress={() => adjustBudget(-5)}
                  style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="remove" size={14} color={colors.black} />
                </TouchableOpacity>

                <View
                  style={[
                    styles.gaugeCircle,
                    {
                      borderColor: colors.primary,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.primary }}>$</Text>
                    <TextInput
                      value={budgetText}
                      onChangeText={(t) => setBudgetText(t.replace(/[^0-9]/g, '').slice(0, 3))}
                      onBlur={() => {
                        const n = parseInt(budgetText, 10) || MIN_BUDGET_USD;
                        setBudgetText(String(Math.max(MIN_BUDGET_USD, Math.min(MAX_BUDGET_USD, n))));
                      }}
                      keyboardType="number-pad"
                      maxLength={3}
                      style={[styles.gaugeInput, { color: colors.black }]}
                    />
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: colors.gray500 }}>USD</Text>
                </View>

                <TouchableOpacity
                  onPress={() => adjustBudget(5)}
                  style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="add" size={14} color={colors.black} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Duration Circle */}
            <View
              style={[
                styles.gaugePanel,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Text style={[{ fontSize: 11.5, fontWeight: '700', color: colors.gray500, marginBottom: 8 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'المدة (1-40 يوم)' : isKu ? 'ماوە (١ - ٤٠ ڕۆژ)' : 'Duration (1-40d)'}
              </Text>

              <View style={styles.gaugeControlsWrap}>
                <TouchableOpacity
                  onPress={() => adjustDuration(-1)}
                  style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="remove" size={14} color={colors.black} />
                </TouchableOpacity>

                <View
                  style={[
                    styles.gaugeCircle,
                    {
                      borderColor: '#10B981',
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    },
                  ]}
                >
                  <TextInput
                    value={String(durationDays)}
                    onChangeText={(t) => {
                      const clean = t.replace(/[^0-9]/g, '').slice(0, 2);
                      if (!clean) {
                        setDurationDays(MIN_DURATION_DAYS);
                        return;
                      }
                      const n = parseInt(clean, 10);
                      setDurationDays(Math.max(MIN_DURATION_DAYS, Math.min(MAX_DURATION_DAYS, n)));
                    }}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={[styles.gaugeInput, { color: colors.black }]}
                  />
                  <Text style={[{ fontSize: 10.5, fontWeight: '700', color: '#10B981' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isAr ? 'يوم' : isKu ? 'ڕۆژ' : 'Days'}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => adjustDuration(1)}
                  style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                >
                  <Ionicons name="add" size={14} color={colors.black} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <Text style={[styles.smallLabel, { color: colors.gray500, textAlign, marginTop: 12 }]}>
            {isKu ? 'تێبینی زیادە (ئارەزوومەندانە)' : 'Additional Notes (Optional)'}
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={isKu ? 'هەر تێبینییەکت هەیە بینووسە...' : 'Any notes...'}
            placeholderTextColor={colors.gray400}
            multiline
            style={[
              styles.input,
              {
                height: 74,
                textAlignVertical: 'top',
                paddingTop: 10,
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                color: colors.black,
                textAlign,
              },
            ]}
          />
        </PremiumCard>

        {/* Summary & Submit */}
        <PremiumCard style={styles.card}>
          <View style={[styles.sumRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={{ color: colors.gray500, fontSize: 13 }}>{isKu ? 'بودجەی سپۆنسەر' : 'Ad Budget'}</Text>
            <Text style={{ color: colors.black, fontWeight: '700' }}>${budgetUSD.toFixed(2)}</Text>
          </View>
          <View style={[styles.sumRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={{ color: colors.gray500, fontSize: 13 }}>
              {isKu ? `کرێی خزمەتگوزاری (${settings.commissionPercent}%)` : `Service Fee (${settings.commissionPercent}%)`}
            </Text>
            <Text style={{ color: colors.black, fontWeight: '700' }}>${feeUSD.toFixed(2)}</Text>
          </View>
          <View style={[styles.sumRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderTopWidth: 1, borderTopColor: colors.gray200, paddingTop: 10, marginTop: 6 }]}>
            <Text style={[{ color: colors.black, fontSize: 15, fontWeight: '800' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'کۆی گشتی (بڕاو لە دینار)' : 'Total'}
            </Text>
            <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
              <Text style={{ color: colors.primary, fontSize: 18, fontWeight: '900' }}>${totalUSD.toFixed(2)}</Text>
              <Text style={{ color: colors.black, fontSize: 12.5, fontWeight: '800' }}>{fmtIQD(totalIQD)} IQD</Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: hasEnoughBalance ? '#10B981' : '#EF4444', fontWeight: '700', marginTop: 6, textAlign }}>
            {isKu ? `باڵانسی ئێستات: ${fmtIQD(balanceIQD)} IQD` : `Available balance: ${fmtIQD(balanceIQD)} IQD`}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={submitting}
            onPress={handleSubmit}
            style={[styles.submitBtn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color="#0F172A" />
            ) : (
              <Text style={[styles.submitText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'ناردن و دەستپێکردنی سپۆنسەر' : 'Submit Campaign'}
              </Text>
            )}
          </TouchableOpacity>
        </PremiumCard>
      </ScrollView>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
      <CityPickerModal
        visible={cityPickerOpen}
        selectedCities={selectedCities}
        onChange={setSelectedCities}
        onClose={() => setCityPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  card: { padding: 16 },
  secTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  smallLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  gridRow: { flexWrap: 'wrap', gap: 8 },
  platformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  platformIconBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  objectiveGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  objectiveSquare: {
    width: '22.8%',
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    gap: 6,
  },
  objectiveIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 6,
  },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  citySelectorBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 10,
  },
  citySelectorIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  twoCols: { gap: 10 },
  ageStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ageBox: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ageStepBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageInput: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    paddingVertical: 0,
  },
  genderBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugesRow: {
    gap: 10,
  },
  gaugePanel: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  gaugeControlsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  miniStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeInput: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    minWidth: 34,
    paddingVertical: 0,
  },
  sumRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  submitBtn: {
    marginTop: 14,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
});
