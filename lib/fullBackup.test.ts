import {
  buildBackupFileName,
  getBackupSummary,
  parseFullBackupJson,
  STROBERI_BACKUP_FORMAT,
  STROBERI_BACKUP_VERSION,
  type StroberiFullBackup,
} from './fullBackup';

const sampleBackup: StroberiFullBackup = {
  format: STROBERI_BACKUP_FORMAT,
  version: STROBERI_BACKUP_VERSION,
  schemaVersion: 17,
  exportedAt: '2026-12-31T10:00:00.000Z',
  settings: {
    defaultCurrency: 'EUR',
    budgetingEnabled: 'true',
  },
  data: {
    categories: [{ id: 'cat-1', name: 'Food', icon: '🍔', usageCount: 2 }],
    trips: [
      {
        id: 'trip-1',
        name: 'Tokyo',
        icon: '🗼',
        currencyCode: 'JPY',
        startDate: 1767000000000,
        endDate: null,
        isArchived: false,
      },
    ],
    budgets: [
      {
        id: 'bud-1',
        name: 'Monthly Food',
        amount: 400,
        period: 'monthly',
        startDate: 1767000000000,
        rollover: true,
        isActive: true,
        alertThreshold: 80,
      },
    ],
    budgetCategories: [{ id: 'bc-1', budgetId: 'bud-1', categoryId: 'cat-1' }],
    recurringTransactions: [
      {
        id: 'rec-1',
        merchant: 'Rent',
        amount: -1000,
        currencyCode: 'EUR',
        note: '',
        categoryId: 'cat-1',
        frequency: 'monthly',
        startDate: 1767000000000,
        endDate: null,
        nextDueDate: 1769600000000,
        lastCreatedDate: null,
        isActive: true,
      },
    ],
    transactions: [
      {
        id: 'tx-1',
        merchant: 'Ramen',
        note: 'Dinner',
        amount: -1500,
        date: 1767100000000,
        currencyCode: 'JPY',
        categoryId: 'cat-1',
        baseCurrencyCode: 'EUR',
        amountInBaseCurrency: -9.5,
        exchangeRate: 0.00633,
        conversionStatus: 'ok',
        recurringTransactionId: null,
        tripId: 'trip-1',
      },
    ],
  },
};

describe('fullBackup', () => {
  it('parses a valid backup payload and summarizes record counts', () => {
    const parsed = parseFullBackupJson(JSON.stringify(sampleBackup));
    expect(parsed).toEqual(sampleBackup);
    expect(getBackupSummary(parsed)).toEqual({
      transactions: 1,
      categories: 1,
      budgets: 1,
      trips: 1,
      recurringTransactions: 1,
      exportedAt: '2026-12-31T10:00:00.000Z',
    });
  });

  it('rejects non-JSON, wrong formats, unsupported versions, and bad records', () => {
    expect(() => parseFullBackupJson('not json')).toThrow(/valid JSON/);
    expect(() => parseFullBackupJson(JSON.stringify({ format: 'other' }))).toThrow(
      /Unrecognized backup/
    );
    expect(() =>
      parseFullBackupJson(JSON.stringify({ ...sampleBackup, version: 99 }))
    ).toThrow(/Unsupported backup version/);
    expect(() =>
      parseFullBackupJson(
        JSON.stringify({
          ...sampleBackup,
          data: {
            ...sampleBackup.data,
            budgets: [{ ...sampleBackup.data.budgets[0], period: 'hourly' }],
          },
        })
      )
    ).toThrow(/period is unsupported/);
  });

  it('formats a dated filename', () => {
    expect(buildBackupFileName(new Date('2026-12-31T12:00:00Z'))).toBe(
      'stroberi-backup-2026-12-31.json'
    );
  });
});
