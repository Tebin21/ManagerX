import React from 'react';
import { Alert, Switch } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import { SettingSection } from '@/components/settings/SettingSection';
import { SettingRow } from '@/components/settings/SettingRow';
import { useLanguageStore } from '@/store/languageStore';
import { useMainNavStore, type MainNavTab } from '@/store/mainNavStore';

export function HubTabsVisibilityCard() {
  const router = useRouter();
  const lang = useLanguageStore((s) => s.language);
  const visibleHubTabs = useMainNavStore((s) => s.visibleHubTabs);
  const setHubTabVisible = useMainNavStore((s) => s.setHubTabVisible);

  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const items: Array<{
    key: MainNavTab;
    icon: 'grid' | 'rocket' | 'hardware-chip';
    color: string;
    label: string;
    sub: string;
  }> = [
    {
      key: 'dashboard',
      icon: 'grid',
      color: '#D4AF37',
      label: isAr ? 'الرئيسية (المتجر)' : isKu ? 'داشبۆرد' : 'Dashboard',
      sub: isAr ? 'المبيعات والمخزون والتقارير' : isKu ? 'فرۆشتن، کۆگا، قەرز و ڕاپۆرتەکان' : 'POS, inventory & reports',
    },
    {
      key: 'sponsor',
      icon: 'rocket',
      color: '#10B981',
      label: isAr ? 'السبونسر' : isKu ? 'سپۆنسەر' : 'Sponsor',
      sub: isAr ? 'الحملات الإعلانية والمحفظة' : isKu ? 'بەڕێوەبردنی ڕیکلام و باڵانس' : 'Ad campaigns & wallet',
    },
    {
      key: 'bot',
      icon: 'hardware-chip',
      color: '#8B5CF6',
      label: isAr ? 'بوتي الذكي' : isKu ? 'بۆتەکەم' : 'My Bot',
      sub: isAr ? 'الرد التلقائي والنشر بالذكاء الاصطناعي' : isKu ? 'وەڵامدانەوە و بڵاوکردنەوەی زیرەک' : 'AI auto-reply & posting',
    },
  ];

  const handleToggle = (tab: MainNavTab, nextValue: boolean) => {
    const ok = setHubTabVisible(tab, nextValue);
    if (!ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      Alert.alert(
        isAr ? 'تنبيه' : isKu ? 'ئاگاداری' : 'Notice',
        isAr
          ? 'يجب أن يبقى قسم واحد على الأقل مفعّلاً.'
          : isKu
          ? 'دەبێت لایەنی کەم یەک بەش کراوە بێت.'
          : 'At least one section must remain visible.'
      );
      return;
    }
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <SettingSection title={isAr ? 'أقسام التنقل الرئيسية' : isKu ? 'پیشاندانی بەشە سەرەکییەکان' : 'Main Navigation Sections'}>
      {items.map((item) => {
        const enabled = visibleHubTabs?.[item.key] !== false;
        return (
          <SettingRow
            key={item.key}
            icon={item.icon}
            color={item.color}
            label={item.label}
            sub={item.sub}
            chevron={false}
            onPress={() => handleToggle(item.key, !enabled)}
            rightElement={
              <Switch
                value={enabled}
                onValueChange={(val) => handleToggle(item.key, val)}
                trackColor={{ false: '#475569', true: '#D4AF37' }}
                thumbColor="#FFFFFF"
              />
            }
          />
        );
      })}
    </SettingSection>
  );
}
