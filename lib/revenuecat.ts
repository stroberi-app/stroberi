import type {
  CustomerInfo,
  PurchasesIntroPrice,
  PurchasesOffering,
  PurchasesOfferings,
  PurchasesPackage,
} from 'react-native-purchases';

export const REVENUECAT_ENTITLEMENT_ID = 'Stroberi Pro';
export const REVENUECAT_OFFERING_ID = 'default';

export const PRO_PLAN_KINDS = ['annual', 'lifetime', 'monthly'] as const;
export type ProPlanKind = (typeof PRO_PLAN_KINDS)[number];

export const REVENUECAT_PACKAGE_IDS = ['monthly', 'yearly', 'lifetime'] as const;
export type RevenueCatPackageId = (typeof REVENUECAT_PACKAGE_IDS)[number];

export type ResolvedProPlan = {
  kind: ProPlanKind;
  title: string;
  subtitle: string;
  priceString: string;
  billingCaption: string;
  badge: string | null;
  trialLabel: string | null;
  pkg: PurchasesPackage | null;
};

export const getRevenueCatApiKey = (platform: string): string | null => {
  // Expo inlines public variables only from direct process.env accesses.
  const raw =
    platform === 'ios'
      ? (process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ??
        process.env.EXPO_PUBLIC_REVENUECAT_API_KEY)
      : platform === 'android'
        ? (process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ??
          process.env.EXPO_PUBLIC_REVENUECAT_API_KEY)
        : null;

  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
};

export const hasActiveProEntitlement = (
  customerInfo: Pick<CustomerInfo, 'entitlements'> | null | undefined
): boolean => Boolean(customerInfo?.entitlements.active[REVENUECAT_ENTITLEMENT_ID]);

export const findOfferingById = (
  offerings: PurchasesOfferings | null | undefined,
  offeringId: string = REVENUECAT_OFFERING_ID
): PurchasesOffering | null => {
  if (!offerings) {
    return null;
  }
  if (offerings.current?.identifier === offeringId) {
    return offerings.current;
  }
  return offerings.all?.[offeringId] ?? offerings.current ?? null;
};

const classifyPackageKind = (pkg: PurchasesPackage): ProPlanKind | null => {
  const id = pkg.identifier.toLowerCase();
  const type = String(pkg.packageType).toUpperCase();

  if (type === 'ANNUAL' || id === 'yearly' || id === 'annual' || id === '$rc_annual') {
    return 'annual';
  }
  if (type === 'LIFETIME' || id === 'lifetime' || id === '$rc_lifetime') {
    return 'lifetime';
  }
  if (type === 'MONTHLY' || id === 'monthly' || id === '$rc_monthly') {
    return 'monthly';
  }
  return null;
};

export const formatIntroTrialLabel = (
  introPrice: Pick<
    PurchasesIntroPrice,
    'price' | 'periodNumberOfUnits' | 'periodUnit' | 'cycles'
  > | null
): string | null => {
  if (introPrice?.price !== 0 || introPrice.periodNumberOfUnits <= 0) {
    return null;
  }

  const totalUnits = introPrice.periodNumberOfUnits * Math.max(1, introPrice.cycles || 1);
  const unitMap: Record<string, string> = {
    DAY: 'day',
    WEEK: 'week',
    MONTH: 'month',
    YEAR: 'year',
  };
  const unit = unitMap[introPrice.periodUnit.toUpperCase()];
  if (!unit) {
    return 'Free trial included';
  }
  return `${totalUnits}-${unit} free trial`;
};

export const computeAnnualSavingsPercent = (
  annualPrice: number | null | undefined,
  monthlyPrice: number | null | undefined
): number | null => {
  if (
    !annualPrice ||
    !monthlyPrice ||
    !Number.isFinite(annualPrice) ||
    !Number.isFinite(monthlyPrice) ||
    annualPrice <= 0 ||
    monthlyPrice <= 0
  ) {
    return null;
  }

  const annualizedMonthly = monthlyPrice * 12;
  if (annualPrice >= annualizedMonthly) {
    return null;
  }

  const percent = Math.round(
    ((annualizedMonthly - annualPrice) / annualizedMonthly) * 100
  );
  return percent >= 5 ? percent : null;
};

const FALLBACK_PLANS: ResolvedProPlan[] = [
  {
    kind: 'annual',
    title: 'Annual',
    subtitle: 'Best value for ongoing budgeting & insights',
    priceString: '$24.99',
    billingCaption: 'per year',
    badge: 'Best Value',
    trialLabel: '7-day free trial',
    pkg: null,
  },
  {
    kind: 'lifetime',
    title: 'Lifetime',
    subtitle: 'Pay once, unlock Stroberi Pro forever',
    priceString: '$44.99',
    billingCaption: 'one-time purchase',
    badge: 'No Subscription',
    trialLabel: null,
    pkg: null,
  },
  {
    kind: 'monthly',
    title: 'Monthly',
    subtitle: 'Flexible month-to-month access',
    priceString: '$3.99',
    billingCaption: 'per month',
    badge: null,
    trialLabel: null,
    pkg: null,
  },
];

export const resolveProPlans = (
  offering: PurchasesOffering | null | undefined
): ResolvedProPlan[] => {
  const packages = offering?.availablePackages ?? [];
  if (packages.length === 0) {
    return FALLBACK_PLANS;
  }

  const byKind = new Map<ProPlanKind, PurchasesPackage>();
  for (const pkg of packages) {
    const kind = classifyPackageKind(pkg);
    if (kind && !byKind.has(kind)) {
      byKind.set(kind, pkg);
    }
  }

  if (byKind.size === 0) {
    return FALLBACK_PLANS;
  }

  const annualPkg = byKind.get('annual') ?? null;
  const monthlyPkg = byKind.get('monthly') ?? null;
  const savingsPercent = computeAnnualSavingsPercent(
    annualPkg?.product.price,
    monthlyPkg?.product.price
  );

  const plans: ResolvedProPlan[] = [];

  if (annualPkg) {
    const monthlyEquivalent = annualPkg.product.pricePerMonthString;
    plans.push({
      kind: 'annual',
      title: 'Annual',
      subtitle: monthlyEquivalent
        ? `${monthlyEquivalent}/mo billed annually`
        : 'Best value for ongoing budgeting & insights',
      priceString: annualPkg.product.priceString,
      billingCaption: 'per year',
      badge: savingsPercent ? `Save ${savingsPercent}%` : 'Best Value',
      trialLabel: formatIntroTrialLabel(annualPkg.product.introPrice),
      pkg: annualPkg,
    });
  }

  const lifetimePkg = byKind.get('lifetime') ?? null;
  if (lifetimePkg) {
    plans.push({
      kind: 'lifetime',
      title: 'Lifetime',
      subtitle: 'Pay once, keep Stroberi Pro forever',
      priceString: lifetimePkg.product.priceString,
      billingCaption: 'one-time purchase',
      badge: 'No Subscription',
      trialLabel: null,
      pkg: lifetimePkg,
    });
  }

  if (monthlyPkg) {
    plans.push({
      kind: 'monthly',
      title: 'Monthly',
      subtitle: 'Cancel anytime in your store settings',
      priceString: monthlyPkg.product.priceString,
      billingCaption: 'per month',
      badge: null,
      trialLabel: formatIntroTrialLabel(monthlyPkg.product.introPrice),
      pkg: monthlyPkg,
    });
  }

  return plans;
};

export const isPurchaseCancelledError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const maybeError = error as { code?: unknown; userCancelled?: unknown };
  if (maybeError.userCancelled === true) {
    return true;
  }
  // RevenueCat PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR is "1" or 1 depending on bridge.
  return maybeError.code === 1 || maybeError.code === '1';
};

export const formatPurchasesError = (error: unknown): string => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string' &&
    (error as { message: string }).message.trim().length > 0
  ) {
    return (error as { message: string }).message;
  }
  return 'Something went wrong. Please try again.';
};
