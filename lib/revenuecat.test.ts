import type { PurchasesOffering, PurchasesPackage } from 'react-native-purchases';
import {
  computeAnnualSavingsPercent,
  findOfferingById,
  formatIntroTrialLabel,
  formatPurchasesError,
  getRevenueCatApiKey,
  hasActiveProEntitlement,
  isPurchaseCancelledError,
  REVENUECAT_ENTITLEMENT_ID,
  resolveProPlans,
} from './revenuecat';

const makePackage = ({
  identifier,
  packageType,
  price,
  priceString,
  pricePerMonthString = null,
  introPrice = null,
}: {
  identifier: string;
  packageType: string;
  price: number;
  priceString: string;
  pricePerMonthString?: string | null;
  introPrice?: {
    price: number;
    periodNumberOfUnits: number;
    periodUnit: string;
    cycles: number;
  } | null;
}): PurchasesPackage =>
  ({
    identifier,
    packageType,
    offeringIdentifier: 'default',
    product: {
      identifier: `stroberi_${identifier}`,
      title: identifier,
      description: '',
      price,
      priceString,
      pricePerMonthString,
      introPrice,
    },
  }) as unknown as PurchasesPackage;

describe('revenuecat helpers', () => {
  describe('getRevenueCatApiKey', () => {
    it('picks platform-specific keys and trims whitespace', () => {
      const env = {
        EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: '  appl_123  ',
        EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: 'goog_456',
      };
      expect(getRevenueCatApiKey('ios', env)).toBe('appl_123');
      expect(getRevenueCatApiKey('android', env)).toBe('goog_456');
      expect(getRevenueCatApiKey('web', env)).toBeNull();
    });

    it('falls back to shared key or returns null when unconfigured', () => {
      expect(
        getRevenueCatApiKey('ios', { EXPO_PUBLIC_REVENUECAT_API_KEY: 'shared_key' })
      ).toBe('shared_key');
      expect(getRevenueCatApiKey('ios', {})).toBeNull();
    });
  });

  describe('hasActiveProEntitlement', () => {
    it('checks the Stroberi Pro entitlement safely', () => {
      expect(hasActiveProEntitlement(null)).toBe(false);
      expect(
        hasActiveProEntitlement({
          entitlements: { active: {} } as never,
        })
      ).toBe(false);
      expect(
        hasActiveProEntitlement({
          entitlements: {
            active: { [REVENUECAT_ENTITLEMENT_ID]: {} },
          } as never,
        })
      ).toBe(true);
    });
  });

  describe('resolveProPlans', () => {
    it('returns fallback plans when offerings are missing', () => {
      const plans = resolveProPlans(null);
      expect(plans.map((p) => p.kind)).toEqual(['annual', 'lifetime', 'monthly']);
      expect(plans.every((p) => p.pkg === null)).toBe(true);
    });

    it('orders Annual, Lifetime, Monthly and calculates annual savings and trial text', () => {
      const offering = {
        identifier: 'default',
        availablePackages: [
          makePackage({
            identifier: 'monthly',
            packageType: 'MONTHLY',
            price: 3.99,
            priceString: '$3.99',
          }),
          makePackage({
            identifier: 'lifetime',
            packageType: 'LIFETIME',
            price: 44.99,
            priceString: '$44.99',
          }),
          makePackage({
            identifier: 'yearly',
            packageType: 'ANNUAL',
            price: 24.99,
            priceString: '$24.99',
            pricePerMonthString: '$2.08',
            introPrice: {
              price: 0,
              periodNumberOfUnits: 7,
              periodUnit: 'DAY',
              cycles: 1,
            },
          }),
        ],
      } as unknown as PurchasesOffering;

      const plans = resolveProPlans(offering);
      expect(plans.map((p) => p.kind)).toEqual(['annual', 'lifetime', 'monthly']);
      expect(plans[0].badge).toBe('Save 48%');
      expect(plans[0].trialLabel).toBe('7-day free trial');
      expect(plans[0].subtitle).toBe('$2.08/mo billed annually');
      expect(plans[1].badge).toBe('No Subscription');
      expect(plans[1].priceString).toBe('$44.99');
      expect(plans[2].priceString).toBe('$3.99');
    });

    it('supports default $rc_* RevenueCat package identifiers', () => {
      const offering = {
        identifier: 'default',
        availablePackages: [
          makePackage({
            identifier: '$rc_annual',
            packageType: 'CUSTOM',
            price: 19.99,
            priceString: '$19.99',
          }),
          makePackage({
            identifier: '$rc_lifetime',
            packageType: 'CUSTOM',
            price: 39.99,
            priceString: '$39.99',
          }),
        ],
      } as unknown as PurchasesOffering;

      const plans = resolveProPlans(offering);
      expect(plans.map((p) => p.kind)).toEqual(['annual', 'lifetime']);
      expect(plans[0].badge).toBe('Best Value');
    });
  });

  describe('pricing and error helpers', () => {
    it('computes savings only when meaningful', () => {
      expect(computeAnnualSavingsPercent(24.99, 3.99)).toBe(48);
      expect(computeAnnualSavingsPercent(50, 3.99)).toBeNull();
      expect(computeAnnualSavingsPercent(0, 3.99)).toBeNull();
    });

    it('formats free intro trials and ignores paid intro offers', () => {
      expect(
        formatIntroTrialLabel({
          price: 0,
          periodNumberOfUnits: 7,
          periodUnit: 'DAY',
          cycles: 1,
        })
      ).toBe('7-day free trial');
      expect(
        formatIntroTrialLabel({
          price: 0.99,
          periodNumberOfUnits: 1,
          periodUnit: 'MONTH',
          cycles: 1,
        })
      ).toBeNull();
    });

    it('finds requested offering or falls back to current', () => {
      const fallback = { identifier: 'promo' } as PurchasesOffering;
      const target = { identifier: 'default' } as PurchasesOffering;
      expect(
        findOfferingById({ current: fallback, all: { default: target } }, 'default')
      ).toBe(target);
      expect(findOfferingById({ current: fallback, all: {} }, 'default')).toBe(fallback);
    });

    it('detects cancelled purchases and formats error messages', () => {
      expect(isPurchaseCancelledError({ userCancelled: true })).toBe(true);
      expect(isPurchaseCancelledError({ code: 1 })).toBe(true);
      expect(isPurchaseCancelledError({ code: '1' })).toBe(true);
      expect(isPurchaseCancelledError({ code: 2 })).toBe(false);
      expect(formatPurchasesError({ message: 'Store unavailable' })).toBe(
        'Store unavailable'
      );
      expect(formatPurchasesError(null)).toBe('Something went wrong. Please try again.');
    });
  });
});
