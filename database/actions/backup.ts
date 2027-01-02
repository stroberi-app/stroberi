import type { Model } from '@nozbe/watermelondb';
import {
  type BackupSettings,
  STROBERI_BACKUP_FORMAT,
  STROBERI_BACKUP_VERSION,
  type StroberiFullBackup,
} from '../../lib/fullBackup';
import { STORAGE_KEYS } from '../../lib/storageKeys';
import { database } from '../index';
import { schema } from '../schema';
import { collection, runAction, runWriteAction } from './shared';

const SETTING_KEY_MAP: ReadonlyArray<[keyof BackupSettings, string]> = [
  ['defaultCurrency', STORAGE_KEYS.DEFAULT_CURRENCY],
  ['budgetingEnabled', STORAGE_KEYS.BUDGETING_ENABLED],
  ['tripsEnabled', STORAGE_KEYS.TRIPS_ENABLED],
  ['advancedAnalyticsEnabled', STORAGE_KEYS.ADVANCED_ANALYTICS_ENABLED],
  ['savingsRateEnabled', STORAGE_KEYS.SAVINGS_RATE_ENABLED],
  ['savingsRateTarget', STORAGE_KEYS.SAVINGS_RATE_TARGET],
];

const setRawId = (record: Model, id: string) => {
  (record._raw as { id: string }).id = id;
};

export const exportFullBackupSnapshot = (): Promise<StroberiFullBackup> =>
  runAction('export full backup', async () => {
    const [
      categories,
      trips,
      budgets,
      budgetCategories,
      recurringTransactions,
      transactions,
      storedSettings,
    ] = await Promise.all([
      collection('categories').query().fetch(),
      collection('trips').query().fetch(),
      collection('budgets').query().fetch(),
      collection('budget_categories').query().fetch(),
      collection('recurring_transactions').query().fetch(),
      collection('transactions').query().fetch(),
      Promise.all(
        SETTING_KEY_MAP.map(async ([field, key]) => {
          const val = await database.localStorage.get(key);
          return [field, typeof val === 'string' ? val : undefined] as const;
        })
      ),
    ]);

    const settings: BackupSettings = {};
    for (const [field, value] of storedSettings) {
      if (value !== undefined) {
        settings[field] = value;
      }
    }

    return {
      format: STROBERI_BACKUP_FORMAT,
      version: STROBERI_BACKUP_VERSION,
      schemaVersion: schema.version,
      exportedAt: new Date().toISOString(),
      settings,
      data: {
        categories: categories.map((item) => ({
          id: item.id,
          name: item.name,
          icon: item.icon,
          usageCount: item.usageCount,
        })),
        trips: trips.map((item) => ({
          id: item.id,
          name: item.name,
          icon: item.icon,
          currencyCode: item.currencyCode ?? null,
          startDate: item.startDate.getTime(),
          endDate: item.endDate ? item.endDate.getTime() : null,
          isArchived: item.isArchived,
        })),
        budgets: budgets.map((item) => ({
          id: item.id,
          name: item.name,
          amount: item.amount,
          period: item.period,
          startDate: item.startDate.getTime(),
          rollover: item.rollover,
          isActive: item.isActive,
          alertThreshold: item.alertThreshold,
        })),
        budgetCategories: budgetCategories.map((item) => ({
          id: item.id,
          budgetId: item.budgetId,
          categoryId: item.categoryId,
        })),
        recurringTransactions: recurringTransactions.map((item) => ({
          id: item.id,
          merchant: item.merchant,
          amount: item.amount,
          currencyCode: item.currencyCode,
          note: item.note,
          categoryId: item.category?.id ?? null,
          frequency: item.frequency,
          startDate: item.startDate.getTime(),
          endDate: item.endDate ? item.endDate.getTime() : null,
          nextDueDate: item.nextDueDate.getTime(),
          lastCreatedDate: item.lastCreatedDate ? item.lastCreatedDate.getTime() : null,
          isActive: item.isActive,
        })),
        transactions: transactions.map((item) => ({
          id: item.id,
          merchant: item.merchant,
          note: item.note,
          amount: item.amount,
          date: item.date.getTime(),
          currencyCode: item.currencyCode,
          categoryId: item.categoryId ?? null,
          baseCurrencyCode: item.baseCurrencyCode,
          amountInBaseCurrency: item.amountInBaseCurrency,
          exchangeRate: item.exchangeRate,
          conversionStatus: item.conversionStatus ?? null,
          recurringTransactionId: item.recurringTransactionId ?? null,
          tripId: item.tripId ?? null,
        })),
      },
    };
  });

export const restoreFullBackupSnapshot = (backup: StroberiFullBackup): Promise<void> =>
  runWriteAction('restore full backup', async () => {
    await database.unsafeResetDatabase();

    const records: Model[] = [
      ...backup.data.categories.map((item) =>
        collection('categories').prepareCreate((record) => {
          setRawId(record, item.id);
          record.name = item.name;
          record.icon = item.icon;
          record.usageCount = item.usageCount;
        })
      ),
      ...backup.data.trips.map((item) =>
        collection('trips').prepareCreate((record) => {
          setRawId(record, item.id);
          record.name = item.name;
          record.icon = item.icon;
          record.currencyCode = item.currencyCode;
          record.startDate = new Date(item.startDate);
          record.endDate = item.endDate !== null ? new Date(item.endDate) : null;
          record.isArchived = item.isArchived;
        })
      ),
      ...backup.data.budgets.map((item) =>
        collection('budgets').prepareCreate((record) => {
          setRawId(record, item.id);
          record.name = item.name;
          record.amount = item.amount;
          record.period = item.period;
          record.startDate = new Date(item.startDate);
          record.rollover = item.rollover;
          record.isActive = item.isActive;
          record.alertThreshold = item.alertThreshold;
        })
      ),
      ...backup.data.budgetCategories.map((item) =>
        collection('budget_categories').prepareCreate((record) => {
          setRawId(record, item.id);
          record.budgetId = item.budgetId;
          record.categoryId = item.categoryId;
        })
      ),
      ...backup.data.recurringTransactions.map((item) =>
        collection('recurring_transactions').prepareCreate((record) => {
          setRawId(record, item.id);
          record.merchant = item.merchant;
          record.amount = item.amount;
          record.currencyCode = item.currencyCode;
          record.note = item.note;
          record._setRaw('categoryId', item.categoryId);
          record.frequency = item.frequency;
          record.startDate = new Date(item.startDate);
          record.endDate = item.endDate !== null ? new Date(item.endDate) : null;
          record.nextDueDate = new Date(item.nextDueDate);
          record.lastCreatedDate =
            item.lastCreatedDate !== null ? new Date(item.lastCreatedDate) : null;
          record.isActive = item.isActive;
        })
      ),
      ...backup.data.transactions.map((item) =>
        collection('transactions').prepareCreate((record) => {
          setRawId(record, item.id);
          record.merchant = item.merchant;
          record.note = item.note;
          record.amount = item.amount;
          record.date = new Date(item.date);
          record.currencyCode = item.currencyCode;
          record.categoryId = item.categoryId;
          record.baseCurrencyCode = item.baseCurrencyCode;
          record.amountInBaseCurrency = item.amountInBaseCurrency;
          record.exchangeRate = item.exchangeRate;
          record.conversionStatus = item.conversionStatus;
          record.recurringTransactionId = item.recurringTransactionId;
          record.tripId = item.tripId;
        })
      ),
    ];

    if (records.length > 0) {
      await database.batch(...records);
    }

    for (const [field, storageKey] of SETTING_KEY_MAP) {
      const value = backup.settings[field];
      if (value !== undefined) {
        await database.localStorage.set(storageKey, value);
      }
    }

    // Restoring a backup onto a fresh device should drop the user directly into their data.
    await database.localStorage.set(STORAGE_KEYS.ONBOARDING_COMPLETED, 'true');
  });
