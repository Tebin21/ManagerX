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
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';

import { Text } from '@/components/ui/AppText';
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

const METHOD_META: Record<PaymentMethodId, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  fib: { color: '#10B981', icon: 'business-outline' },
  qi: { color: '#F59E0B', icon: 'card-outline' },
  fastpay: { color: '#EC4899', icon: 'flash-outline' },
  asiapay: { color: '#3B82F6', icon: 'wallet-outline' },
};

export function TopUpModal({ visible, onClose }: Props) {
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

  const [step, setStep] = useState<'form' | 'payment'>('form');
  const [amountText, setAmountText] = useState('25000');
  const [selectedMethodId, setSelectedMethodId] = useState<PaymentMethodId>('fib');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeMethod = settings.paymentMethods[selectedMethodId] || enabledMethods[0];
  const amountIQD = Math.max(0, parseInt(amountText.replace(/[^0-9]/g, ''), 10) || 0);
  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const amountUSD = Number((amountIQD / rate).toFixed(2));

  const resetAndClose = () => {
    setStep('form');
    setScreenshotDataUrl(null);
    onClose();
  };

  const handleCopyAccount = async () => {
    if (!activeMethod?.accountNumber) return;
    await Clipboard.setStringAsync(activeMethod.accountNumber);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {}
    Alert.alert(
      isAr ? 'تم النسخ' : isKu ? 'کۆپیکرا' : 'Copied',
      activeMethod.accountNumber
    );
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
        quality: 0.15,
        exif: false,
        allowsEditing: false,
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
    if (amountIQD < 1000) {
      Alert.alert(isKu ? 'ئاگاداری' : 'Notice', isKu ? 'تکایە بڕێکی دروست بنووسە.' : 'Please enter a valid amount.');
      return;
    }
    if (!screenshotDataUrl) {
      Alert.alert(
        isAr ? 'مطلوب' : isKu ? 'سکرینشۆت پێویستە' : 'Screenshot Required',
        isAr ? 'يرجى رفع صورة إثبات الدفع' : isKu ? 'تکایە سکرینشۆتی پارەدانەکە باربکە.' : 'Please upload your payment receipt screenshot.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitTopUpRequest({
        email: user.email,
        displayName: user.displayName || '',
        businessName: businessName || '',
        amountIQD,
        amountUSD,
        method: activeMethod.id,
        screenshotUrl: screenshotDataUrl,
      });
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } catch {}
      Alert.alert(
        isAr ? 'تم الإرسال' : isKu ? 'داواکاری نێردرا' : 'Request Submitted',
        isAr
          ? 'تم إرسال إثبات الدفع بنجاح. سيتم إضافة الرصيد بعد المراجعة.'
          : isKu
          ? 'بەڵگەی پارەدان بە سەرکەوتوویی نێردرا. دوای پشکنین باڵانسەکەت زیاد دەکرێت.'
          : 'Your payment proof has been submitted. Balance will be credited after verification.'
      );
      resetAndClose();
    } catch (err) {
      console.error('[TopUpModal] submit failed:', err);
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'نەتوانرا بنێردرێت، دووبارە هەوڵ بدەوە.' : 'Failed to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  const methodInstructions = isAr
    ? activeMethod?.instructionsAr
    : isKu
    ? activeMethod?.instructionsKu
    : activeMethod?.instructionsEn;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={resetAndClose}
      statusBarTranslucent
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={resetAndClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row', borderBottomColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
              {step === 'payment' && (
                <TouchableOpacity
                  onPress={() => setStep('form')}
                  style={[styles.iconBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
                >
                  <Ionicons name={isRTL ? 'arrow-forward' : 'arrow-back'} size={18} color={colors.black} />
                </TouchableOpacity>
              )}
              <Text style={[styles.title, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {step === 'payment'
                  ? (isAr ? 'تفاصيل الدفع' : isKu ? 'وردەکاری پارەدان' : 'Payment Details')
                  : (isAr ? 'إضافة رصيد' : isKu ? 'زیادکردنی باڵانس' : 'Add Balance')}
              </Text>
            </View>
            <TouchableOpacity
              onPress={resetAndClose}
              style={[styles.iconBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
            >
              <Ionicons name="close" size={20} color={colors.black} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {step === 'form' ? (
              <>
                {/* Amount Input */}
                <Text style={[styles.label, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'المبلغ (دينار عراقي)' : isKu ? 'بڕی پارە (دیناری عێراقی)' : 'Amount (IQD)'}
                </Text>

                <View
                  style={[
                    styles.amountBox,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <TextInput
                    value={amountText}
                    onChangeText={setAmountText}
                    keyboardType="numeric"
                    placeholder="25000"
                    placeholderTextColor={colors.gray400}
                    style={[styles.amountInput, { color: colors.black }]}
                  />
                  <Text style={[styles.currencyTag, { color: colors.primary }]}>IQD</Text>
                </View>

                <Text style={[styles.usdHint, { color: colors.gray500, textAlign }]}>
                  {isKu ? `هاوتای دۆلار: ≈ $${amountUSD.toFixed(2)} USD` : `Equivalent: ≈ $${amountUSD.toFixed(2)} USD`}
                </Text>

                {/* Quick Presets */}
                <View style={[styles.presetsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  {PRESET_IQD.map((amt) => {
                    const active = amountIQD === amt;
                    return (
                      <TouchableOpacity
                        key={amt}
                        onPress={() => setAmountText(String(amt))}
                        style={[
                          styles.presetPill,
                          {
                            backgroundColor: active ? colors.primary : (isDark ? '#1E293B' : '#F1F5F9'),
                            borderColor: active ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                          },
                        ]}
                      >
                        <Text style={[styles.presetText, { color: active ? '#0F172A' : colors.black }]}>
                          {fmtIQD(amt)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Payment Method Picker (FIB, Qi Card, FastPay, AsiaPay) */}
                <Text style={[styles.label, { color: colors.gray500, textAlign, marginTop: 16 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'اختر طريقة الدفع' : isKu ? 'شێوازی پارەدان هەڵبژێرە' : 'Choose Payment Method'}
                </Text>

                <View style={styles.methodsGrid}>
                  {enabledMethods.map((m) => {
                    const selected = m.id === activeMethod?.id;
                    const meta = METHOD_META[m.id];
                    return (
                      <TouchableOpacity
                        key={m.id}
                        activeOpacity={0.8}
                        onPress={() => setSelectedMethodId(m.id)}
                        style={[
                          styles.methodCard,
                          {
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            backgroundColor: selected
                              ? (isDark ? 'rgba(212,175,55,0.14)' : '#FFFBEB')
                              : (isDark ? '#1E293B' : '#F8FAFC'),
                            borderColor: selected ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                          },
                        ]}
                      >
                        <View style={[styles.methodIcon, { backgroundColor: `${meta.color}20` }]}>
                          <Ionicons name={meta.icon} size={20} color={meta.color} />
                        </View>
                        <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                          <Text style={[styles.methodName, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {isAr ? m.nameAr : isKu ? m.nameKu : m.name}
                          </Text>
                          {m.accountNumber ? (
                            <Text style={{ fontSize: 11, color: colors.gray500 }}>{m.accountNumber}</Text>
                          ) : null}
                        </View>
                        <Ionicons
                          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                          size={20}
                          color={selected ? colors.primary : colors.gray400}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    if (amountIQD < 1000) {
                      Alert.alert(isKu ? 'ئاگاداری' : 'Notice', isKu ? 'تکایە بڕێکی دروست دیاری بکە.' : 'Enter a valid amount.');
                      return;
                    }
                    setStep('payment');
                  }}
                  style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.primaryBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isAr ? 'متابعة للدفع' : isKu ? 'بەردەوامبوون بۆ پارەدان' : 'Continue to Payment'}
                  </Text>
                </TouchableOpacity>

                {/* Recent Top-ups History */}
                {topups.length > 0 && (
                  <View style={{ marginTop: 18 }}>
                    <Text style={[styles.label, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? 'طلبات الرصيد السابقة' : isKu ? 'داواکارییەکانی پێشوو' : 'Recent Top-ups'}
                    </Text>
                    {topups.slice(0, 4).map((t) => {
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
                              backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                            },
                          ]}
                        >
                          <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.black }}>
                              {fmtIQD(t.amountIQD)} IQD (${t.amountUSD.toFixed(2)})
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.gray500 }}>
                              {t.method.toUpperCase()} • {new Date(t.createdAt).toLocaleDateString()}
                            </Text>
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
                {/* Nass-style Payment Details Card */}
                <View
                  style={[
                    styles.detailCard,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', flex: 1 }}>
                    <Text style={{ fontSize: 12, color: colors.gray500 }}>
                      {isAr ? 'المبلغ' : isKu ? 'بڕ' : 'Amount'}
                    </Text>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: colors.black, marginTop: 2 }}>
                      {fmtIQD(amountIQD)} {isKu ? 'دینار' : 'IQD'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2 }}>
                      ≈ ${amountUSD.toFixed(2)} USD
                    </Text>
                  </View>
                  <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
                    <Text style={{ fontSize: 12, color: colors.gray500 }}>
                      {isAr ? 'طريقة الدفع' : isKu ? 'شێوازی پارەدان' : 'Method'}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.black, marginTop: 4 }}>
                      {activeMethod?.name}
                    </Text>
                  </View>
                </View>

                {/* Account Number + Copy */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleCopyAccount}
                  style={[
                    styles.detailCard,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    },
                  ]}
                >
                  <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text style={{ fontSize: 12, color: colors.gray500 }}>
                      {isAr ? 'رقم الحساب / الدفع' : isKu ? 'ژمارەی پارەدان' : 'Account / Phone Number'}
                    </Text>
                    <Text style={{ fontSize: 20, fontWeight: '900', color: colors.black, marginTop: 4 }}>
                      {activeMethod?.accountNumber || (isKu ? 'لە ئەدمین پانێڵ دیاری دەکرێت' : 'Set in Admin Panel')}
                    </Text>
                  </View>
                  <Ionicons name="copy-outline" size={20} color={colors.primary} />
                </TouchableOpacity>

                {/* QR Code Box */}
                {activeMethod?.qrImageUrl ? (
                  <View
                    style={[
                      styles.qrBox,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <View style={styles.qrWhiteFrame}>
                      <Image
                        source={{ uri: activeMethod.qrImageUrl }}
                        style={styles.qrImage}
                        resizeMode="contain"
                      />
                    </View>
                    {activeMethod.accountName ? (
                      <Text style={{ fontSize: 12, color: colors.gray500, marginTop: 8, fontWeight: '700' }}>
                        {activeMethod.accountName}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {/* Instructions Box */}
                <View
                  style={[
                    styles.infoBanner,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.infoText,
                      { color: colors.gray600, textAlign },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                    ]}
                  >
                    {methodInstructions}
                  </Text>
                </View>

                {/* Upload Payment Proof */}
                <Text style={[styles.label, { color: colors.black, textAlign, marginTop: 12 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'رفع إثبات الدفع' : isKu ? 'بارکردنی بەڵگەی پارەدان' : 'Upload Payment Proof'}
                </Text>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleChooseUploadSource}
                  style={[
                    styles.uploadBox,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: screenshotDataUrl ? colors.primary : (isDark ? '#475569' : '#CBD5E1'),
                    },
                  ]}
                >
                  {screenshotDataUrl ? (
                    <View style={{ alignItems: 'center', width: '100%' }}>
                      <Image source={{ uri: screenshotDataUrl }} style={styles.previewImg} resizeMode="contain" />
                      <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700', marginTop: 8 }}>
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
                      backgroundColor: screenshotDataUrl ? colors.primary : (isDark ? '#334155' : '#94A3B8'),
                      marginTop: 14,
                    },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color="#0F172A" />
                  ) : (
                    <Text style={[styles.primaryBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? 'إرسال' : isKu ? 'ناردن' : 'Submit'}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  title: { fontSize: 16, fontWeight: '800' },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 18, paddingBottom: 24 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  amountInput: { flex: 1, fontSize: 20, fontWeight: '800' },
  currencyTag: { fontSize: 14, fontWeight: '800' },
  usdHint: { fontSize: 12, marginTop: 6, fontWeight: '600' },
  presetsRow: { gap: 8, marginTop: 10, flexWrap: 'wrap' },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  presetText: { fontSize: 12.5, fontWeight: '700' },
  methodsGrid: { gap: 8 },
  methodCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 12,
  },
  methodIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodName: { fontSize: 14, fontWeight: '700' },
  primaryBtn: {
    marginTop: 18,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  detailCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  qrBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 10,
  },
  qrWhiteFrame: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 12,
  },
  qrImage: { width: 170, height: 170 },
  infoBanner: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  infoText: { fontSize: 12.5, lineHeight: 20 },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadTitle: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  previewImg: { width: '100%', height: 160, borderRadius: 10 },
  historyRow: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
});
