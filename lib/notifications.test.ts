import type { BudgetModel } from '../database/budget-model';
import type { BudgetAlertData } from './budgetAlerts';
import { calculateBudgetPeriodDates } from './budgetUtils';
import {
  buildBudgetAlertKey,
  pruneSentBudgetKeys,
  selectNewBudgetAlertNotifications,
} from './notifications';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: {
    WEEKLY: 'weekly',
    DAILY: 'daily',
    TIME_INTERVAL: 'timeInterval',
  },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const makeBudget = (overrides: Partial<BudgetModel> = {}): BudgetModel =>
  ({
    id: 'budget-1',
    name: 'Groceries',
    amount: 300,
    period: 'monthly',
    startDate: new Date('2026-12-01T00:00:00Z'),
    rollover: false,
    isActive: true,
    alertThreshold: 80,
    ...overrides,
  }) as BudgetModel;

describe('notifications helpers', () => {
  it('selects only unsent warning and exceeded alerts with clear copy', () => {
    const budget = makeBudget();
    const { start } = calculateBudgetPeriodDates(budget);
    const alreadySentWarning = buildBudgetAlertKey({
      budgetId: budget.id,
      periodStartMs: start.getTime(),
      status: 'warning',
    });

    const alerts: BudgetAlertData[] = [
      {
        budget,
        spent: 255,
        budgetLimit: 300,
        percentage: 85,
        status: 'warning',
      },
      {
        budget: makeBudget({ id: 'budget-2', name: 'Dining', amount: 150 }),
        spent: 165,
        budgetLimit: 150,
        percentage: 110,
        status: 'exceeded',
      },
    ];

    const pending = selectNewBudgetAlertNotifications({
      alerts,
      sentKeys: [alreadySentWarning],
      currency: 'USD',
    });

    expect(pending).toHaveLength(1);
    expect(pending[0].title).toBe('Budget exceeded: Dining');
    expect(pending[0].body).toContain('110%');
  });

  it('deduplicates and prunes stored sent budget keys to the configured bound', () => {
    const pruned = pruneSentBudgetKeys(['a', 'b', 'a', 'c', 'd'], 3);
    expect(pruned).toEqual(['b', 'c', 'd']);
  });
});
