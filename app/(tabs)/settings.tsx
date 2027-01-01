import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import {
  Bell,
  Crown,
  DollarSign,
  FolderInput,
  FolderOutput,
  HardDrive,
  PiggyBank,
  Plane,
  RefreshCcw,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Star,
  Tags,
  TrendingUp,
  Wallet,
} from '@tamagui/lucide-icons-2';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, Text, View, YGroup } from 'tamagui';
import { CurrencySelect } from '../../components/CurrencySelect';
import { Switch } from '../../components/Switch';
import { SettingsItem } from '../../components/settings/SettingsItem';
import { ExportDataSheet } from '../../components/sheet/ExportDataSheet';
import { FullBackupSheet } from '../../components/sheet/FullBackupSheet';
import { ImportCSVSheet } from '../../components/sheet/ImportCSVSheet';
import { ManageRecurringTransactionsSheet } from '../../components/sheet/ManageRecurringTransactionsSheet';
import { NotificationsSettingsSheet } from '../../components/sheet/NotificationsSettingsSheet';
import { SavingsRateTargetSheet } from '../../components/sheet/SavingsRateTargetSheet';
import { ShortcutsSetupSheet } from '../../components/sheet/ShortcutsSetupSheet';
import {
  TransactionPreviewSheet,
  type TransactionPreviewSheetRef,
} from '../../components/sheet/TransactionPreviewSheet';
import { useAdvancedAnalyticsEnabled } from '../../hooks/useAdvancedAnalyticsEnabled';
import { useBudgetingEnabled } from '../../hooks/useBudgetingEnabled';
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency';
import { useRevenueCat } from '../../hooks/useRevenueCat';
import { useSavingsRateEnabled } from '../../hooks/useSavingsRateEnabled';
import { useSavingsRateTarget } from '../../hooks/useSavingsRateTarget';
import useToast from '../../hooks/useToast';
import type { ExportDateRange } from '../../hooks/useTransactionExport';
import { useTripsEnabled } from '../../hooks/useTripsEnabled';
import { formatPurchasesError, hasActiveProEntitlement } from '../../lib/revenuecat';
import { openStoreReview } from '../../lib/reviewPrompt';

export default function SettingsScreen() {
  const { top } = useSafeAreaInsets();
  const manageRecurringSheetRef = React.useRef<BottomSheetModal | null>(null);
  const currencySheetRef = React.useRef<BottomSheetModal | null>(null);
  const exportDataSheetRef = React.useRef<BottomSheetModal | null>(null);
  const transactionPreviewSheetRef = React.useRef<TransactionPreviewSheetRef | null>(
    null
  );
  const importCsvSheetRef = React.useRef<BottomSheetModal | null>(null);
  const fullBackupSheetRef = React.useRef<BottomSheetModal | null>(null);
  const notificationsSheetRef = React.useRef<BottomSheetModal | null>(null);
  const shortcutsSetupSheetRef = React.useRef<BottomSheetModal | null>(null);
  const savingsRateTargetSheetRef = React.useRef<BottomSheetModal | null>(null);
  const { setDefaultCurrency, defaultCurrency, currency, isUpdatingCurrency } =
    useDefaultCurrency();
  const { budgetingEnabled, setBudgetingEnabled } = useBudgetingEnabled();
  const { tripsEnabled, setTripsEnabled } = useTripsEnabled();
  const { advancedAnalyticsEnabled, setAdvancedAnalyticsEnabled } =
    useAdvancedAnalyticsEnabled();
  const { savingsRateEnabled } = useSavingsRateEnabled();
  const { savingsRateTarget } = useSavingsRateTarget();
  const {
    hasPro,
    isLoading: isRevenueCatLoading,
    isPurchasing: isSubscriptionBusy,
    isRestoring,
    restorePurchases,
    openCustomerCenter,
  } = useRevenueCat();
  const toast = useToast();
  const [isTogglingFeature, setIsTogglingFeature] = useState(false);

  const router = useRouter();

  const handleOpenPaywall = () => {
    router.push({ pathname: '/paywall', params: { source: 'settings' } });
  };

  const handleRestorePurchases = async () => {
    if (isRestoring || isSubscriptionBusy) {
      return;
    }

    try {
      const restoredInfo = await restorePurchases();
      if (hasActiveProEntitlement(restoredInfo)) {
        toast.show({
          title: 'Purchases Restored',
          message: 'Stroberi Pro is active on this device.',
          preset: 'done',
          haptic: 'success',
        });
      } else {
        Alert.alert(
          'No Purchases Found',
          'No active Stroberi Pro purchase was found for this store account.'
        );
      }
    } catch (err) {
      Alert.alert('Restore Failed', formatPurchasesError(err));
    }
  };

  const handleManageSubscription = async () => {
    if (isSubscriptionBusy) {
      return;
    }

    try {
      await openCustomerCenter();
    } catch (err) {
      Alert.alert('Manage Subscription', formatPurchasesError(err));
    }
  };

  const handleBudgetingToggle = async () => {
    if (isTogglingFeature) return;
    setIsTogglingFeature(true);
    try {
      await setBudgetingEnabled(!budgetingEnabled);
    } finally {
      setIsTogglingFeature(false);
    }
  };

  const handleTripsToggle = async () => {
    if (isTogglingFeature) return;
    setIsTogglingFeature(true);
    try {
      await setTripsEnabled(!tripsEnabled);
    } finally {
      setIsTogglingFeature(false);
    }
  };

  const handleAnalyticsToggle = async () => {
    if (isTogglingFeature) return;
    setIsTogglingFeature(true);
    try {
      await setAdvancedAnalyticsEnabled(!advancedAnalyticsEnabled);
    } finally {
      setIsTogglingFeature(false);
    }
  };

  const handleViewTransactions = (dateRange: ExportDateRange) => {
    exportDataSheetRef.current?.dismiss();
    transactionPreviewSheetRef.current?.present(dateRange);
  };

  const handleBackToExport = () => {
    transactionPreviewSheetRef.current?.dismiss();
    exportDataSheetRef.current?.present();
  };

  return (
    <>
      <ScrollView
        paddingTop={top || '$2'}
        backgroundColor={'$bgPrimary'}
        paddingHorizontal={'$2'}
      >
        <Text fontSize={'$8'} fontWeight={'bold'} marginBottom={'$4'}>
          Settings
        </Text>

        <Text fontSize={'$7'} marginBottom={'$2'}>
          Stroberi Pro
        </Text>
        <YGroup marginBottom={'$4'}>
          <SettingsItem
            label={hasPro ? 'Stroberi Pro' : 'Upgrade to Stroberi Pro'}
            IconComponent={hasPro ? ShieldCheck : Crown}
            rightLabel={hasPro ? 'Active' : 'Free'}
            isLoading={isRevenueCatLoading}
            onPress={hasPro ? handleManageSubscription : handleOpenPaywall}
          />
          {hasPro && (
            <SettingsItem
              label={'Manage Subscription'}
              IconComponent={Crown}
              rightLabel={''}
              isLoading={isSubscriptionBusy}
              onPress={handleManageSubscription}
            />
          )}
          <SettingsItem
            label={'Restore Purchases'}
            IconComponent={RefreshCcw}
            rightLabel={''}
            isLoading={isRestoring}
            onPress={handleRestorePurchases}
          />
        </YGroup>

        <Text fontSize={'$7'} marginBottom={'$2'}>
          General
        </Text>
        <YGroup>
          <SettingsItem
            label={'Default Currency'}
            IconComponent={DollarSign}
            rightLabel={defaultCurrency ?? 'Select'}
            isLoading={isUpdatingCurrency}
            onPress={() => {
              currencySheetRef.current?.present();
            }}
          />
          <SettingsItem
            label={'Manage Categories'}
            IconComponent={Tags}
            rightLabel={''}
            onPress={() => {
              router.push({ pathname: '/select-category', params: { mode: 'manage' } });
            }}
          />
          <SettingsItem
            label={'Recurring Transactions'}
            IconComponent={RefreshCw}
            rightLabel={''}
            onPress={() => {
              manageRecurringSheetRef.current?.present();
            }}
          />
          <SettingsItem
            label={'Savings Rate'}
            IconComponent={PiggyBank}
            rightLabel={savingsRateEnabled ? `${savingsRateTarget}%` : 'Off'}
            onPress={() => {
              savingsRateTargetSheetRef.current?.present();
            }}
          />
          <SettingsItem
            label={'Notifications'}
            IconComponent={Bell}
            rightLabel={''}
            onPress={() => {
              notificationsSheetRef.current?.present();
            }}
          />
        </YGroup>

        <View
          marginTop="$4"
          marginBottom="$2"
          padding="$3"
          borderRadius="$4"
          backgroundColor="$gray2"
          borderWidth={1}
          borderColor="$gray4"
        >
          <Text fontSize="$5" fontWeight="600" marginBottom="$2" color="$gray11">
            Tabs & Features
          </Text>
          <YGroup>
            <YGroup.Item>
              <View
                flexDirection="row"
                alignItems="center"
                justifyContent="space-between"
                padding="$3"
                backgroundColor="$gray3"
                borderRadius="$3"
                borderWidth={1}
                borderColor="$gray5"
              >
                <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                  <View
                    backgroundColor="$stroberi"
                    borderRadius="$2"
                    padding="$2"
                    width={32}
                    height={32}
                    justifyContent="center"
                    alignItems="center"
                  >
                    <Wallet size={18} color="white" />
                  </View>
                  <View flex={1}>
                    <Text fontSize="$4" fontWeight="500" color="white">
                      Enable Budgeting
                    </Text>
                    <Text fontSize="$2" color="$gray9">
                      Show budgets tab and features
                    </Text>
                  </View>
                </View>
                <Switch
                  checked={budgetingEnabled}
                  onCheckedChange={handleBudgetingToggle}
                >
                  <Switch.Thumb />
                </Switch>
              </View>
            </YGroup.Item>
            <YGroup.Item>
              <View
                flexDirection="row"
                alignItems="center"
                justifyContent="space-between"
                padding="$3"
                backgroundColor="$gray3"
                borderRadius="$3"
                borderWidth={1}
                borderColor="$gray5"
              >
                <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                  <View
                    backgroundColor="$stroberi"
                    borderRadius="$2"
                    padding="$2"
                    width={32}
                    height={32}
                    justifyContent="center"
                    alignItems="center"
                  >
                    <Plane size={18} color="white" />
                  </View>
                  <View flex={1}>
                    <Text fontSize="$4" fontWeight="500" color="white">
                      Enable Trips
                    </Text>
                    <Text fontSize="$2" color="$gray9">
                      Track spending by trip
                    </Text>
                  </View>
                </View>
                <Switch checked={tripsEnabled} onCheckedChange={handleTripsToggle}>
                  <Switch.Thumb />
                </Switch>
              </View>
            </YGroup.Item>
            <YGroup.Item>
              <View
                flexDirection="row"
                alignItems="center"
                justifyContent="space-between"
                padding="$3"
                backgroundColor="$gray3"
                borderRadius="$3"
                borderWidth={1}
                borderColor="$gray5"
              >
                <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                  <View
                    backgroundColor="$stroberi"
                    borderRadius="$2"
                    padding="$2"
                    width={32}
                    height={32}
                    justifyContent="center"
                    alignItems="center"
                  >
                    <TrendingUp size={18} color="white" />
                  </View>
                  <View flex={1}>
                    <Text fontSize="$4" fontWeight="500" color="white">
                      Advanced Analytics
                    </Text>
                    <Text fontSize="$2" color="$gray9">
                      Deep financial insights & scores
                    </Text>
                  </View>
                </View>
                <Switch
                  checked={advancedAnalyticsEnabled}
                  onCheckedChange={handleAnalyticsToggle}
                >
                  <Switch.Thumb />
                </Switch>
              </View>
            </YGroup.Item>
          </YGroup>
        </View>

        {Platform.OS === 'ios' && (
          <>
            <Text fontSize={'$7'} marginTop="$4" marginBottom={'$2'}>
              Integrations
            </Text>
            <YGroup>
              <SettingsItem
                label={'Apple Wallet Automation'}
                IconComponent={Smartphone}
                rightLabel={''}
                onPress={() => {
                  shortcutsSetupSheetRef.current?.present();
                }}
              />
            </YGroup>
          </>
        )}

        <Text fontSize={'$7'} marginTop="$4" marginBottom={'$2'}>
          Data
        </Text>
        <YGroup>
          <SettingsItem
            label={'Full Backup & Restore'}
            IconComponent={HardDrive}
            rightLabel={hasPro ? '' : 'Pro'}
            onPress={() => {
              fullBackupSheetRef.current?.present();
            }}
          />
          <SettingsItem
            label={'CSV Export'}
            IconComponent={FolderOutput}
            rightLabel={''}
            onPress={() => {
              exportDataSheetRef.current?.present();
            }}
          />
          <SettingsItem
            label={'CSV Import'}
            IconComponent={FolderInput}
            rightLabel={''}
            onPress={() => {
              importCsvSheetRef.current?.present();
            }}
          />
        </YGroup>
        <Text fontSize={'$7'} marginTop="$4" marginBottom={'$2'}>
          Support & Legal
        </Text>
        <YGroup>
          <SettingsItem
            label="Rate Stroberi"
            IconComponent={Star}
            rightLabel=""
            onPress={() => {
              void openStoreReview();
            }}
          />
          <SettingsItem
            label="Privacy Policy"
            onPress={() => {
              router.push({
                pathname: '/webview',
                params: { url: `${BASE_WEBSITE_URL}/privacy-policy` },
              });
            }}
          />
          <SettingsItem
            label="Terms and Conditions"
            onPress={() => {
              router.push({
                pathname: '/webview',
                params: {
                  url: `${BASE_WEBSITE_URL}/terms-and-conditions`,
                },
              });
            }}
          />
        </YGroup>
        <View height={140} />
      </ScrollView>
      <ManageRecurringTransactionsSheet sheetRef={manageRecurringSheetRef} />
      <SavingsRateTargetSheet sheetRef={savingsRateTargetSheetRef} />
      <CurrencySelect
        sheetRef={currencySheetRef}
        onSelect={(selected) => {
          if (isUpdatingCurrency) {
            return;
          }
          setDefaultCurrency(selected.code);
          currencySheetRef.current?.close();
        }}
        selectedCurrency={currency}
      />
      <ExportDataSheet
        sheetRef={exportDataSheetRef}
        onViewTransactions={handleViewTransactions}
      />
      <TransactionPreviewSheet
        ref={transactionPreviewSheetRef}
        onBack={handleBackToExport}
      />
      <ImportCSVSheet sheetRef={importCsvSheetRef} />
      <FullBackupSheet sheetRef={fullBackupSheetRef} />
      <NotificationsSettingsSheet sheetRef={notificationsSheetRef} />
      {Platform.OS === 'ios' && <ShortcutsSetupSheet sheetRef={shortcutsSetupSheetRef} />}
    </>
  );
}

const BASE_WEBSITE_URL = 'https://stroberi.app';
