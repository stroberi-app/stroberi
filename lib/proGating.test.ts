import {
  buildAnalyticsTeaserDescription,
  canCreateBudget,
  canCreateTrip,
  canEnableBudgetRollover,
  FREE_BUDGET_LIMIT,
  FREE_TRIP_LIMIT,
  getPaywallCopy,
  parsePaywallSource,
} from './proGating';

describe('proGating', () => {
  describe('canCreateBudget', () => {
    it('allows free users up to the free budget limit', () => {
      expect(canCreateBudget({ activeBudgetCount: 0, hasPro: false })).toBe(true);
      expect(
        canCreateBudget({ activeBudgetCount: FREE_BUDGET_LIMIT, hasPro: false })
      ).toBe(false);
      expect(canCreateBudget({ activeBudgetCount: 5, hasPro: false })).toBe(false);
    });

    it('allows Pro users unlimited budgets', () => {
      expect(canCreateBudget({ activeBudgetCount: 0, hasPro: true })).toBe(true);
      expect(
        canCreateBudget({ activeBudgetCount: FREE_BUDGET_LIMIT, hasPro: true })
      ).toBe(true);
      expect(canCreateBudget({ activeBudgetCount: 20, hasPro: true })).toBe(true);
    });
  });

  describe('canCreateTrip', () => {
    it('allows free users up to the free active trip limit', () => {
      expect(canCreateTrip({ activeTripCount: 0, hasPro: false })).toBe(true);
      expect(canCreateTrip({ activeTripCount: FREE_TRIP_LIMIT, hasPro: false })).toBe(
        false
      );
    });

    it('allows Pro users unlimited active trips', () => {
      expect(canCreateTrip({ activeTripCount: FREE_TRIP_LIMIT, hasPro: true })).toBe(
        true
      );
      expect(canCreateTrip({ activeTripCount: 10, hasPro: true })).toBe(true);
    });
  });

  describe('canEnableBudgetRollover', () => {
    it('gates enabling rollover behind Pro while preserving existing rollover budgets', () => {
      expect(canEnableBudgetRollover({ hasPro: false })).toBe(false);
      expect(canEnableBudgetRollover({ hasPro: false, alreadyEnabled: true })).toBe(true);
      expect(canEnableBudgetRollover({ hasPro: true, alreadyEnabled: false })).toBe(true);
    });
  });

  describe('parsePaywallSource and getPaywallCopy', () => {
    it('parses known sources and falls back to general for unknown values', () => {
      expect(parsePaywallSource('budgets')).toBe('budgets');
      expect(parsePaywallSource(['analytics', 'trips'])).toBe('analytics');
      expect(parsePaywallSource('unknown')).toBe('general');
      expect(parsePaywallSource(undefined)).toBe('general');
    });

    it('returns distinct contextual headlines for each Pro surface', () => {
      expect(getPaywallCopy('budgets').title).toContain('budgets');
      expect(getPaywallCopy('trips').title).toContain('trips');
      expect(getPaywallCopy('analytics').title).toContain('insights');
      expect(getPaywallCopy('budget_rollover').title).toContain('unused budget');
    });
  });

  describe('buildAnalyticsTeaserDescription', () => {
    it('omits zero counts and pluralizes non-zero local insight counts', () => {
      expect(
        buildAnalyticsTeaserDescription({
          healthGrade: 'B',
          insightCount: 0,
          hotspotCount: 1,
        })
      ).toBe(
        'Financial Health Score (B), 1 spending hotspot, Weekly Recap, and Priority Action Plan — all computed privately on your device.'
      );

      expect(
        buildAnalyticsTeaserDescription({
          healthGrade: 'A',
          insightCount: 3,
          hotspotCount: 2,
        })
      ).toBe(
        'Financial Health Score (A), 3 smart insights, 2 spending hotspots, Weekly Recap, and Priority Action Plan — all computed privately on your device.'
      );
    });
  });
});
