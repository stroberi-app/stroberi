import type { Database } from '@nozbe/watermelondb';
import * as StoreReview from 'expo-store-review';
import { Linking, Platform } from 'react-native';
import type { TransactionModel } from '../database/transaction-model';
import { STORAGE_KEYS } from './storageKeys';

export const REVIEW_MIN_TRANSACTIONS = 7;
export const REVIEW_FAST_TRACK_TRANSACTIONS = 12;
export const REVIEW_MIN_INSTALL_AGE_MS = 3 * 24 * 60 * 60 * 1000;
export const REVIEW_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;
export const REVIEW_MAX_PROMPTS = 2;

const APP_STORE_REVIEW_URL =
  'https://apps.apple.com/app/stroberi/id6740559308?action=write-review';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.stroberi';

export type ReviewPromptState = {
  promptCount: number;
  lastPromptedAt: number | null;
};

const EMPTY_STATE: ReviewPromptState = {
  promptCount: 0,
  lastPromptedAt: null,
};

export const parseReviewPromptState = (raw: unknown): ReviewPromptState => {
  if (typeof raw !== 'string') {
    return EMPTY_STATE;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ReviewPromptState>;
    const promptCount =
      typeof parsed.promptCount === 'number' &&
      Number.isFinite(parsed.promptCount) &&
      parsed.promptCount >= 0
        ? Math.floor(parsed.promptCount)
        : 0;
    const lastPromptedAt =
      typeof parsed.lastPromptedAt === 'number' && Number.isFinite(parsed.lastPromptedAt)
        ? parsed.lastPromptedAt
        : null;

    return { promptCount, lastPromptedAt };
  } catch {
    return EMPTY_STATE;
  }
};

export const shouldPromptForReview = ({
  transactionCount,
  firstLaunchAt,
  now,
  state,
}: {
  transactionCount: number;
  firstLaunchAt: number | null;
  now: number;
  state: ReviewPromptState;
}): boolean => {
  if (state.promptCount >= REVIEW_MAX_PROMPTS) {
    return false;
  }

  if (state.lastPromptedAt !== null && now - state.lastPromptedAt < REVIEW_COOLDOWN_MS) {
    return false;
  }

  if (transactionCount < REVIEW_MIN_TRANSACTIONS) {
    return false;
  }

  if (transactionCount >= REVIEW_FAST_TRACK_TRANSACTIONS) {
    return true;
  }

  if (firstLaunchAt === null) {
    return false;
  }

  return now - firstLaunchAt >= REVIEW_MIN_INSTALL_AGE_MS;
};

export const recordReviewPrompt = (
  state: ReviewPromptState,
  now: number
): ReviewPromptState => ({
  promptCount: state.promptCount + 1,
  lastPromptedAt: now,
});

export const ensureFirstLaunchTimestamp = async (
  database: Database,
  now = Date.now()
): Promise<number> => {
  const existing = await database.localStorage.get(STORAGE_KEYS.FIRST_LAUNCH_AT);
  if (typeof existing === 'string') {
    const parsed = Number(existing);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  await database.localStorage.set(STORAGE_KEYS.FIRST_LAUNCH_AT, String(now));
  return now;
};

export const maybeRequestStoreReview = async (
  database: Database,
  now = Date.now()
): Promise<boolean> => {
  try {
    const available = await StoreReview.isAvailableAsync();
    if (!available) {
      return false;
    }

    const [rawFirstLaunch, rawState, transactionCount] = await Promise.all([
      database.localStorage.get(STORAGE_KEYS.FIRST_LAUNCH_AT),
      database.localStorage.get(STORAGE_KEYS.REVIEW_PROMPT_STATE),
      database.get<TransactionModel>('transactions').query().fetchCount(),
    ]);

    const firstLaunchParsed =
      typeof rawFirstLaunch === 'string' ? Number(rawFirstLaunch) : Number.NaN;
    const firstLaunchAt = Number.isFinite(firstLaunchParsed) ? firstLaunchParsed : null;
    const state = parseReviewPromptState(rawState);

    if (
      !shouldPromptForReview({
        transactionCount,
        firstLaunchAt,
        now,
        state,
      })
    ) {
      return false;
    }

    await StoreReview.requestReview();
    const nextState = recordReviewPrompt(state, now);
    await database.localStorage.set(
      STORAGE_KEYS.REVIEW_PROMPT_STATE,
      JSON.stringify(nextState)
    );
    return true;
  } catch {
    return false;
  }
};

export const openStoreReview = async (): Promise<void> => {
  try {
    const available = await StoreReview.isAvailableAsync();
    if (available) {
      await StoreReview.requestReview();
      return;
    }
  } catch {
    // Fall back to direct store URL.
  }

  const fallbackUrl = Platform.OS === 'ios' ? APP_STORE_REVIEW_URL : PLAY_STORE_URL;
  await Linking.openURL(fallbackUrl);
};
