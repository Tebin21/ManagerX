import React, { useRef, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Text } from '@/components/settings/SettingsText';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { SettingsHeader as AppHeader } from '@/components/settings/SettingsHeader';
import { SettingSection } from '@/components/settings/SettingSection';
import { SettingRow } from '@/components/settings/SettingRow';
import { HubTabsVisibilityCard } from '@/components/settings/HubTabsVisibilityCard';
import { ThemeToggleSwitch } from '@/components/settings/ThemeToggleSwitch';
import { LanguageToggleSwitch } from '@/components/settings/LanguageToggleSwitch';
import { SettingsBackground } from '@/components/settings/SettingsBackground';
import { getSettingsTileColors } from '@/components/settings/SettingsGrid';
import { InfoModal } from '@/components/ui/InfoModal';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useAuthStore } from '@/store/authStore';
import { useLanguageStore } from '@/store/languageStore';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { MODAL_SUPPORTED_ORIENTATIONS } from '@/constants/theme';

export default function SponsorSettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, isDark, toggle } = useAppTheme();
  const { isTablet, contentContainerStyle } = useResponsive();
  const { flexDirection, textAlign } = useRTL();

  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const signOut = useAuthStore((s) => s.signOut);
  const userEmail = useAuthStore((s) => s.user?.email);
  const tileColors = getSettingsTileColors(isDark);

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showDeleteSuccess, setShowDeleteSuccess] = useState(false);
  const [cloudDataPending, setCloudDataPending] = useState(false);
  const isDeletingRef = useRef(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await signOut();
    router.replace('/(onboarding)/login' as never);
  };

  const handleDeleteAccount = async () => {
    if (isDeletingAccount || isDeletingRef.current) return;
    isDeletingRef.current = true;
    try {
      setIsDeletingAccount(true);
      useAuthStore.getState().setDeletingAccount(true);
      const { deleteAccount } = await import('@/lib/accountDeletion');
      const result = await deleteAccount();
      setIsDeletingAccount(false);
      if (result.error) {
        useAuthStore.getState().setDeletingAccount(false);
        setShowDeleteModal(false);
        Alert.alert(t('common.error'), result.error);
        return;
      }
      setShowDeleteModal(false);
      setCloudDataPending(!!result.cloudDataPending);
      setShowDeleteSuccess(true);
    } catch (e: any) {
      setIsDeletingAccount(false);
      useAuthStore.getState().setDeletingAccount(false);
      setShowDeleteModal(false);
      Alert.alert(t('common.error'), e?.message ?? t('common.tryAgain'));
    } finally {
      isDeletingRef.current = false;
    }
  };

  const handleDeleteSuccessDone = () => {
    setShowDeleteSuccess(false);
    useAuthStore.getState().setDeletingAccount(false);
    router.replace('/(onboarding)/login' as never);
  };

  const deleteAccountBullets = Array.from({ length: 12 }, (_, i) =>
    t(`settings.deleteAccountBullet${i + 1}`)
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.gray50 }]}>
      <SettingsBackground />
      <AppHeader
        title={t('settings.title')}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isTablet && contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Language & Appearance */}
        <SettingSection title={t('settings.appAppearance', language === 'ku' ? 'ڕووکار و زمان' : 'Appearance & Language')}>
          <SettingRow
            icon="language"
            color={tileColors.language}
            label={t('settings.language')}
            sub={
              language === 'ku'
                ? 'کوردی'
                : language === 'ar'
                ? 'العربية'
                : 'English'
            }
            rightElement={
              <LanguageToggleSwitch
                language={language || 'ku'}
                onChangeLanguage={(lang) => setLanguage(lang)}
              />
            }
            onPress={() => router.push('/(app)/settings/language' as never)}
          />
          <SettingRow
            icon={isDark ? 'moon' : 'sunny'}
            color={tileColors.appearance}
            label={t('settings.appearance')}
            sub={t(isDark ? 'settings.darkMode' : 'settings.lightMode')}
            chevron={false}
            rightElement={
              <ThemeToggleSwitch
                value={isDark}
                onToggle={toggle}
              />
            }
            onPress={toggle}
          />
          <SettingRow
            icon="color-palette"
            color={tileColors.themeColors}
            label={t('settings.themeColors')}
            sub={t('settings.themeColorsSub')}
            onPress={() => router.push('/(app)/settings/theme' as never)}
          />
        </SettingSection>

        {/* Main Navigation Sections */}
        <HubTabsVisibilityCard />

        {/* Account Actions: Logout & Delete Account */}
        <SettingSection title={t('settings.account')}>
          {userEmail ? (
            <SettingRow
              icon="person-circle"
              label={t('settings.signedInAs')}
              sub={userEmail}
              chevron={false}
              onPress={() => {}}
            />
          ) : null}

          <SettingRow
            icon="log-out"
            label={t('settings.logout')}
            sub={t('settings.logoutSub')}
            destructive
            chevron={false}
            onPress={() => setShowLogoutModal(true)}
          />

          <SettingRow
            icon="trash"
            label={t('settings.deleteAccount')}
            sub={t('settings.deleteAccountSub')}
            destructive
            chevron={false}
            onPress={() => setShowDeleteModal(true)}
          />
        </SettingSection>
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => !isLoggingOut && setShowLogoutModal(false)}
        statusBarTranslucent
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' }]}>
            <View style={[styles.modalIconCircle, { backgroundColor: isDark ? '#450A0A' : '#FEE2E2' }]}>
              <Ionicons name="log-out-outline" size={30} color="#EF4444" />
            </View>
            <Text style={[styles.modalTitle, { color: colors.black }]}>
              {t('settings.logoutConfirmTitle')}
            </Text>
            <Text style={[styles.modalMsg, { color: colors.gray500 }]}>
              {t('settings.logoutConfirmMsg')}
            </Text>
            <View style={[styles.modalActions, { flexDirection }]}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: isDark ? '#334155' : '#F1F5F9' }]}
                onPress={() => setShowLogoutModal(false)}
                disabled={isLoggingOut}
                activeOpacity={0.75}
              >
                <Text style={[styles.modalCancelText, { color: colors.black }]}>
                  {t('settings.logoutCancel')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, { opacity: isLoggingOut ? 0.7 : 1 }]}
                onPress={handleLogout}
                disabled={isLoggingOut}
                activeOpacity={0.75}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>
                    {t('settings.logoutConfirm')}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => !isDeletingAccount && setShowDeleteModal(false)}
        statusBarTranslucent
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', maxHeight: '85%' }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
              <View style={[styles.modalIconCircle, { backgroundColor: isDark ? '#450A0A' : '#FEE2E2' }]}>
                <Ionicons name="trash-outline" size={30} color="#DC2626" />
              </View>
              <Text style={[styles.modalTitle, { color: colors.black }]}>
                {t('settings.deleteAccountConfirmTitle')}
              </Text>
              <Text style={[styles.modalMsg, { color: colors.gray500, marginBottom: 14 }]}>
                {t('settings.deleteAccountConfirmMsg')}
              </Text>
              <View style={[styles.bulletBox, { backgroundColor: isDark ? '#0F172A' : '#FEF2F2', borderColor: isDark ? '#7F1D1D' : '#FECACA' }]}>
                {deleteAccountBullets.map((bullet, i) => (
                  <View key={i} style={[styles.bulletRow, { flexDirection }]}>
                    <Ionicons name="close-circle" size={14} color="#DC2626" style={{ marginTop: 2 }} />
                    <Text style={[styles.bulletText, { color: isDark ? '#FCA5A5' : '#991B1B', textAlign }]}>
                      {bullet}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.onlineStoreNote, { color: colors.gray500, textAlign }]}>
                {t('settings.deleteAccountOnlineStoreNote')}
              </Text>
              <View style={[styles.modalActions, { flexDirection }]}>
                <TouchableOpacity
                  style={[styles.modalCancelBtn, { backgroundColor: isDark ? '#334155' : '#F1F5F9' }]}
                  onPress={() => setShowDeleteModal(false)}
                  disabled={isDeletingAccount}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.modalCancelText, { color: colors.black }]}>
                    {t('settings.deleteAccountCancel')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalConfirmBtn, { backgroundColor: '#DC2626', opacity: isDeletingAccount ? 0.7 : 1 }]}
                  onPress={handleDeleteAccount}
                  disabled={isDeletingAccount}
                  activeOpacity={0.75}
                >
                  {isDeletingAccount ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalConfirmText}>
                      {t('settings.deleteAccountConfirmBtn')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <InfoModal
        visible={showDeleteSuccess}
        title={t('settings.deleteAccountSuccessTitle')}
        description={t(
          cloudDataPending ? 'settings.deleteAccountSuccessMsgPending' : 'settings.deleteAccountSuccessMsg'
        )}
        buttonLabel={t('settings.done')}
        onClose={handleDeleteSuccessDone}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  modalIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  modalMsg: { fontSize: 13.5, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  modalActions: { width: '100%', gap: 10 },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700' },
  modalConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  bulletBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 6,
    marginBottom: 12,
  },
  bulletRow: { gap: 8, alignItems: 'flex-start' },
  bulletText: { flex: 1, fontSize: 12, lineHeight: 17 },
  onlineStoreNote: { fontSize: 11.5, lineHeight: 17, marginBottom: 16 },
});
