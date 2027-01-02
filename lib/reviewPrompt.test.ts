import {
  parseReviewPromptState,
  REVIEW_COOLDOWN_MS,
  REVIEW_FAST_TRACK_TRANSACTIONS,
  REVIEW_MAX_PROMPTS,
  REVIEW_MIN_INSTALL_AGE_MS,
  REVIEW_MIN_TRANSACTIONS,
  recordReviewPrompt,
  shouldPromptForReview,
} from './reviewPrompt';

describe('reviewPrompt', () => {
  const now = 1_800_000_000_000;

  it('parses valid and corrupt stored prompt states safely', () => {
    expect(parseReviewPromptState(null)).toEqual({
      promptCount: 0,
      lastPromptedAt: null,
    });
    expect(parseReviewPromptState('{bad')).toEqual({
      promptCount: 0,
      lastPromptedAt: null,
    });
    expect(
      parseReviewPromptState(JSON.stringify({ promptCount: 1, lastPromptedAt: 1234 }))
    ).toEqual({
      promptCount: 1,
      lastPromptedAt: 1234,
    });
  });

  it('waits until the user builds a real habit before prompting', () => {
    const emptyState = { promptCount: 0, lastPromptedAt: null };
    const oldInstall = now - REVIEW_MIN_INSTALL_AGE_MS - 1000;
    const brandNewInstall = now - 1000;

    expect(
      shouldPromptForReview({
        transactionCount: REVIEW_MIN_TRANSACTIONS - 1,
        firstLaunchAt: oldInstall,
        now,
        state: emptyState,
      })
    ).toBe(false);

    expect(
      shouldPromptForReview({
        transactionCount: REVIEW_MIN_TRANSACTIONS,
        firstLaunchAt: brandNewInstall,
        now,
        state: emptyState,
      })
    ).toBe(false);

    expect(
      shouldPromptForReview({
        transactionCount: REVIEW_MIN_TRANSACTIONS,
        firstLaunchAt: oldInstall,
        now,
        state: emptyState,
      })
    ).toBe(true);
  });

  it('fast-tracks engaged users with enough transactions and enforces cooldown/caps', () => {
    const emptyState = { promptCount: 0, lastPromptedAt: null };
    expect(
      shouldPromptForReview({
        transactionCount: REVIEW_FAST_TRACK_TRANSACTIONS,
        firstLaunchAt: now - 1000,
        now,
        state: emptyState,
      })
    ).toBe(true);

    const oncePrompted = recordReviewPrompt(emptyState, now);
    expect(
      shouldPromptForReview({
        transactionCount: 25,
        firstLaunchAt: now - REVIEW_MIN_INSTALL_AGE_MS * 2,
        now: now + REVIEW_COOLDOWN_MS - 1000,
        state: oncePrompted,
      })
    ).toBe(false);

    expect(
      shouldPromptForReview({
        transactionCount: 25,
        firstLaunchAt: now - REVIEW_MIN_INSTALL_AGE_MS * 2,
        now: now + REVIEW_COOLDOWN_MS + 1000,
        state: oncePrompted,
      })
    ).toBe(true);

    expect(
      shouldPromptForReview({
        transactionCount: 50,
        firstLaunchAt: now - REVIEW_MIN_INSTALL_AGE_MS * 10,
        now: now + REVIEW_COOLDOWN_MS * 5,
        state: { promptCount: REVIEW_MAX_PROMPTS, lastPromptedAt: now },
      })
    ).toBe(false);
  });
});
