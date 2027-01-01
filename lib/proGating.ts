export const FREE_BUDGET_LIMIT = 1;
export const FREE_TRIP_LIMIT = 1;

export const PAYWALL_SOURCES = [
  'general',
  'budgets',
  'trips',
  'analytics',
  'budget_rollover',
  'backup',
  'settings',
] as const;

export type PaywallSource = (typeof PAYWALL_SOURCES)[number];

export type PaywallCopy = {
  badge: string;
  title: string;
  subtitle: string;
  primaryCta: string;
};

export const canCreateBudget = ({
  activeBudgetCount,
  hasPro,
}: {
  activeBudgetCount: number;
  hasPro: boolean;
}): boolean => hasPro || activeBudgetCount < FREE_BUDGET_LIMIT;

export const canCreateTrip = ({
  activeTripCount,
  hasPro,
}: {
  activeTripCount: number;
  hasPro: boolean;
}): boolean => hasPro || activeTripCount < FREE_TRIP_LIMIT;

export const canEnableBudgetRollover = ({
  hasPro,
  alreadyEnabled = false,
}: {
  hasPro: boolean;
  alreadyEnabled?: boolean;
}): boolean => hasPro || alreadyEnabled;

export const parsePaywallSource = (raw: string | string[] | undefined): PaywallSource => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value && (PAYWALL_SOURCES as readonly string[]).includes(value)) {
    return value as PaywallSource;
  }
  return 'general';
};

export const getPaywallCopy = (source: PaywallSource): PaywallCopy => {
  switch (source) {
    case 'budgets':
      return {
        badge: 'Stroberi Pro · Budgets',
        title: 'Create unlimited budgets',
        subtitle:
          'Track every category separately, enable budget rollover, and stay ahead of overspending — 100% on your device.',
        primaryCta: 'Unlock Unlimited Budgets',
      };
    case 'budget_rollover':
      return {
        badge: 'Stroberi Pro · Rollover',
        title: 'Carry unused budget forward',
        subtitle:
          'Roll over unspent money into the next week, month, or year while keeping your finances completely private.',
        primaryCta: 'Unlock Budget Rollover',
      };
    case 'trips':
      return {
        badge: 'Stroberi Pro · Trips',
        title: 'Track unlimited trips',
        subtitle:
          'Organize vacations and work travel across 36 currencies with automatic conversion and active trip summaries.',
        primaryCta: 'Unlock Unlimited Trips',
      };
    case 'analytics':
      return {
        badge: 'Stroberi Pro · Deep Insights',
        title: 'Unlock local financial insights',
        subtitle:
          'See your Financial Health Score, Spending Hotspots, Weekly Recaps, and Smart Action Plan — computed privately on-device.',
        primaryCta: 'Unlock Advanced Analytics',
      };
    case 'backup':
      return {
        badge: 'Stroberi Pro · Full Backup',
        title: 'Back up your entire workspace',
        subtitle:
          'Save transactions, categories, budgets, trips, and recurring rules into one portable local file for effortless phone upgrades.',
        primaryCta: 'Unlock Full Local Backup',
      };
    default:
      return {
        badge: 'Stroberi Pro',
        title: 'Take full control of your money',
        subtitle:
          'Unlock unlimited budgets, deep local analytics, and multi-currency trips — with zero cloud accounts or bank logins.',
        primaryCta: 'Continue with Stroberi Pro',
      };
  }
};

export const buildAnalyticsTeaserDescription = ({
  healthGrade,
  insightCount,
  hotspotCount,
}: {
  healthGrade: string;
  insightCount: number;
  hotspotCount: number;
}): string => {
  const parts: string[] = [`Financial Health Score (${healthGrade})`];

  if (insightCount > 0) {
    parts.push(`${insightCount} smart ${insightCount === 1 ? 'insight' : 'insights'}`);
  }
  if (hotspotCount > 0) {
    parts.push(`${hotspotCount} spending ${hotspotCount === 1 ? 'hotspot' : 'hotspots'}`);
  }

  parts.push('Weekly Recap', 'Priority Action Plan');

  const leading = parts.slice(0, -1).join(', ');
  const last = parts[parts.length - 1];
  return `${leading}, and ${last} — all computed privately on your device.`;
};

export const PRO_HIGHLIGHTS = [
  {
    id: 'budgets',
    title: 'Unlimited Budgets & Rollover',
    description: 'Set weekly, monthly, or yearly limits for any category.',
  },
  {
    id: 'analytics',
    title: 'Full Local Analytics Suite',
    description: 'Health score, spending hotspots, weekly recaps, and forecasts.',
  },
  {
    id: 'trips',
    title: 'Unlimited Multi-Currency Trips',
    description: 'Track travel budgets across 36 currencies with auto-conversion.',
  },
  {
    id: 'privacy',
    title: '100% On-Device Forever',
    description: 'No cloud sync, no bank credentials, and no data collection.',
  },
] as const;
