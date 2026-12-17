import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useBusinessStore } from '@/store/businessStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { submitTopUpRequest } from '@/lib/sponsor/sponsorService';
import type { PaymentMethodId } from '@/lib/sponsor/types';
import { MODAL_SUPPORTED_ORIENTATIONS } from '@/constants/theme';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const PRESET_IQD = [10000, 25000, 50000, 100000];
const MIN_TOPUP_IQD = 10000;
const MAX_TOPUP_IQD = 200000;
const STEP_IQD = 1000;

const PAYMENT_LOGOS: Record<PaymentMethodId, any> = {
  fib: require('@/assets/images/payment_fib.jpg'),
  qi: require('@/assets/images/payment_qi.png'),
  fastpay: require('@/assets/images/payment_fastpay.png'),
  asiapay: require('@/assets/images/payment_asiapay.png'),
};

const METHOD_COLORS: Record<PaymentMethodId, string> = {
  fib: '#0F9D8A',
  qi: '#F59E0B',
  fastpay: '#EC4899',
  asiapay: '#0284C7',
};

export function TopUpModal({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const businessName = useBusinessStore((s) => s.name);
  const settings = useSponsorStore((s) => s.settings);
  const topups = useSponsorStore((s) => s.topups);

  const enabledMethods = useMemo(() => {
    const order: PaymentMethodId[] = ['fib', 'qi', 'fastpay', 'asiapay'];
    const list = order.map((id) => settings.paymentMethods[id]).filter((m) => m && m.enabled);
    return list.length > 0 ? list : order.map((id) => settings.paymentMethods[id]);
  }, [settings]);

  const [step, setStep] = useState<'select' | 'payment'>('select');
  const [amountText, setAmountText] = useState('25000');
  const [selectedMethodId, setSelectedMethodId] = useState<PaymentMethodId>('fib');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  const activeMethod = settings.paymentMethods[selectedMethodId] || enabledMethods[0];
  const rawIQD = parseInt(amountText.replace(/[^0-9]/g, ''), 10) || 0;
  const amountIQD = Math.min(MAX_TOPUP_IQD, Math.max(0, rawIQD));
  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const amountUSD = Number((amountIQD / rate).toFixed(2));

  const normalizeAmount = (val: number) => {
    const rounded = Math.round(val / STEP_IQD) * STEP_IQD;
    const clamped = Math.min(MAX_TOPUP_IQD, Math.max(MIN_TOPUP_IQD, rounded));
    setAmountText(String(clamped));
    return clamped;
  };

  const adjustAmount = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const base = rawIQD > 0 ? Math.round(rawIQD / STEP_IQD) * STEP_IQD : MIN_TOPUP_IQD;
    const next = Math.min(MAX_TOPUP_IQD, Math.max(MIN_TOPUP_IQD, base + delta));
    setAmountText(String(next));
  };

  const resetAndClose = () => {
    setStep('select');
    setScreenshotDataUrl(null);
    onClose();
  };

  const handleSelectMethod = (id: PaymentMethodId) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedMethodId(id);
    setStep('payment');
  };

  const handleCopyAccount = async () => {
    if (!activeMethod?.accountNumber) return;
    await Clipboard.setStringAsync(activeMethod.accountNumber);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {}
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const pickScreenshot = async (useCamera: boolean) => {
    try {
      const ImagePicker = await import('expo-image-picker');
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(isKu ? 'مۆڵەت' : 'Permission', isKu ? 'مۆڵەتی کامێرا پێویستە' : 'Camera permission required');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(isKu ? 'مۆڵەت' : 'Permission', isKu ? 'مۆڵەتی گالەری پێویستە' : 'Gallery permission required');
          return;
        }
      }

      const pickerOpts = {
        mediaTypes: ['images'] as ['images'],
        base64: true,
        quality: 0.2,
        exif: false,
        allowsEditing: true,
      };
      const result = useCamera
        ? await ImagePicker.launchCameraAsync(pickerOpts)
        : await ImagePicker.launchImageLibraryAsync(pickerOpts);

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          if (asset.base64.length > 900_000) {
            Alert.alert(
              isKu ? 'وێنەکە زۆر گەورەیە' : 'Image Too Large',
              isKu ? 'تکایە سکرینشۆتێکی بچووکتر هەڵبژێرە.' : 'Please choose a smaller screenshot.'
            );
            return;
          }
          const mime = asset.mimeType || 'image/jpeg';
          setScreenshotDataUrl(`data:${mime};base64,${asset.base64}`);
        } else if (asset.uri) {
          setScreenshotDataUrl(asset.uri);
        }
      }
    } catch (err) {
      console.warn('[TopUpModal] pickScreenshot error:', err);
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'نەتوانرا وێنەکە هەڵبژێردرێت.' : 'Failed to select image.');
    }
  };

  const handleChooseUploadSource = () => {
    Alert.alert(
      isAr ? 'رفع إثبات الدفع' : isKu ? 'بارکردنی بەڵگەی پارەدان' : 'Upload Payment Proof',
      isAr ? 'اختر مصدر الصورة' : isKu ? 'سەرچاوەی وێنەکە هەڵبژێرە' : 'Choose image source',
      [
        { text: isAr ? 'المعرض' : isKu ? 'گالەری' : 'Gallery', onPress: () => pickScreenshot(false) },
        { text: isAr ? 'الكاميرا' : isKu ? 'کامیرا' : 'Camera', onPress: () => pickScreenshot(true) },
        { text: isAr ? 'إلغاء' : isKu ? 'پاشگەزبوونەوە' : 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleSubmit = async () => {
    if (!user?.email) {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'تکایە سەرەتا بچۆ ژوورەوە.' : 'Please sign in first.');
      return;
    }
    const finalAmount = normalizeAmount(rawIQD);
    if (finalAmount < MIN_TOPUP_IQD || finalAmount > MAX_TOPUP_IQD) {
      Alert.alert(
        isKu ? 'ئاگاداری' : 'Notice',
        isKu ? 'بڕی پارە دەبێت لە نێوان ١٠,٠٠٠ بۆ ٢٠٠,٠٠٠ دینار بێت.' : 'Amount must be between 10,000 and 200,000 IQD.'
      );
      return;
    }
    if (!screenshotDataUrl) {
      Alert.alert(
        isKu ? 'بەڵگەی پارەدان پێویستە' : 'Screenshot Required',
        isKu ? 'تکایە سکرینشۆتی پارەدان باربکە.' : 'Please upload payment screenshot.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitTopUpRequest({
        email: user.email,
        displayName: user.displayName || '',
        businessName: businessName || '',
        amountIQD: finalAmount,
        amountUSD: Number((finalAmount / rate).toFixed(2)),
        method: activeMethod.id,
        screenshotUrl: screenshotDataUrl,
      });
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } catch {}
      Alert.alert(
        isAr ? 'تم إرسال الطلب' : isKu ? 'داواکاری نێردرا' : 'Request Submitted',
        isAr
          ? 'سيتم مراجعة الإثبات وإضافة الرصيد قريباً.'
          : isKu
          ? 'داواکارییەکەت نێردرا. دوای پشکنین باڵانسەکەت زیاد دەکرێت.'
          : 'Your top-up proof has been submitted for review.',
        [{ text: isKu ? 'باشە' : 'OK', onPress: resetAndClose }]
      );
    } catch (err) {
      console.error('[TopUpModal] submit failed:', err);
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'نەتوانرا داواکارییەکە بنێردرێت.' : 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  const methodColor = METHOD_COLORS[activeMethod?.id || 'fib'] || colors.primary;
  const onMethodText = activeMethod?.id === 'qi' ? '#0F172A' : '#FFFFFF';
  const defaultKuNote = 'تکایە دڵنیا بەرەوە لە ناردنی ژمارەکە و داواکارییەکەت.';
  const perMethodNote = (
    isAr
      ? activeMethod?.instructionsAr
      : isKu
      ? activeMethod?.instructionsKu
      : activeMethod?.instructionsEn
  )?.trim();
  const globalNote = (
    settings.globalTopUpNote !== undefined ? settings.globalTopUpNote : defaultKuNote
  ).trim();
  const displayNotes = Array.from(
    new Set([perMethodNote, globalNote].filter((n): n is string => Boolean(n && n.length > 0)))
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => (step === 'payment' ? setStep('select') : resetAndClose())}
      statusBarTranslucent
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
    >
      <View
        style={[
          styles.fullScreen,
          {
            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
          },
        ]}
      >
        <AppHeader
          title={
            step === 'payment'
              ? (isAr ? activeMethod?.nameAr : isKu ? activeMethod?.nameKu : activeMethod?.name)
              : (isAr ? 'إضافة رصيد' : isKu ? 'زیادکردنی باڵانس' : 'Add Balance')
          }
          showBack
          onBack={() => (step === 'payment' ? setStep('select') : resetAndClose())}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.body, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
        >
          {step === 'select' ? (
            <>
              <Text
                style={[
                  styles.sectionHeading,
                  { color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr
                  ? 'اختر وسيلة الدفع المناسبة لك'
                  : isKu
                  ? 'بە کام پەیمێنت باڵانس زیاد دەکەیت؟'
                  : 'Choose your payment method'}
              </Text>
              <Text
                style={[
                  styles.sectionSub,
                  { color: colors.gray500, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              >
                {isAr
                  ? 'اضغط على الطريقة لعرض بيانات الحساب ورفع الإيصال'
                  : isKu
                  ? 'دەست بنێ بە یەکێک لەم شێوازانە بۆ بینینی زانیاری پارەدان'
                  : 'Tap a method to view account details and upload your receipt'}
              </Text>

              {/* 2x2 Grid of Payment Cards with Real Logos */}
              <View style={[styles.cardsGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {enabledMethods.map((m) => {
                  const accent = METHOD_COLORS[m.id] || colors.primary;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      activeOpacity={0.84}
                      onPress={() => handleSelectMethod(m.id)}
                      style={[
                        styles.paymentGridCard,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                          borderColor: isDark ? '#334155' : '#E2E8F0',
                        },
                      ]}
                    >
                      <View style={[styles.logoBox, { borderColor: `${accent}30` }]}>
                        <Image
                          source={PAYMENT_LOGOS[m.id]}
                          style={styles.logoImg}
                          resizeMode="cover"
                        />
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.gridCardTitle,
                          { color: colors.black },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                        ]}
                      >
                        {m.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Recent Top-ups History */}
              {topups.length > 0 && (
                <View style={{ marginTop: 22 }}>
                  <Text
                    style={[
                      styles.label,
                      { color: colors.gray500, textAlign },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                    ]}
                  >
                    {isAr ? 'طلبات الرصيد السابقة' : isKu ? 'داواکارییەکانی پێشوو' : 'Recent Top-ups'}
                  </Text>
                  {topups.slice(0, 5).map((t) => {
                    const statusColor =
                      t.status === 'approved' ? '#10B981' : t.status === 'rejected' ? '#EF4444' : '#F59E0B';
                    const statusLabel =
                      t.status === 'approved'
                        ? (isKu ? 'پەسەندکراو' : 'Approved')
                        : t.status === 'rejected'
                        ? (isKu ? 'ڕەتکراوە' : 'Rejected')
                        : (isKu ? 'چاوەڕوان' : 'Pending');
                    return (
                      <View
                        key={t.id}
                        style={[
                          styles.historyRow,
                          {
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                          <View style={styles.miniLogoWrap}>
                            <Image
                              source={PAYMENT_LOGOS[t.method]}
                              style={styles.miniLogo}
                              resizeMode="cover"
                            />
                          </View>
                          <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                            <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.black }}>
                              {fmtIQD(t.amountIQD)} IQD (${t.amountUSD.toFixed(2)})
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.gray500 }}>
                              {t.method.toUpperCase()} • {new Date(t.createdAt).toLocaleDateString()}
                            </Text>
                          </View>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: statusColor }}>
                            {statusLabel}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          ) : (
            <>
              {/* Clean Amount Input with -/+ 1,000 IQD steppers */}
              <Text style={[styles.label, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'المبلغ (دينار عراقي)' : isKu ? 'بڕی پارە (دینار)' : 'Amount (IQD)'}
              </Text>

              <View
                style={[
                  styles.amountBox,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => adjustAmount(-STEP_IQD)}
                  style={[styles.stepMiniBtn, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9' }]}
                >
                  <Ionicons name="remove" size={16} color={colors.black} />
                </TouchableOpacity>

                <View style={styles.amountCenterGroup}>
                  <TextInput
                    value={amountText ? fmtIQD(parseInt(amountText, 10) || 0) : ''}
                    onChangeText={(t) => setAmountText(t.replace(/[^0-9]/g, ''))}
                    onBlur={() => normalizeAmount(rawIQD)}
                    keyboardType="numeric"
                    placeholder="25,000"
                    placeholderTextColor={colors.gray400}
                    style={[styles.amountInput, { color: colors.black }]}
                  />
                  <Text style={[styles.currencyTag, { color: methodColor }]}>IQD</Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => adjustAmount(STEP_IQD)}
                  style={[styles.stepMiniBtn, { backgroundColor: isDark ? '#0F172A' : '#F1F5F9' }]}
                >
                  <Ionicons name="add" size={16} color={colors.black} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.usdHint, { color: colors.gray500, textAlign }]}>
                {`≈ $${amountUSD.toFixed(2)} USD`}
              </Text>

              {/* 4 Clean Presets */}
              <View style={[styles.presetsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {PRESET_IQD.map((amt) => {
                  const active = amountIQD === amt;
                  return (
                    <TouchableOpacity
                      key={amt}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setAmountText(String(amt));
                      }}
                      style={[
                        styles.presetPill,
                        {
                          backgroundColor: active ? methodColor : (isDark ? '#1E293B' : '#FFFFFF'),
                          borderColor: active ? methodColor : (isDark ? '#334155' : '#E2E8F0'),
                        },
                      ]}
                    >
                      <Text style={[styles.presetText, { color: active ? onMethodText : colors.black }]}>
                        {fmtIQD(amt)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Centered Account Number (tap anywhere to copy, no icon) + Compact QR */}
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={handleCopyAccount}
                style={[
                  styles.detailCard,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: copiedAccount ? methodColor : (isDark ? '#334155' : '#E2E8F0'),
                    borderWidth: copiedAccount ? 1.5 : 1,
                    marginTop: 14,
                    alignItems: 'center',
                  },
                ]}
              >
                <Text style={[{ fontSize: 12, color: colors.gray500, textAlign: 'center' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'رقم الحساب / الدفع' : isKu ? 'ژمارەی پارەدان' : 'Account Number'}
                </Text>
                <Text style={{ fontSize: 22, fontWeight: '900', color: colors.black, marginTop: 4, textAlign: 'center' }}>
                  {activeMethod?.accountNumber || '—'}
                </Text>
                {activeMethod?.accountName ? (
                  <Text style={{ fontSize: 12.5, color: colors.gray500, marginTop: 2, fontWeight: '700', textAlign: 'center' }}>
                    {activeMethod.accountName}
                  </Text>
                ) : null}

                {copiedAccount && (
                  <View style={[styles.copiedPill, { backgroundColor: `${methodColor}20` }]}>
                    <Text style={[{ fontSize: 12, fontWeight: '800', color: methodColor }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? 'تم نسخ الرقم ✓' : isKu ? 'ژمارەکە کۆپی کرا ✓' : 'Number Copied ✓'}
                    </Text>
                  </View>
                )}

                {activeMethod?.qrImageUrl ? (
                  <View style={[styles.qrCompactFrame, { marginTop: 10 }]}>
                    <Image
                      source={{ uri: activeMethod.qrImageUrl }}
                      style={styles.qrCompactImage}
                      resizeMode="contain"
                    />
                  </View>
                ) : null}
              </TouchableOpacity>

              {/* Clean Note Box below Account Number */}
              {displayNotes.length > 0 && (
                <View
                  style={[
                    styles.noteBanner,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                      borderColor: `${methodColor}40`,
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Ionicons name="information-circle-outline" size={18} color={methodColor} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 3 }}>
                    {displayNotes.map((note, idx) => (
                      <Text
                        key={idx}
                        style={[
                          styles.noteText,
                          { color: colors.black, textAlign },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                        ]}
                      >
                        {note}
                      </Text>
                    ))}
                  </View>
                </View>
              )}

              {/* Upload Payment Proof */}
              <Text style={[styles.label, { color: colors.black, textAlign, marginTop: 14 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'رفع إثبات الدفع' : isKu ? 'بەڵگەی پارەدان (سکرینشۆت)' : 'Payment Proof'}
              </Text>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleChooseUploadSource}
                style={[
                  styles.uploadBox,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: screenshotDataUrl ? methodColor : (isDark ? '#475569' : '#CBD5E1'),
                  },
                ]}
              >
                {screenshotDataUrl ? (
                  <View style={{ alignItems: 'center', width: '100%' }}>
                    <Image source={{ uri: screenshotDataUrl }} style={styles.previewImg} resizeMode="contain" />
                    <Text style={{ fontSize: 12, color: methodColor, fontWeight: '700', marginTop: 8 }}>
                      {isKu ? 'گۆڕینی وێنە' : 'Change Screenshot'}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={30} color={colors.gray500} />
                    <Text style={[styles.uploadTitle, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? 'اضغط لرفع الصورة' : isKu ? 'کرتە بکە بۆ بارکردن' : 'Tap to Upload'}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.gray500 }}>
                      {isAr ? 'الكاميرا أو المعرض' : isKu ? 'کامیرا یان گالەری' : 'Camera or Gallery'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={submitting}
                onPress={handleSubmit}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: screenshotDataUrl ? methodColor : `${methodColor}66`,
                    marginTop: 16,
                  },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color={onMethodText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: onMethodText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isAr ? 'إرسال' : isKu ? 'ناردن' : 'Submit'}
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: '800' },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 18 },
  sectionHeading: { fontSize: 18, fontWeight: '900', marginBottom: 4 },
  sectionSub: { fontSize: 12.5, marginBottom: 16, lineHeight: 19 },
  cardsGrid: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  paymentGridCard: {
    width: '48%',
    borderRadius: 20,
    borderWidth: 1.2,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  logoBox: {
    width: 96,
    height: 96,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  logoImg: { width: '100%', height: '100%' },
  gridCardTitle: { fontSize: 15, fontWeight: '900', textAlign: 'center' },
  gridCardSub: { fontSize: 11.5, textAlign: 'center', marginTop: 2 },
  selectedBanner: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 12,
  },
  bannerLogoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerLogo: { width: '100%', height: '100%' },
  changeMethodBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 8, width: '100%' },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    height: 54,
    gap: 8,
  },
  stepMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountCenterGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 5,
  },
  amountInput: { fontSize: 22, fontWeight: '900', textAlign: 'center', minWidth: 40 },
  currencyTag: { fontSize: 11.5, fontWeight: '800' },
  usdHint: { fontSize: 12, marginTop: 6, fontWeight: '700', width: '100%' },
  presetsRow: { gap: 8, marginTop: 10 },
  presetPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800' },
  historyRow: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniLogoWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniLogo: { width: '100%', height: '100%' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  detailCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  copyIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copiedPill: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  noteBanner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    alignItems: 'flex-start',
  },
  noteText: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  qrCompactFrame: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCompactImage: { width: '100%', height: '100%' },
  infoBanner: { borderRadius: 12, padding: 12, marginTop: 2 },
  infoText: { fontSize: 12.5, lineHeight: 19 },
  uploadBox: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadTitle: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  previewImg: { width: '100%', height: 180, borderRadius: 10 },
});
