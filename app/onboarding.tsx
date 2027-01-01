import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import {
  ArrowRight,
  Check,
  Crown,
  DollarSign,
  Plane,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Wallet,
} from '@tamagui/lucide-icons-2';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, Text, View } from 'tamagui';
import { LinkButton } from '../components/button/LinkButton';
import { CurrencySelect } from '../components/CurrencySelect';
import { Switch } from '../components/Switch';
import { ShortcutsSetupSheet } from '../components/sheet/ShortcutsSetupSheet';
import { database } from '../database';
import { useAdvancedAnalyticsEnabled } from '../hooks/useAdvancedAnalyticsEnabled';
import { useBudgetingEnabled } from '../hooks/useBudgetingEnabled';
import { useDefaultCurrency } from '../hooks/useDefaultCurrency';
import { useTripsEnabled } from '../hooks/useTripsEnabled';
import { STORAGE_KEYS } from '../lib/storageKeys';

const TOTAL_STEPS = 3;

export default function OnboardingScreen() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const currencySheetRef = useRef<BottomSheetModal | null>(null);
  const shortcutsSetupSheetRef = useRef<BottomSheetModal | null>(null);

  const { currency, setDefaultCurrency, isUpdatingCurrency } = useDefaultCurrency();
  const { budgetingEnabled, setBudgetingEnabled } = useBudgetingEnabled();
  const { tripsEnabled, setTripsEnabled } = useTripsEnabled();
  const { advancedAnalyticsEnabled, setAdvancedAnalyticsEnabled } =
    useAdvancedAnalyticsEnabled();

  const finishOnboarding = async (openPaywallAfter = false) => {
    await database.localStorage.set(STORAGE_KEYS.ONBOARDING_COMPLETED, 'true');
    if (openPaywallAfter) {
      router.replace('/paywall');
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <>
      <View
        flex={1}
        backgroundColor="$bgPrimary"
        paddingTop={top || '$3'}
        paddingBottom={bottom || '$4'}
        paddingHorizontal="$4"
      >
        <View
          flexDirection="row"
          justifyContent="space-between"
          alignItems="center"
          marginBottom="$4"
        >
          <View flexDirection="row" gap="$2">
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <View
                key={idx}
                height={6}
                width={idx === step ? 28 : 10}
                borderRadius={3}
                backgroundColor={idx <= step ? '$stroberi' : '$gray5'}
              />
            ))}
          </View>

          <Pressable onPress={() => void finishOnboarding(false)} hitSlop={12}>
            <Text fontSize="$3" color="$gray10" fontWeight="600">
              Skip
            </Text>
          </Pressable>
        </View>

        <ScrollView
          flex={1}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          {step === 0 && (
            <View gap="$4" marginTop="$3">
              <View
                width={64}
                height={64}
                borderRadius="$5"
                backgroundColor="$gray3"
                borderWidth={1}
                borderColor="$stroberi"
                alignItems="center"
                justifyContent="center"
              >
                <ShieldCheck size={32} color="$stroberi" />
              </View>

              <Text fontSize="$9" fontWeight="bold" color="white" lineHeight={40}>
                Track your spending, keep your privacy.
              </Text>
              <Text fontSize="$4" color="$gray10" lineHeight={22}>
                All transactions live 100% locally on your phone. No accounts, no bank
                logins, and no cloud servers.
              </Text>

              <View
                marginTop="$3"
                backgroundColor="$gray2"
                borderWidth={1}
                borderColor="$gray5"
                borderRadius="$4"
                padding="$4"
                gap="$3"
              >
                <View flexDirection="row" alignItems="center" gap="$2">
                  <DollarSign size={18} color="$green" />
                  <Text fontSize="$4" fontWeight="bold" color="white">
                    Your Base Currency
                  </Text>
                </View>
                <Text fontSize="$3" color="$gray10">
                  Stroberi supports 36 currencies and converts foreign purchases into your
                  base currency automatically.
                </Text>
                <View
                  flexDirection="row"
                  alignItems="center"
                  justifyContent="space-between"
                  backgroundColor="$gray3"
                  borderRadius="$3"
                  padding="$3"
                >
                  <Text fontSize="$6" fontWeight="bold" color="white">
                    {currency}
                  </Text>
                  <LinkButton
                    backgroundColor="$gray5"
                    color="white"
                    onPress={() => currencySheetRef.current?.present()}
                    disabled={isUpdatingCurrency}
                  >
                    <Text color="white" fontWeight="600">
                      Change
                    </Text>
                  </LinkButton>
                </View>
              </View>
            </View>
          )}

          {step === 1 && (
            <View gap="$4" marginTop="$3">
              <View
                width={64}
                height={64}
                borderRadius="$5"
                backgroundColor="$gray3"
                borderWidth={1}
                borderColor="$green"
                alignItems="center"
                justifyContent="center"
              >
                <Sparkles size={32} color="$green" />
              </View>

              <Text fontSize="$8" fontWeight="bold" color="white">
                Choose your workspace
              </Text>
              <Text fontSize="$4" color="$gray10" lineHeight={22}>
                Pick which tools you want on your tab bar. You can toggle any of these
                anytime in Settings.
              </Text>

              <View gap="$3" marginTop="$2">
                <View
                  flexDirection="row"
                  alignItems="center"
                  justifyContent="space-between"
                  backgroundColor="$gray2"
                  borderWidth={1}
                  borderColor="$gray5"
                  borderRadius="$4"
                  padding="$3.5"
                  gap="$3"
                >
                  <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                    <View
                      backgroundColor="$stroberi"
                      width={36}
                      height={36}
                      borderRadius="$3"
                      alignItems="center"
                      justifyContent="center"
                    >
                      <Wallet size={18} color="white" />
                    </View>
                    <View flex={1}>
                      <Text fontSize="$4" fontWeight="bold" color="white">
                        Budgets
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Weekly, monthly & yearly limits with alerts
                      </Text>
                    </View>
                  </View>
                  <Switch
                    checked={budgetingEnabled}
                    onCheckedChange={() => void setBudgetingEnabled(!budgetingEnabled)}
                  >
                    <Switch.Thumb />
                  </Switch>
                </View>

                <View
                  flexDirection="row"
                  alignItems="center"
                  justifyContent="space-between"
                  backgroundColor="$gray2"
                  borderWidth={1}
                  borderColor="$gray5"
                  borderRadius="$4"
                  padding="$3.5"
                  gap="$3"
                >
                  <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                    <View
                      backgroundColor="$green"
                      width={36}
                      height={36}
                      borderRadius="$3"
                      alignItems="center"
                      justifyContent="center"
                    >
                      <Plane size={18} color="white" />
                    </View>
                    <View flex={1}>
                      <Text fontSize="$4" fontWeight="bold" color="white">
                        Multi-Currency Trips
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Track travel spending separately in 36 currencies
                      </Text>
                    </View>
                  </View>
                  <Switch
                    checked={tripsEnabled}
                    onCheckedChange={() => void setTripsEnabled(!tripsEnabled)}
                  >
                    <Switch.Thumb />
                  </Switch>
                </View>

                <View
                  flexDirection="row"
                  alignItems="center"
                  justifyContent="space-between"
                  backgroundColor="$gray2"
                  borderWidth={1}
                  borderColor="$gray5"
                  borderRadius="$4"
                  padding="$3.5"
                  gap="$3"
                >
                  <View flexDirection="row" alignItems="center" gap="$3" flex={1}>
                    <View
                      backgroundColor="$stroberi"
                      width={36}
                      height={36}
                      borderRadius="$3"
                      alignItems="center"
                      justifyContent="center"
                    >
                      <TrendingUp size={18} color="white" />
                    </View>
                    <View flex={1}>
                      <Text fontSize="$4" fontWeight="bold" color="white">
                        Local Analytics
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Safe-to-Spend, Health Score & Spending Hotspots
                      </Text>
                    </View>
                  </View>
                  <Switch
                    checked={advancedAnalyticsEnabled}
                    onCheckedChange={() =>
                      void setAdvancedAnalyticsEnabled(!advancedAnalyticsEnabled)
                    }
                  >
                    <Switch.Thumb />
                  </Switch>
                </View>
              </View>
            </View>
          )}

          {step === 2 && (
            <View gap="$4" marginTop="$3">
              <View
                width={64}
                height={64}
                borderRadius="$5"
                backgroundColor="$gray3"
                borderWidth={1}
                borderColor="$stroberi"
                alignItems="center"
                justifyContent="center"
              >
                {Platform.OS === 'ios' ? (
                  <Smartphone size={32} color="$stroberi" />
                ) : (
                  <Check size={32} color="$green" />
                )}
              </View>

              {Platform.OS === 'ios' ? (
                <>
                  <Text fontSize="$8" fontWeight="bold" color="white">
                    Auto-log Apple Pay taps
                  </Text>
                  <Text fontSize="$4" color="$gray10" lineHeight={22}>
                    Connect an on-device iOS Shortcut so every Apple Pay purchase logs in
                    the background, auto-categorizes repeat merchants, and links to your
                    active trip — with zero bank logins.
                  </Text>

                  <LinkButton
                    backgroundColor="$gray3"
                    borderWidth={1}
                    borderColor="$stroberi"
                    width="100%"
                    justifyContent="center"
                    paddingVertical="$3.5"
                    height="auto"
                    marginTop="$2"
                    onPress={() => shortcutsSetupSheetRef.current?.present()}
                  >
                    <Smartphone size={18} color="$stroberi" />
                    <Text color="white" fontWeight="bold" fontSize="$4">
                      Set Up Apple Pay Automation
                    </Text>
                  </LinkButton>
                </>
              ) : (
                <>
                  <Text fontSize="$8" fontWeight="bold" color="white">
                    You’re ready to track privately
                  </Text>
                  <Text fontSize="$4" color="$gray10" lineHeight={22}>
                    Log expenses in seconds with smart merchant suggestions, schedule
                    recurring bills, and export CSV or full local backups anytime.
                  </Text>
                </>
              )}

              <View
                marginTop="$3"
                backgroundColor="$gray2"
                borderWidth={1}
                borderColor="$gray5"
                borderRadius="$4"
                padding="$4"
                gap="$2"
              >
                <View flexDirection="row" alignItems="center" gap="$2">
                  <Crown size={16} color="$stroberi" />
                  <Text fontSize="$3" fontWeight="bold" color="white">
                    Free forever core + optional Pro
                  </Text>
                </View>
                <Text fontSize="$2" color="$gray10" lineHeight={18}>
                  Unlimited tracking, categories, recurring bills, CSV export, 1 budget, 1
                  trip, and Safe-to-Spend are free. Upgrade to Pro anytime for unlimited
                  budgets, trips, deep analytics, and full backups.
                </Text>
                <Pressable onPress={() => void finishOnboarding(true)}>
                  <Text fontSize="$2" fontWeight="bold" color="$stroberi" marginTop="$1">
                    Explore Stroberi Pro plans →
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>

        <View gap="$2.5" paddingTop="$2">
          {step < TOTAL_STEPS - 1 ? (
            <LinkButton
              backgroundColor="$stroberi"
              color="white"
              width="100%"
              justifyContent="center"
              paddingVertical="$3.5"
              height="auto"
              onPress={() => setStep((current) => current + 1)}
            >
              <Text color="white" fontWeight="bold" fontSize="$4">
                Continue
              </Text>
              <ArrowRight size={18} color="white" />
            </LinkButton>
          ) : (
            <LinkButton
              backgroundColor="$green"
              color="white"
              width="100%"
              justifyContent="center"
              paddingVertical="$3.5"
              height="auto"
              onPress={() => void finishOnboarding(false)}
            >
              <Text color="white" fontWeight="bold" fontSize="$4">
                Start Tracking
              </Text>
              <ArrowRight size={18} color="white" />
            </LinkButton>
          )}

          {step > 0 && (
            <Pressable
              onPress={() => setStep((current) => Math.max(0, current - 1))}
              style={{ alignItems: 'center', paddingVertical: 8 }}
            >
              <Text fontSize="$3" color="$gray10">
                Back
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <CurrencySelect
        sheetRef={currencySheetRef}
        onSelect={(selected) => {
          void setDefaultCurrency(selected.code);
          currencySheetRef.current?.close();
        }}
        selectedCurrency={currency}
      />
      {Platform.OS === 'ios' && <ShortcutsSetupSheet sheetRef={shortcutsSetupSheetRef} />}
    </>
  );
}
