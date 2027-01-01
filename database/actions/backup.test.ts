import type { ConversionResult } from '../../lib/currencyConversion';
import { parseFullBackupJson } from '../../lib/fullBackup';
import { STORAGE_KEYS } from '../../lib/storageKeys';
import { database } from '../index';
import { exportFullBackupSnapshot, restoreFullBackupSnapshot } from './backup';
import { createBudget } from './budgets';
import { createCategory } from './categories';
import { createRecurringTransaction } from './recurring-transactions';
import { collection } from './shared';
import { createTransaction } from './transactions';
import { createTrip } from './trips';

jest.mock('../index', () => ({
  database: require('../testing/createTestDatabase').createTestDatabase(),
}));

jest.mock('../../lib/currencyConversionService', () => ({
  getCurrencyConversion: jest.fn(
    async (): Promise<ConversionResult> => ({ status: 'ok', rate: 0.5 })
  ),
}));

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('full backup & restore actions', () => {
  it('round-trips every table, foreign key relation, and setting cleanly', async () => {
    await database.localStorage.set(STORAGE_KEYS.DEFAULT_CURRENCY, 'EUR');
    await database.localStorage.set(STORAGE_KEYS.BUDGETING_ENABLED, 'true');
    await database.localStorage.set(STORAGE_KEYS.SAVINGS_RATE_TARGET, '25');

    const food = await createCategory({ name: 'Food', icon: '🍔' });
    const trip = await createTrip({
      name: 'Lisbon',
      icon: '🇵🇹',
      currencyCode: 'EUR',
      startDate: new Date('2026-08-01T00:00:00Z'),
      endDate: new Date('2026-08-10T00:00:00Z'),
    });
    const budget = await createBudget({
      name: 'Dining',
      amount: 350,
      period: 'monthly',
      startDate: new Date('2026-08-01T00:00:00Z'),
      rollover: true,
      alertThreshold: 85,
      categoryIds: [food.id],
    });
    const recurring = await createRecurringTransaction({
      merchant: 'Gym',
      amount: -45,
      currencyCode: 'EUR',
      note: 'Monthly membership',
      categoryId: food.id,
      frequency: 'monthly',
      startDate: new Date('2026-08-01T00:00:00Z'),
    });
    const tx = await createTransaction({
      merchant: 'Pastelaria',
      amount: -12.5,
      categoryId: food.id,
      date: new Date('2026-08-02T12:00:00Z'),
      currencyCode: 'EUR',
      note: 'Coffee & pastry',
      baseCurrency: 'EUR',
      tripId: trip.id,
      recurringTransactionId: recurring.id,
    });

    const snapshot = await exportFullBackupSnapshot();
    const serialized = JSON.stringify(snapshot);

    // Wipe database completely to simulate switching to a brand new device.
    await database.write(() => database.unsafeResetDatabase());
    expect(await collection('transactions').query().fetchCount()).toBe(0);
    expect(await collection('categories').query().fetchCount()).toBe(0);

    const parsed = parseFullBackupJson(serialized);
    await restoreFullBackupSnapshot(parsed);

    const restoredTx = await collection('transactions').find(tx.id);
    const restoredBudget = await collection('budgets').find(budget.id);
    const restoredLinks = await collection('budget_categories').query().fetch();
    const restoredTrip = await collection('trips').find(trip.id);
    const restoredCategory = await collection('categories').find(food.id);
    const restoredRecurring = await collection('recurring_transactions').find(
      recurring.id
    );

    expect(restoredTx.merchant).toBe('Pastelaria');
    expect(restoredTx.categoryId).toBe(food.id);
    expect(restoredTx.tripId).toBe(trip.id);
    expect(restoredTx.recurringTransactionId).toBe(recurring.id);
    expect(restoredBudget.rollover).toBe(true);
    expect(restoredLinks).toHaveLength(1);
    expect(restoredLinks[0].budgetId).toBe(budget.id);
    expect(restoredLinks[0].categoryId).toBe(food.id);
    expect(restoredTrip.name).toBe('Lisbon');
    expect(restoredCategory.usageCount).toBe(1);
    expect(restoredRecurring.merchant).toBe('Gym');
    expect(restoredRecurring.category?.id).toBe(food.id);

    expect(await database.localStorage.get(STORAGE_KEYS.DEFAULT_CURRENCY)).toBe('EUR');
    expect(await database.localStorage.get(STORAGE_KEYS.SAVINGS_RATE_TARGET)).toBe('25');
    expect(await database.localStorage.get(STORAGE_KEYS.ONBOARDING_COMPLETED)).toBe(
      'true'
    );
  });
});
