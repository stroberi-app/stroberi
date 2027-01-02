import { buildMerchantHistory, filterMerchantSuggestions } from './merchantSuggestions';

describe('merchantSuggestions', () => {
  const sampleHistory = buildMerchantHistory([
    { merchant: 'Starbucks', categoryId: 'cat-food', date: 1000 },
    { merchant: '  starbucks ', categoryId: 'cat-coffee', date: 3000 },
    { merchant: 'Starbucks', categoryId: null, date: 4000 },
    { merchant: 'Supermarket Lidl', categoryId: 'cat-groceries', date: 2000 },
    { merchant: 'Uber Eats', categoryId: 'cat-food', date: 2500 },
    { merchant: 'Uber', categoryId: 'cat-transport', date: 3500 },
    { merchant: '   ', categoryId: 'cat-other', date: 5000 },
  ]);

  it('deduplicates merchants case-insensitively and preserves latest non-null category', () => {
    expect(sampleHistory).toHaveLength(4);
    expect(sampleHistory[0]).toEqual({
      merchant: 'Starbucks',
      categoryId: 'cat-coffee',
      count: 3,
      lastUsedAt: 4000,
    });
  });

  it('returns top merchants when query is empty', () => {
    const top = filterMerchantSuggestions({
      query: '',
      history: sampleHistory,
      limit: 2,
    });
    expect(top.map((item) => item.merchant)).toEqual(['Starbucks', 'Uber']);
  });

  it('ranks prefix matches above substring matches and omits exact completed match', () => {
    const results = filterMerchantSuggestions({
      query: 'star',
      history: sampleHistory,
    });
    expect(results.map((item) => item.merchant)).toEqual(['Starbucks']);

    const exact = filterMerchantSuggestions({
      query: 'Starbucks',
      history: sampleHistory,
    });
    expect(exact).toEqual([]);

    const ub = filterMerchantSuggestions({
      query: 'ub',
      history: sampleHistory,
    });
    expect(ub.map((item) => item.merchant)).toEqual(['Uber', 'Uber Eats']);
  });
});
