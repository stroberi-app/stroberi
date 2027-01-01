import { ActionSheetProvider } from '@expo/react-native-action-sheet';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { TamaguiProvider } from 'tamagui';
import '@tamagui/native/setup-zeego';
import '../tamagui-web.css';
// Configures dayjs plugins and locale (Monday week start) before any screen renders.
import '../lib/date';

import { DatabaseProvider } from '@nozbe/watermelondb/react';
import { useFonts } from 'expo-font';
import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { database } from '../database';
import type { TransactionModel } from '../database/transaction-model';
import { useDefaultCurrency } from '../hooks/useDefaultCurrency';
import { useRecurringTransactions } from '../hooks/useRecurringTransactions';
import { RevenueCatProvider } from '../hooks/useRevenueCat';
import { useSeedCategories } from '../hooks/useSeedCategories';
import { shouldShowOnboarding } from '../lib/onboarding';
import { ensureFirstLaunchTimestamp } from '../lib/reviewPrompt';
import { STORAGE_KEYS } from '../lib/storageKeys';
import config from '../tamagui.config';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({
  duration: 500,
  fade: true,
});
export default function RootLayout() {
  const [interLoaded, interError] = useFonts({
    Inter: require('@tamagui/font-inter/otf/Inter-Medium.otf'),
    InterBold: require('@tamagui/font-inter/otf/Inter-Bold.otf'),
  });
  const { defaultCurrency } = useDefaultCurrency();

  useEffect(() => {
    if (interLoaded || interError) {
      SplashScreen.hideAsync();
    }
  }, [interLoaded, interError]);

  useEffect(() => {
    void ensureFirstLaunchTimestamp(database).catch(() => {});
  }, []);

  useSeedCategories();
  useRecurringTransactions(defaultCurrency);

  if (!interLoaded && !interError) {
    return null;
  }

  return <RootLayoutNav />;
}

function OnboardingGate() {
  const router = useRouter();
  const pathname = usePathname();
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    if (hasCheckedRef.current) {
      return;
    }
    hasCheckedRef.current = true;

    const checkOnboarding = async () => {
      try {
        const [storedCompleted, transactionCount] = await Promise.all([
          database.localStorage.get(STORAGE_KEYS.ONBOARDING_COMPLETED),
          database.get<TransactionModel>('transactions').query().fetchCount(),
        ]);

        if (shouldShowOnboarding({ storedCompleted, transactionCount })) {
          if (pathname !== '/onboarding') {
            router.replace('/onboarding');
          }
        } else if (storedCompleted !== 'true' && transactionCount > 0) {
          await database.localStorage.set(STORAGE_KEYS.ONBOARDING_COMPLETED, 'true');
        }
      } catch {
        // Non-fatal: continue directly into main tabs.
      }
    };

    void checkOnboarding();
  }, [pathname, router]);

  return null;
}

function RootLayoutNav() {
  return (
    <GestureHandlerRootView style={style}>
      <KeyboardProvider>
        <TamaguiProvider config={config} defaultTheme="dark">
          <RevenueCatProvider>
            <ActionSheetProvider>
              <DatabaseProvider database={database}>
                <BottomSheetModalProvider>
                  <StatusBar style="light" />
                  <OnboardingGate />
                  <Stack>
                    <Stack.Screen name="(tabs)" options={tabsOptions} />
                    <Stack.Screen name="onboarding" options={onboardingOptions} />
                    <Stack.Screen name="create-transaction" options={options} />
                    <Stack.Screen name="select-category" options={options} />
                    <Stack.Screen name="edit-category" options={options} />
                    <Stack.Screen name="paywall" options={options} />
                  </Stack>
                </BottomSheetModalProvider>
              </DatabaseProvider>
            </ActionSheetProvider>
          </RevenueCatProvider>
        </TamaguiProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const style = { flex: 1 };

const options = {
  presentation: 'modal',
  header: () => null,
} as const;

const tabsOptions = {
  headerShown: false,
};

const onboardingOptions = {
  headerShown: false,
  gestureEnabled: false,
} as const;
