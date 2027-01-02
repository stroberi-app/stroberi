import { type Database, Q } from '@nozbe/watermelondb';
import { Platform } from 'react-native';
import type { BudgetCategoryModel } from '../database/budget-category-model';
import type { BudgetModel } from '../database/budget-model';
import type { TransactionModel } from '../database/transaction-model';
import { type BudgetAlertData, calculateBudgetAlerts } from './budgetAlerts';
import { calculateBudgetPeriodDates, getBudgetDisplayName } from './budgetUtils';
import { formatCurrency } from './format';
import { STORAGE_KEYS } from './storageKeys';

export const WEEKLY_RECAP_NOTIFICATION_ID = 'stroberi-weekly-recap';
export const DAILY_REMINDER_NOTIFICATION_ID = 'stroberi-daily-reminder';

const BUDGET_CHANNEL_ID = 'budget-alerts';
const REMINDERS_CHANNEL_ID = 'reminders';
const MAX_STORED_BUDGET_KEYS = 200;

export type PendingBudgetNotification = {
  key: string;
  title: string;
  body: string;
};

let handlerConfigured = false;
let notificationsModulePromise: Promise<typeof import('expo-notifications')> | null =
  null;

/**
 * Lazily loads `expo-notifications` so importing local notification helpers at
 * app boot never triggers remote push-token keychain registration side effects
 * unless the user opts in to local alerts or reminders.
 */
const loadNotifications = () => {
  if (!notificationsModulePromise) {
    notificationsModulePromise = import('expo-notifications');
  }
  return notificationsModulePromise;
};

export const configureNotificationHandler = async () => {
  if (handlerConfigured || Platform.OS === 'web') {
    return;
  }

  try {
    const Notifications = await loadNotifications();
    handlerConfigured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Non-fatal on platforms/builds without notification entitlements.
  }
};

export const buildBudgetAlertKey = ({
  budgetId,
  periodStartMs,
  status,
}: {
  budgetId: string;
  periodStartMs: number;
  status: BudgetAlertData['status'];
}): string => `${budgetId}:${periodStartMs}:${status}`;

export const selectNewBudgetAlertNotifications = ({
  alerts,
  sentKeys,
  currency,
}: {
  alerts: BudgetAlertData[];
  sentKeys: string[];
  currency: string;
}): PendingBudgetNotification[] => {
  const alreadySent = new Set(sentKeys);
  const pending: PendingBudgetNotification[] = [];

  for (const alert of alerts) {
    if (alert.status !== 'warning' && alert.status !== 'exceeded') {
      continue;
    }

    const { start } = calculateBudgetPeriodDates(alert.budget);
    const key = buildBudgetAlertKey({
      budgetId: alert.budget.id,
      periodStartMs: start.getTime(),
      status: alert.status,
    });

    if (alreadySent.has(key)) {
      continue;
    }

    const name = getBudgetDisplayName(alert.budget);
    const spentText = formatCurrency(alert.spent, currency);
    const limitText = formatCurrency(alert.budgetLimit, currency);
    const pct = Math.round(alert.percentage);

    pending.push({
      key,
      title:
        alert.status === 'exceeded'
          ? `Budget exceeded: ${name}`
          : `Budget alert: ${name}`,
      body:
        alert.status === 'exceeded'
          ? `You’ve spent ${spentText} of your ${limitText} limit (${pct}%).`
          : `You’ve reached ${pct}% of your ${limitText} limit (${spentText} spent).`,
    });
  }

  return pending;
};

export const pruneSentBudgetKeys = (
  keys: string[],
  maxEntries = MAX_STORED_BUDGET_KEYS
): string[] => {
  const unique = Array.from(new Set(keys));
  return unique.length <= maxEntries ? unique : unique.slice(unique.length - maxEntries);
};

const ensureAndroidChannels = async (
  Notifications: typeof import('expo-notifications')
) => {
  if (Platform.OS !== 'android') {
    return;
  }

  await Promise.all([
    Notifications.setNotificationChannelAsync(BUDGET_CHANNEL_ID, {
      name: 'Budget Alerts',
      importance: Notifications.AndroidImportance.DEFAULT,
    }),
    Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
      name: 'Spending Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    }),
  ]);
};

export const ensureNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return false;
  }

  try {
    const Notifications = await loadNotifications();
    await configureNotificationHandler();
    await ensureAndroidChannels(Notifications);
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
};

export const syncScheduledLocalNotifications = async ({
  weeklyRecapEnabled,
  dailyReminderEnabled,
}: {
  weeklyRecapEnabled: boolean;
  dailyReminderEnabled: boolean;
}): Promise<void> => {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    const Notifications = await loadNotifications();
    await configureNotificationHandler();
    await ensureAndroidChannels(Notifications);

    await Promise.all([
      Notifications.cancelScheduledNotificationAsync(WEEKLY_RECAP_NOTIFICATION_ID).catch(
        () => {}
      ),
      Notifications.cancelScheduledNotificationAsync(
        DAILY_REMINDER_NOTIFICATION_ID
      ).catch(() => {}),
    ]);

    if (weeklyRecapEnabled) {
      await Notifications.scheduleNotificationAsync({
        identifier: WEEKLY_RECAP_NOTIFICATION_ID,
        content: {
          title: 'Your weekly spending recap is ready',
          body: 'See how this week compared and check your Safe-to-Spend — 100% on-device.',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          channelId: Platform.OS === 'android' ? REMINDERS_CHANNEL_ID : undefined,
          weekday: 1, // Sunday
          hour: 18,
          minute: 0,
        },
      });
    }

    if (dailyReminderEnabled) {
      await Notifications.scheduleNotificationAsync({
        identifier: DAILY_REMINDER_NOTIFICATION_ID,
        content: {
          title: 'Quick check-in with Stroberi',
          body: 'Log today’s expenses in seconds to keep your budgets and insights accurate.',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          channelId: Platform.OS === 'android' ? REMINDERS_CHANNEL_ID : undefined,
          hour: 20,
          minute: 30,
        },
      });
    }
  } catch {
    // Non-fatal: notifications are strictly best-effort.
  }
};

const parseStoredStringList = (raw: unknown): string[] => {
  if (typeof raw !== 'string') {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
};

export const notifyCrossedBudgetThresholds = async (
  database: Database,
  currency: string
): Promise<void> => {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    const [budgetAlertsEnabled, budgetingEnabled, rawSentKeys] = await Promise.all([
      database.localStorage.get(STORAGE_KEYS.NOTIFICATIONS_BUDGET_ALERTS_ENABLED),
      database.localStorage.get(STORAGE_KEYS.BUDGETING_ENABLED),
      database.localStorage.get(STORAGE_KEYS.NOTIFICATIONS_SENT_BUDGET_KEYS),
    ]);

    if (budgetAlertsEnabled !== 'true' || budgetingEnabled === 'false') {
      return;
    }

    const Notifications = await loadNotifications();
    await configureNotificationHandler();

    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) {
      return;
    }

    const [budgets, budgetCategories, transactions] = await Promise.all([
      database.get<BudgetModel>('budgets').query(Q.where('isActive', true)).fetch(),
      database.get<BudgetCategoryModel>('budget_categories').query().fetch(),
      database
        .get<TransactionModel>('transactions')
        .query(Q.where('amountInBaseCurrency', Q.lt(0)))
        .fetch(),
    ]);

    if (budgets.length === 0) {
      return;
    }

    const alerts = calculateBudgetAlerts({ budgets, budgetCategories, transactions });
    const sentKeys = parseStoredStringList(rawSentKeys);
    const pending = selectNewBudgetAlertNotifications({ alerts, sentKeys, currency });

    if (pending.length === 0) {
      return;
    }

    await ensureAndroidChannels(Notifications);

    for (const notification of pending) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: notification.title,
          body: notification.body,
        },
        trigger:
          Platform.OS === 'android'
            ? {
                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                seconds: 1,
                channelId: BUDGET_CHANNEL_ID,
              }
            : null,
      });
    }

    const nextKeys = pruneSentBudgetKeys([
      ...sentKeys,
      ...pending.map((item) => item.key),
    ]);
    await database.localStorage.set(
      STORAGE_KEYS.NOTIFICATIONS_SENT_BUDGET_KEYS,
      JSON.stringify(nextKeys)
    );
  } catch {
    // Best-effort local notification; never fail transaction creation.
  }
};
