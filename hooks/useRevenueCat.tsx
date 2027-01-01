import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Linking, Platform } from 'react-native';
import Purchases, {
  type CustomerInfo,
  LOG_LEVEL,
  type PurchasesOfferings,
  type PurchasesPackage,
} from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';
import {
  findOfferingById,
  formatPurchasesError,
  getRevenueCatApiKey,
  hasActiveProEntitlement,
  isPurchaseCancelledError,
  REVENUECAT_ENTITLEMENT_ID,
  REVENUECAT_OFFERING_ID,
  type ResolvedProPlan,
  resolveProPlans,
} from '../lib/revenuecat';

type PaywallResult = (typeof PAYWALL_RESULT)[keyof typeof PAYWALL_RESULT];

export type PresentedPaywallResult = {
  paywallResult: PaywallResult;
  customerInfo: CustomerInfo | null;
};

export type RevenueCatContextValue = {
  customerInfo: CustomerInfo | null;
  offerings: PurchasesOfferings | null;
  plans: ResolvedProPlan[];
  hasPro: boolean;
  isConfigured: boolean;
  isLoading: boolean;
  isPurchasing: boolean;
  isRestoring: boolean;
  error: string | null;
  purchasePackage: (pkg: PurchasesPackage) => Promise<CustomerInfo | null>;
  presentHostedPaywall: () => Promise<PresentedPaywallResult | null>;
  restorePurchases: () => Promise<CustomerInfo>;
  openCustomerCenter: () => Promise<void>;
  refreshOfferings: () => Promise<PurchasesOfferings | null>;
};

let configurePromise: Promise<boolean> | null = null;

const ensureRevenueCatConfigured = async (): Promise<boolean> => {
  const apiKey = getRevenueCatApiKey(Platform.OS);
  if (!apiKey) {
    return false;
  }

  if (!configurePromise) {
    configurePromise = (async () => {
      try {
        Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);
        Purchases.configure({ apiKey });
        return true;
      } catch (err) {
        configurePromise = null;
        console.warn('Failed to configure RevenueCat', err);
        return false;
      }
    })();
  }

  return configurePromise;
};

const openPlatformSubscriptionSettings = async () => {
  const url =
    Platform.OS === 'ios'
      ? 'https://apps.apple.com/account/subscriptions'
      : 'https://play.google.com/store/account/subscriptions';
  await Linking.openURL(url);
};

const defaultContextValue: RevenueCatContextValue = {
  customerInfo: null,
  offerings: null,
  plans: resolveProPlans(null),
  hasPro: false,
  isConfigured: false,
  isLoading: false,
  isPurchasing: false,
  isRestoring: false,
  error: null,
  purchasePackage: async () => {
    throw new Error('Subscriptions are not available right now.');
  },
  presentHostedPaywall: async () => null,
  restorePurchases: async () => {
    throw new Error('Subscriptions are not available right now.');
  },
  openCustomerCenter: openPlatformSubscriptionSettings,
  refreshOfferings: async () => null,
};

const RevenueCatContext = createContext<RevenueCatContextValue>(defaultContextValue);

export const RevenueCatProvider = ({ children }: { children: React.ReactNode }) => {
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [offerings, setOfferings] = useState<PurchasesOfferings | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    let listenerAttached = false;

    const listener = (updatedInfo: CustomerInfo) => {
      if (isMounted) {
        setCustomerInfo(updatedInfo);
      }
    };

    const load = async () => {
      try {
        const configured = await ensureRevenueCatConfigured();
        if (!isMounted) {
          return;
        }
        setIsConfigured(configured);

        if (!configured) {
          setError(null);
          return;
        }

        Purchases.addCustomerInfoUpdateListener(listener);
        listenerAttached = true;

        const [info, fetchedOfferings] = await Promise.all([
          Purchases.getCustomerInfo(),
          Purchases.getOfferings(),
        ]);

        if (!isMounted) {
          return;
        }

        setCustomerInfo(info);
        setOfferings(fetchedOfferings);
        setError(null);
      } catch (err) {
        if (isMounted) {
          setError(formatPurchasesError(err));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      isMounted = false;
      if (listenerAttached) {
        Purchases.removeCustomerInfoUpdateListener(listener);
      }
    };
  }, []);

  const refreshOfferings = useCallback(async () => {
    const configured = await ensureRevenueCatConfigured();
    setIsConfigured(configured);
    if (!configured) {
      return null;
    }

    const fetchedOfferings = await Purchases.getOfferings();
    setOfferings(fetchedOfferings);
    setError(null);
    return fetchedOfferings;
  }, []);

  const purchasePackage = useCallback(async (pkg: PurchasesPackage) => {
    const configured = await ensureRevenueCatConfigured();
    if (!configured) {
      throw new Error(
        'In-app purchases are not configured in this build. Please update Stroberi or try again later.'
      );
    }

    setIsPurchasing(true);
    try {
      const { customerInfo: updatedInfo } = await Purchases.purchasePackage(pkg);
      setCustomerInfo(updatedInfo);
      setError(null);
      return updatedInfo;
    } catch (err) {
      if (isPurchaseCancelledError(err)) {
        return null;
      }
      setError(formatPurchasesError(err));
      throw err;
    } finally {
      setIsPurchasing(false);
    }
  }, []);

  const presentHostedPaywall =
    useCallback(async (): Promise<PresentedPaywallResult | null> => {
      const configured = await ensureRevenueCatConfigured();
      if (!configured) {
        return null;
      }

      setIsPurchasing(true);
      try {
        let offeringToPresent = findOfferingById(offerings, REVENUECAT_OFFERING_ID);
        if (!offeringToPresent) {
          const refreshedOfferings = await refreshOfferings();
          offeringToPresent = findOfferingById(
            refreshedOfferings,
            REVENUECAT_OFFERING_ID
          );
        }

        const paywallResult = await RevenueCatUI.presentPaywallIfNeeded({
          offering: offeringToPresent ?? undefined,
          requiredEntitlementIdentifier: REVENUECAT_ENTITLEMENT_ID,
        });

        if (
          paywallResult === PAYWALL_RESULT.CANCELLED ||
          paywallResult === PAYWALL_RESULT.NOT_PRESENTED
        ) {
          return null;
        }

        let updatedInfo: CustomerInfo | null = null;
        if (
          paywallResult === PAYWALL_RESULT.PURCHASED ||
          paywallResult === PAYWALL_RESULT.RESTORED
        ) {
          updatedInfo = await Purchases.getCustomerInfo();
          setCustomerInfo(updatedInfo);
          setError(null);
        }

        return {
          paywallResult,
          customerInfo: updatedInfo,
        };
      } catch (err) {
        if (isPurchaseCancelledError(err)) {
          return null;
        }
        setError(formatPurchasesError(err));
        throw err;
      } finally {
        setIsPurchasing(false);
      }
    }, [offerings, refreshOfferings]);

  const restorePurchases = useCallback(async () => {
    const configured = await ensureRevenueCatConfigured();
    if (!configured) {
      throw new Error('In-app purchases are not configured in this build.');
    }

    setIsRestoring(true);
    try {
      const restoredInfo = await Purchases.restorePurchases();
      setCustomerInfo(restoredInfo);
      setError(null);
      return restoredInfo;
    } catch (err) {
      setError(formatPurchasesError(err));
      throw err;
    } finally {
      setIsRestoring(false);
    }
  }, []);

  const openCustomerCenter = useCallback(async () => {
    const configured = await ensureRevenueCatConfigured();
    if (!configured) {
      await openPlatformSubscriptionSettings();
      return;
    }

    setIsPurchasing(true);
    try {
      await RevenueCatUI.presentCustomerCenter();
    } catch {
      await openPlatformSubscriptionSettings();
    } finally {
      setIsPurchasing(false);
    }
  }, []);

  const hasPro = useMemo(() => hasActiveProEntitlement(customerInfo), [customerInfo]);

  const plans = useMemo(
    () => resolveProPlans(findOfferingById(offerings, REVENUECAT_OFFERING_ID)),
    [offerings]
  );

  const value = useMemo<RevenueCatContextValue>(
    () => ({
      customerInfo,
      offerings,
      plans,
      hasPro,
      isConfigured,
      isLoading,
      isPurchasing,
      isRestoring,
      error,
      purchasePackage,
      presentHostedPaywall,
      restorePurchases,
      openCustomerCenter,
      refreshOfferings,
    }),
    [
      customerInfo,
      offerings,
      plans,
      hasPro,
      isConfigured,
      isLoading,
      isPurchasing,
      isRestoring,
      error,
      purchasePackage,
      presentHostedPaywall,
      restorePurchases,
      openCustomerCenter,
      refreshOfferings,
    ]
  );

  return (
    <RevenueCatContext.Provider value={value}>{children}</RevenueCatContext.Provider>
  );
};

export const useRevenueCat = () => useContext(RevenueCatContext);
