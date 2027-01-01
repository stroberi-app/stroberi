export type MerchantHistoryEntry = {
  merchant: string;
  categoryId: string | null;
  count: number;
  lastUsedAt: number;
};

export type MerchantTransactionSample = {
  merchant: string;
  categoryId: string | null;
  date: Date | number;
};

const toTimestamp = (date: Date | number): number =>
  date instanceof Date ? date.getTime() : date;

/**
 * Aggregates recent transactions into deduplicated merchant history entries,
 * retaining the most recent casing and non-null category for each merchant.
 */
export const buildMerchantHistory = (
  transactions: MerchantTransactionSample[]
): MerchantHistoryEntry[] => {
  const byKey = new Map<string, MerchantHistoryEntry>();

  for (const tx of transactions) {
    const trimmed = tx.merchant.trim();
    if (!trimmed) {
      continue;
    }

    const key = trimmed.toLowerCase();
    const timestamp = toTimestamp(tx.date);
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, {
        merchant: trimmed,
        categoryId: tx.categoryId ?? null,
        count: 1,
        lastUsedAt: timestamp,
      });
      continue;
    }

    existing.count += 1;
    if (timestamp > existing.lastUsedAt) {
      existing.merchant = trimmed;
      existing.lastUsedAt = timestamp;
      if (tx.categoryId) {
        existing.categoryId = tx.categoryId;
      }
    } else if (!existing.categoryId && tx.categoryId) {
      existing.categoryId = tx.categoryId;
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => b.count - a.count || b.lastUsedAt - a.lastUsedAt
  );
};

export const filterMerchantSuggestions = ({
  query,
  history,
  limit = 5,
}: {
  query: string;
  history: MerchantHistoryEntry[];
  limit?: number;
}): MerchantHistoryEntry[] => {
  if (limit <= 0 || history.length === 0) {
    return [];
  }

  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return history.slice(0, limit);
  }

  const matches = history.filter((entry) => {
    const candidate = entry.merchant.toLowerCase();
    return candidate !== normalized && candidate.includes(normalized);
  });

  return matches
    .sort((a, b) => {
      const aStarts = a.merchant.toLowerCase().startsWith(normalized) ? 1 : 0;
      const bStarts = b.merchant.toLowerCase().startsWith(normalized) ? 1 : 0;
      if (aStarts !== bStarts) {
        return bStarts - aStarts;
      }
      if (a.count !== b.count) {
        return b.count - a.count;
      }
      return b.lastUsedAt - a.lastUsedAt;
    })
    .slice(0, limit);
};
