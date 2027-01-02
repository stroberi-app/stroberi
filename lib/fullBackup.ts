import dayjs from 'dayjs';
import type { BudgetPeriod } from '../database/budget-model';
import type { RecurringFrequency } from '../database/recurring-transaction-model';
import type { ConversionStatus } from './currencyConversion';

export const STROBERI_BACKUP_FORMAT = 'stroberi-backup';
export const STROBERI_BACKUP_VERSION = 1;

export type BackupCategory = {
  id: string;
  name: string;
  icon: string;
  usageCount: number;
};

export type BackupTrip = {
  id: string;
  name: string;
  icon: string;
  currencyCode: string | null;
  startDate: number;
  endDate: number | null;
  isArchived: boolean;
};

export type BackupBudget = {
  id: string;
  name: string;
  amount: number;
  period: BudgetPeriod;
  startDate: number;
  rollover: boolean;
  isActive: boolean;
  alertThreshold: number;
};

export type BackupBudgetCategory = {
  id: string;
  budgetId: string;
  categoryId: string;
};

export type BackupRecurringTransaction = {
  id: string;
  merchant: string;
  amount: number;
  currencyCode: string;
  note: string;
  categoryId: string | null;
  frequency: RecurringFrequency;
  startDate: number;
  endDate: number | null;
  nextDueDate: number;
  lastCreatedDate: number | null;
  isActive: boolean;
};

export type BackupTransaction = {
  id: string;
  merchant: string;
  note: string;
  amount: number;
  date: number;
  currencyCode: string;
  categoryId: string | null;
  baseCurrencyCode: string;
  amountInBaseCurrency: number;
  exchangeRate: number;
  conversionStatus: ConversionStatus | null;
  recurringTransactionId: string | null;
  tripId: string | null;
};

export type BackupSettings = {
  defaultCurrency?: string;
  budgetingEnabled?: string;
  tripsEnabled?: string;
  advancedAnalyticsEnabled?: string;
  savingsRateEnabled?: string;
  savingsRateTarget?: string;
};

export type StroberiFullBackup = {
  format: typeof STROBERI_BACKUP_FORMAT;
  version: typeof STROBERI_BACKUP_VERSION;
  schemaVersion: number;
  exportedAt: string;
  settings: BackupSettings;
  data: {
    categories: BackupCategory[];
    trips: BackupTrip[];
    budgets: BackupBudget[];
    budgetCategories: BackupBudgetCategory[];
    recurringTransactions: BackupRecurringTransaction[];
    transactions: BackupTransaction[];
  };
};

export type BackupSummary = {
  transactions: number;
  categories: number;
  budgets: number;
  trips: number;
  recurringTransactions: number;
  exportedAt: string;
};

const VALID_BUDGET_PERIODS = new Set<string>(['weekly', 'monthly', 'yearly']);
const VALID_FREQUENCIES = new Set<string>(['daily', 'weekly', 'monthly', 'yearly']);
const VALID_CONVERSION_STATUSES = new Set<string>(['ok', 'stale', 'missing_rate']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const expectString = (
  obj: Record<string, unknown>,
  field: string,
  ctx: string
): string => {
  const value = obj[field];
  if (typeof value !== 'string') {
    throw new Error(`Invalid backup: ${ctx}.${field} must be a string`);
  }
  return value;
};

const expectNullableString = (
  obj: Record<string, unknown>,
  field: string,
  ctx: string
): string | null => {
  const value = obj[field];
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new Error(`Invalid backup: ${ctx}.${field} must be a string or null`);
  }
  return value;
};

const expectNumber = (
  obj: Record<string, unknown>,
  field: string,
  ctx: string
): number => {
  const value = obj[field];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid backup: ${ctx}.${field} must be a valid number`);
  }
  return value;
};

const expectNullableNumber = (
  obj: Record<string, unknown>,
  field: string,
  ctx: string
): number | null => {
  const value = obj[field];
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid backup: ${ctx}.${field} must be a number or null`);
  }
  return value;
};

const expectBoolean = (
  obj: Record<string, unknown>,
  field: string,
  ctx: string
): boolean => {
  const value = obj[field];
  if (typeof value !== 'boolean') {
    throw new Error(`Invalid backup: ${ctx}.${field} must be a boolean`);
  }
  return value;
};

const parseArray = <T>(
  raw: unknown,
  label: string,
  parser: (item: Record<string, unknown>, index: number) => T
): T[] => {
  if (!Array.isArray(raw)) {
    throw new Error(`Invalid backup: data.${label} must be an array`);
  }

  return raw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`Invalid backup: data.${label}[${index}] must be an object`);
    }
    return parser(entry, index);
  });
};

export const parseFullBackupJson = (rawJson: string): StroberiFullBackup => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('This file is not a valid JSON backup.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Invalid backup file format.');
  }

  if (parsed.format !== STROBERI_BACKUP_FORMAT) {
    throw new Error(
      'Unrecognized backup file. Please choose a Stroberi full backup (.json) file.'
    );
  }

  if (parsed.version !== STROBERI_BACKUP_VERSION) {
    throw new Error(
      `Unsupported backup version (${String(parsed.version)}). Please update Stroberi before restoring.`
    );
  }

  if (!isRecord(parsed.data)) {
    throw new Error('Invalid backup: missing data section.');
  }

  const data = parsed.data;
  const rawSettings = isRecord(parsed.settings) ? parsed.settings : {};

  const categories = parseArray(data.categories, 'categories', (item, i) => ({
    id: expectString(item, 'id', `categories[${i}]`),
    name: expectString(item, 'name', `categories[${i}]`),
    icon: expectString(item, 'icon', `categories[${i}]`),
    usageCount: expectNumber(item, 'usageCount', `categories[${i}]`),
  }));

  const trips = parseArray(data.trips, 'trips', (item, i) => ({
    id: expectString(item, 'id', `trips[${i}]`),
    name: expectString(item, 'name', `trips[${i}]`),
    icon: expectString(item, 'icon', `trips[${i}]`),
    currencyCode: expectNullableString(item, 'currencyCode', `trips[${i}]`),
    startDate: expectNumber(item, 'startDate', `trips[${i}]`),
    endDate: expectNullableNumber(item, 'endDate', `trips[${i}]`),
    isArchived: expectBoolean(item, 'isArchived', `trips[${i}]`),
  }));

  const budgets = parseArray(data.budgets, 'budgets', (item, i) => {
    const period = expectString(item, 'period', `budgets[${i}]`);
    if (!VALID_BUDGET_PERIODS.has(period)) {
      throw new Error(`Invalid backup: budgets[${i}].period is unsupported`);
    }
    return {
      id: expectString(item, 'id', `budgets[${i}]`),
      name: expectString(item, 'name', `budgets[${i}]`),
      amount: expectNumber(item, 'amount', `budgets[${i}]`),
      period: period as BudgetPeriod,
      startDate: expectNumber(item, 'startDate', `budgets[${i}]`),
      rollover: expectBoolean(item, 'rollover', `budgets[${i}]`),
      isActive: expectBoolean(item, 'isActive', `budgets[${i}]`),
      alertThreshold: expectNumber(item, 'alertThreshold', `budgets[${i}]`),
    };
  });

  const budgetCategories = parseArray(
    data.budgetCategories,
    'budgetCategories',
    (item, i) => ({
      id: expectString(item, 'id', `budgetCategories[${i}]`),
      budgetId: expectString(item, 'budgetId', `budgetCategories[${i}]`),
      categoryId: expectString(item, 'categoryId', `budgetCategories[${i}]`),
    })
  );

  const recurringTransactions = parseArray(
    data.recurringTransactions,
    'recurringTransactions',
    (item, i) => {
      const frequency = expectString(item, 'frequency', `recurringTransactions[${i}]`);
      if (!VALID_FREQUENCIES.has(frequency)) {
        throw new Error(
          `Invalid backup: recurringTransactions[${i}].frequency is unsupported`
        );
      }
      return {
        id: expectString(item, 'id', `recurringTransactions[${i}]`),
        merchant: expectString(item, 'merchant', `recurringTransactions[${i}]`),
        amount: expectNumber(item, 'amount', `recurringTransactions[${i}]`),
        currencyCode: expectString(item, 'currencyCode', `recurringTransactions[${i}]`),
        note: expectString(item, 'note', `recurringTransactions[${i}]`),
        categoryId: expectNullableString(
          item,
          'categoryId',
          `recurringTransactions[${i}]`
        ),
        frequency: frequency as RecurringFrequency,
        startDate: expectNumber(item, 'startDate', `recurringTransactions[${i}]`),
        endDate: expectNullableNumber(item, 'endDate', `recurringTransactions[${i}]`),
        nextDueDate: expectNumber(item, 'nextDueDate', `recurringTransactions[${i}]`),
        lastCreatedDate: expectNullableNumber(
          item,
          'lastCreatedDate',
          `recurringTransactions[${i}]`
        ),
        isActive: expectBoolean(item, 'isActive', `recurringTransactions[${i}]`),
      };
    }
  );

  const transactions = parseArray(data.transactions, 'transactions', (item, i) => {
    const rawConversionStatus = expectNullableString(
      item,
      'conversionStatus',
      `transactions[${i}]`
    );
    const conversionStatus: ConversionStatus | null =
      rawConversionStatus && VALID_CONVERSION_STATUSES.has(rawConversionStatus)
        ? (rawConversionStatus as ConversionStatus)
        : null;

    return {
      id: expectString(item, 'id', `transactions[${i}]`),
      merchant: expectString(item, 'merchant', `transactions[${i}]`),
      note: expectString(item, 'note', `transactions[${i}]`),
      amount: expectNumber(item, 'amount', `transactions[${i}]`),
      date: expectNumber(item, 'date', `transactions[${i}]`),
      currencyCode: expectString(item, 'currencyCode', `transactions[${i}]`),
      categoryId: expectNullableString(item, 'categoryId', `transactions[${i}]`),
      baseCurrencyCode: expectString(item, 'baseCurrencyCode', `transactions[${i}]`),
      amountInBaseCurrency: expectNumber(
        item,
        'amountInBaseCurrency',
        `transactions[${i}]`
      ),
      exchangeRate: expectNumber(item, 'exchangeRate', `transactions[${i}]`),
      conversionStatus,
      recurringTransactionId: expectNullableString(
        item,
        'recurringTransactionId',
        `transactions[${i}]`
      ),
      tripId: expectNullableString(item, 'tripId', `transactions[${i}]`),
    };
  });

  const settings: BackupSettings = {};
  const optionalSettingKeys: Array<keyof BackupSettings> = [
    'defaultCurrency',
    'budgetingEnabled',
    'tripsEnabled',
    'advancedAnalyticsEnabled',
    'savingsRateEnabled',
    'savingsRateTarget',
  ];
  for (const key of optionalSettingKeys) {
    if (typeof rawSettings[key] === 'string') {
      settings[key] = rawSettings[key];
    }
  }

  return {
    format: STROBERI_BACKUP_FORMAT,
    version: STROBERI_BACKUP_VERSION,
    schemaVersion:
      typeof parsed.schemaVersion === 'number' && Number.isFinite(parsed.schemaVersion)
        ? parsed.schemaVersion
        : 17,
    exportedAt:
      typeof parsed.exportedAt === 'string'
        ? parsed.exportedAt
        : new Date().toISOString(),
    settings,
    data: {
      categories,
      trips,
      budgets,
      budgetCategories,
      recurringTransactions,
      transactions,
    },
  };
};

export const getBackupSummary = (backup: StroberiFullBackup): BackupSummary => ({
  transactions: backup.data.transactions.length,
  categories: backup.data.categories.length,
  budgets: backup.data.budgets.length,
  trips: backup.data.trips.length,
  recurringTransactions: backup.data.recurringTransactions.length,
  exportedAt: backup.exportedAt,
});

export const buildBackupFileName = (date = new Date()): string =>
  `stroberi-backup-${dayjs(date).format('YYYY-MM-DD')}.json`;
