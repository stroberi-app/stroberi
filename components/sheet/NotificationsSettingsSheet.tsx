import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { Bell, Calendar, ShieldCheck, Wallet } from '@tamagui/lucide-icons-2';
import type React from 'react';
import { useMemo, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, View } from 'tamagui';
import { useFeatureFlag } from '../../hooks/useFeatureFlag';
import {
  ensureNotificationPermission,
  syncScheduledLocalNotifications,
} from '../../lib/notifications';
import { STORAGE_KEYS } from '../../lib/storageKeys';
import { CustomBackdrop } from '../CustomBackdrop';
import { Switch } from '../Switch';
import { backgroundStyle, handleIndicatorStyle } from './constants';

type NotificationsSettingsSheetProps = {
  sheetRef: React.RefObject<BottomSheetModal | null>;
};

export const NotificationsSettingsSheet = ({
  sheetRef,
}: NotificationsSettingsSheetProps) => {
  const { bottom } = useSafeAreaInsets();
  const snapPoints = useMemo(() => ['62%'], []);
  const [isUpdating, setIsUpdating] = useState(false);

  const { value: budgetAlertsEnabled, setValue: setBudgetAlertsEnabled } = useFeatureFlag(
    STORAGE_KEYS.NOTIFICATIONS_BUDGET_ALERTS_ENABLED,
    false
  );
  const { value: weeklyRecapEnabled, setValue: setWeeklyRecapEnabled } = useFeatureFlag(
    STORAGE_KEYS.NOTIFICATIONS_WEEKLY_RECAP_ENABLED,
    false
  );
  const { value: dailyReminderEnabled, setValue: setDailyReminderEnabled } =
    useFeatureFlag(STORAGE_KEYS.NOTIFICATIONS_DAILY_REMINDER_ENABLED, false);

  const promptOpenSettings = () => {
    Alert.alert(
      'Notifications Disabled',
      'Enable notifications for Stroberi in your device settings to receive local budget alerts and reminders.',
      [
        { text: 'Not Now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => void Linking.openSettings() },
      ]
    );
  };

  const handleToggleBudgetAlerts = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const next = !budgetAlertsEnabled;
      if (next && !(await ensureNotificationPermission())) {
        promptOpenSettings();
        return;
      }
      await setBudgetAlertsEnabled(next);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleWeeklyRecap = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const next = !weeklyRecapEnabled;
      if (next && !(await ensureNotificationPermission())) {
        promptOpenSettings();
        return;
      }
      await setWeeklyRecapEnabled(next);
      await syncScheduledLocalNotifications({
        weeklyRecapEnabled: next,
        dailyReminderEnabled,
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleDailyReminder = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const next = !dailyReminderEnabled;
      if (next && !(await ensureNotificationPermission())) {
        promptOpenSettings();
        return;
      }
      await setDailyReminderEnabled(next);
      await syncScheduledLocalNotifications({
        weeklyRecapEnabled,
        dailyReminderEnabled: next,
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={CustomBackdrop}
      handleIndicatorStyle={handleIndicatorStyle}
      backgroundStyle={backgroundStyle}
    >
      <BottomSheetView style={{ flex: 1 }}>
        <BottomSheetScrollView
          style={{ paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingBottom: bottom + 20 }}
        >
          <Text fontSize="$7" fontWeight="bold" color="white" marginBottom="$2">
            Local Notifications
          </Text>
          <Text fontSize="$3" color="$gray10" lineHeight={20} marginBottom="$4">
            Scheduled and evaluated strictly on your device — zero remote push servers or
            tracking.
          </Text>

          <View gap="$3">
            <View
              flexDirection="row"
              alignItems="center"
              justifyContent="space-between"
              padding="$3.5"
              backgroundColor="$gray3"
              borderRadius="$4"
              borderWidth={1}
              borderColor="$gray5"
              gap="$3"
            >
              <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                <View
                  backgroundColor="$stroberi"
                  borderRadius="$2"
                  width={34}
                  height={34}
                  alignItems="center"
                  justifyContent="center"
                >
                  <Wallet size={18} color="white" />
                </View>
                <View flex={1}>
                  <Text fontSize="$4" fontWeight="bold" color="white">
                    Budget Threshold Alerts
                  </Text>
                  <Text fontSize="$2" color="$gray10">
                    Notify when a budget hits its warning threshold or exceeds 100%
                  </Text>
                </View>
              </View>
              <Switch
                checked={budgetAlertsEnabled}
                onCheckedChange={() => void handleToggleBudgetAlerts()}
              >
                <Switch.Thumb />
              </Switch>
            </View>

            <View
              flexDirection="row"
              alignItems="center"
              justifyContent="space-between"
              padding="$3.5"
              backgroundColor="$gray3"
              borderRadius="$4"
              borderWidth={1}
              borderColor="$gray5"
              gap="$3"
            >
              <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                <View
                  backgroundColor="$green"
                  borderRadius="$2"
                  width={34}
                  height={34}
                  alignItems="center"
                  justifyContent="center"
                >
                  <Calendar size={18} color="white" />
                </View>
                <View flex={1}>
                  <Text fontSize="$4" fontWeight="bold" color="white">
                    Weekly Spending Recap
                  </Text>
                  <Text fontSize="$2" color="$gray10">
                    Sundays at 6:00 PM — review weekly spend & Safe-to-Spend
                  </Text>
                </View>
              </View>
              <Switch
                checked={weeklyRecapEnabled}
                onCheckedChange={() => void handleToggleWeeklyRecap()}
              >
                <Switch.Thumb />
              </Switch>
            </View>

            <View
              flexDirection="row"
              alignItems="center"
              justifyContent="space-between"
              padding="$3.5"
              backgroundColor="$gray3"
              borderRadius="$4"
              borderWidth={1}
              borderColor="$gray5"
              gap="$3"
            >
              <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                <View
                  backgroundColor="$gray5"
                  borderRadius="$2"
                  width={34}
                  height={34}
                  alignItems="center"
                  justifyContent="center"
                >
                  <Bell size={18} color="white" />
                </View>
                <View flex={1}>
                  <Text fontSize="$4" fontWeight="bold" color="white">
                    Daily Logging Reminder
                  </Text>
                  <Text fontSize="$2" color="$gray10">
                    Daily at 8:30 PM — gentle nudge to log cash & card spending
                  </Text>
                </View>
              </View>
              <Switch
                checked={dailyReminderEnabled}
                onCheckedChange={() => void handleToggleDailyReminder()}
              >
                <Switch.Thumb />
              </Switch>
            </View>
          </View>

          <View
            flexDirection="row"
            alignItems="center"
            gap="$2"
            backgroundColor="$gray2"
            borderRadius="$3"
            padding="$3"
            marginTop="$4"
          >
            <ShieldCheck size={18} color="$green" />
            <Text fontSize="$2" color="$gray10" flex={1} lineHeight={18}>
              All alerts are generated locally on your phone without ever leaving your
              device.
            </Text>
          </View>
        </BottomSheetScrollView>
      </BottomSheetView>
    </BottomSheetModal>
  );
};
