import { useActionSheet } from '@expo/react-native-action-sheet';
import { Q } from '@nozbe/watermelondb';
import { useDatabase } from '@nozbe/watermelondb/hooks';
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Clock,
  LayoutGrid,
  Plane,
  User,
} from '@tamagui/lucide-icons-2';
import {
  type ErrorBoundaryProps,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View as RNView,
} from 'react-native';
import type { ParamListBase } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FullWindowOverlay } from 'react-native-screens';
import { Input, type InputRef, Text, TextArea, View, YGroup } from 'tamagui';
import { LinkButton } from '../components/button/LinkButton';
import { CreateExpenseItem } from '../components/CreateExpenseItem';
import { CurrencyInput } from '../components/CurrencyInput';
import { CurrencySelect } from '../components/CurrencySelect';
import { DatePicker } from '../components/DatePicker';
import { StyledScrollView } from '../components/StyledScrollView';
import { TripSelect } from '../components/TripSelect';
import type { CategoryModel } from '../database/category-model';
import {
  createTransaction,
  getTransactionForEditing,
  updateTransaction,
} from '../database/actions/transactions';
import { getMostRecentActiveTrip } from '../database/actions/trips';
import type { TransactionModel } from '../database/transaction-model';
import type { TripModel } from '../database/trip-model';
import {
  buildTransactionPayload,
  getAmountValidationMessage,
  getDefaultSelectedCurrency,
  getInitialTransactionAmount,
  parseTransactionRouteParams,
  shouldAutoPopulateActiveTrip,
  shouldFocusTransactionAmountInput,
} from '../features/transactions/form';
import { MissingCurrencyRateError } from '../lib/currencyConversion';
import { useDefaultCurrency } from '../hooks/useDefaultCurrency';
import { useTripsEnabled } from '../hooks/useTripsEnabled';
import useToast from '../hooks/useToast';
import { useTransactionFormSheets } from '../hooks/useTransactionFormSheets';
import { registerCategorySelectionHandler } from '../lib/categorySelectionBridge';
import {
  buildMerchantHistory,
  filterMerchantSuggestions,
  type MerchantHistoryEntry,
} from '../lib/merchantSuggestions';
import { notifyCrossedBudgetThresholds } from '../lib/notifications';
import { maybeRequestStoreReview } from '../lib/reviewPrompt';

const IOSModalOverlayContainer = ({ children }: { children?: ReactNode }) => (
  <FullWindowOverlay>
    <RNView style={StyleSheet.absoluteFill}>{children}</RNView>
  </FullWindowOverlay>
);

const modalContainerComponent =
  Platform.OS === 'ios' ? IOSModalOverlayContainer : undefined;

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const router = useRouter();

  return (
    <StyledScrollView>
      <View flex={1} minHeight={420} justifyContent="center" gap="$4">
        <Text color="white" fontSize="$7" fontWeight="700">
          Transaction screen failed to load
        </Text>
        <Text color="gray" fontSize="$3">
          {error.message || 'Close this screen and try again.'}
        </Text>
        <View flexDirection="row" gap="$2">
          <LinkButton backgroundColor="$green" color="white" onPress={retry}>
            Try Again
          </LinkButton>
          <LinkButton
            backgroundColor="transparent"
            color="gray"
            onPress={() => router.back()}
          >
            Back
          </LinkButton>
        </View>
      </View>
    </StyledScrollView>
  );
}

function CreateTransaction() {
  const {
    currencySheetRef,
    tripSheetRef,
    isCurrencySheetMounted,
    isTripSheetMounted,
    requestSheetOpen,
  } = useTransactionFormSheets();
  const params = useLocalSearchParams();
  const router = useRouter();
  const database = useDatabase();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const amountInputRef = useRef<InputRef | null>(null);
  const categorySelectionIdRef = useRef(
    `create-transaction-${Date.now()}-${Math.random()}`
  );
  const toast = useToast();
  const { showActionSheetWithOptions } = useActionSheet();
  const { legacyCategory, legacyTransaction, transactionId, transactionType } =
    parseTransactionRouteParams(params);

  const { defaultCurrency, isDefaultCurrencyLoaded } = useDefaultCurrency();
  const { tripsEnabled } = useTripsEnabled();

  const [transaction, setTransaction] = useState<TransactionModel | null>(
    legacyTransaction ?? null
  );
  const [selectedCategory, setSelectedCategory] = useState<CategoryModel | null>(
    legacyCategory ?? null
  );
  const [selectedTrip, setSelectedTrip] = useState<TripModel | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState(
    getDefaultSelectedCurrency(legacyTransaction)
  );
  const [amount, setAmount] = useState(
    getInitialTransactionAmount(transactionType, legacyTransaction)
  );
  const [note, setNote] = useState(transaction?.note ?? '');
  const [merchantName, setMerchantName] = useState(transaction?.merchant ?? '');
  const [date, setDate] = useState(
    legacyTransaction?.date ? new Date(legacyTransaction.date) : new Date()
  );
  const [isSaving, setIsSaving] = useState(false);
  const [amountValidationError, setAmountValidationError] = useState<string | null>(null);
  const [isMerchantFocused, setIsMerchantFocused] = useState(false);
  const [merchantHistory, setMerchantHistory] = useState<MerchantHistoryEntry[]>([]);
  const [categoriesById, setCategoriesById] = useState<Map<string, CategoryModel>>(
    () => new Map()
  );

  useEffect(() => {
    let isMounted = true;

    const loadMerchantSuggestions = async () => {
      try {
        const [recentTransactions, allCategories] = await Promise.all([
          database
            .get<TransactionModel>('transactions')
            .query(Q.sortBy('date', Q.desc), Q.take(250))
            .fetch(),
          database.get<CategoryModel>('categories').query().fetch(),
        ]);

        if (!isMounted) {
          return;
        }

        setMerchantHistory(buildMerchantHistory(recentTransactions));
        setCategoriesById(
          new Map(allCategories.map((category) => [category.id, category]))
        );
      } catch {
        // Non-fatal: manual merchant typing still works without history.
      }
    };

    void loadMerchantSuggestions();

    return () => {
      isMounted = false;
    };
  }, [database]);

  const merchantSuggestions = useMemo(
    () =>
      filterMerchantSuggestions({
        query: merchantName,
        history: merchantHistory,
        limit: 5,
      }),
    [merchantHistory, merchantName]
  );

  const handleSelectMerchantSuggestion = useCallback(
    (entry: MerchantHistoryEntry) => {
      setMerchantName(entry.merchant);
      if (!selectedCategory && entry.categoryId) {
        const suggestedCategory = categoriesById.get(entry.categoryId);
        if (suggestedCategory) {
          setSelectedCategory(suggestedCategory);
        }
      }
      setIsMerchantFocused(false);
    },
    [categoriesById, selectedCategory]
  );

  useEffect(
    () =>
      registerCategorySelectionHandler(categorySelectionIdRef.current, (category) => {
        if (!Array.isArray(category)) {
          setSelectedCategory(category);
        }
      }),
    []
  );

  useEffect(() => {
    let isMounted = true;

    const loadTransactionById = async () => {
      if (!transactionId) {
        return;
      }

      try {
        const loaded = await getTransactionForEditing(transactionId);

        if (!isMounted) {
          return;
        }

        setTransaction(loaded.transaction);
        setSelectedCategory(loaded.category);
        setSelectedTrip(loaded.trip);
        setSelectedCurrency(loaded.transaction.currencyCode);
        setAmount(loaded.transaction.amount.toString());
        setNote(loaded.transaction.note ?? '');
        setMerchantName(loaded.transaction.merchant ?? '');
        setDate(new Date(loaded.transaction.date));
      } catch {
        // Logged by the action; the form stays usable with route params.
      }
    };

    loadTransactionById();

    return () => {
      isMounted = false;
    };
  }, [transactionId]);

  const handleAmountChange = (value: string) => {
    setAmount(value);
    if (amountValidationError) {
      setAmountValidationError(null);
    }
  };

  const handleSubmit = async (allowMissingRate = false) => {
    if (isSaving) {
      return;
    }

    if (!defaultCurrency) {
      toast.show({
        title: 'Error',
        message: 'Default currency not set',
        preset: 'error',
        haptic: 'error',
      });
      return;
    }

    const amountMessage = getAmountValidationMessage(amount, amountValidationError);
    if (amountMessage) {
      toast.show({
        title: 'Invalid Amount',
        message: amountMessage,
        preset: 'error',
        haptic: 'error',
      });
      return;
    }

    const amountValue = Number(amount);
    setIsSaving(true);

    try {
      const payload = buildTransactionPayload({
        merchant: merchantName,
        amount: amountValue,
        selectedCategory,
        date,
        currencyCode: selectedCurrency,
        note,
        baseCurrency: defaultCurrency,
        selectedTrip,
        allowMissingRate,
      });

      const savedTransaction = transaction
        ? await updateTransaction({
            id: transaction.id,
            ...payload,
          })
        : await createTransaction(payload);

      if (savedTransaction.conversionStatus === 'stale') {
        toast.show({
          title: 'Rate Warning',
          message:
            'Saved using a stale exchange rate. Update your connection to refresh rates.',
          preset: 'custom',
          haptic: 'warning',
        });
      }

      if (!transaction) {
        if (savedTransaction.amountInBaseCurrency < 0) {
          void notifyCrossedBudgetThresholds(database, defaultCurrency);
        }
        void maybeRequestStoreReview(database);
      }

      setIsSaving(false);
      router.back();
    } catch (error) {
      if (error instanceof MissingCurrencyRateError && !allowMissingRate) {
        setIsSaving(false);
        showActionSheetWithOptions(
          {
            title: 'Exchange Rate Unavailable',
            message:
              'No live conversion rate is available right now. Save anyway using 1:1 and mark this transaction for later review?',
            options: ['Save Anyway', 'Cancel'],
            cancelButtonIndex: 1,
          },
          (buttonIndex) => {
            if (buttonIndex === 0) {
              handleSubmit(true);
            }
          }
        );
        return;
      }

      setIsSaving(false);
      toast.show({
        title: 'Error',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to save transaction. Please try again.',
        preset: 'error',
        haptic: 'error',
      });
    }
  };

  // Selecting a trip also adopts its preferred currency, if it has one.
  const handleTripSelect = useCallback((trip: TripModel | null) => {
    setSelectedTrip(trip);
    if (trip?.currencyCode) {
      setSelectedCurrency(trip.currencyCode);
    }
  }, []);

  // Auto-populate with active trip when creating a new transaction
  useEffect(() => {
    const loadActiveTrip = async () => {
      if (
        !shouldAutoPopulateActiveTrip({
          transaction,
          transactionId,
          tripsEnabled,
        })
      ) {
        return;
      }

      try {
        const currentTrip = await getMostRecentActiveTrip();
        if (currentTrip) {
          handleTripSelect(currentTrip);
        }
      } catch {
        // Logged by the action; the trip can still be picked manually.
      }
    };

    loadActiveTrip();
  }, [handleTripSelect, transaction, transactionId, tripsEnabled]);

  useEffect(() => {
    !transaction?.currencyCode && defaultCurrency && setSelectedCurrency(defaultCurrency);
  }, [defaultCurrency, transaction?.currencyCode]);

  useEffect(() => {
    if (isDefaultCurrencyLoaded && !defaultCurrency) {
      requestSheetOpen('currency');
    }
  }, [defaultCurrency, isDefaultCurrencyLoaded, requestSheetOpen]);

  // Autofocus the amount input once the modal present animation completes.
  // `autoFocus` alone is unreliable on modally-presented native-stack screens,
  // so we focus on `transitionEnd` (the open transition) instead.
  useEffect(() => {
    if (!shouldFocusTransactionAmountInput({ platform: Platform.OS, transaction })) {
      return;
    }

    const unsubscribe = navigation.addListener('transitionEnd', (event) => {
      if (event.data?.closing) {
        return;
      }
      amountInputRef.current?.focus();
    });

    return unsubscribe;
  }, [navigation, transaction]);

  return (
    <>
      <StyledScrollView keyboardShouldPersistTaps="always">
        <View flexDirection="row" justifyContent="space-between" alignItems="center">
          <LinkButton
            backgroundColor="transparent"
            paddingHorizontal="$2"
            color="gray"
            onPress={() => router.back()}
            disabled={isSaving}
          >
            <ArrowLeft size={20} color="gray" />
            Back
          </LinkButton>
          <LinkButton
            color="white"
            backgroundColor="$green"
            onPress={() => handleSubmit(false)}
            disabled={isSaving || !defaultCurrency}
            opacity={isSaving || !defaultCurrency ? 0.6 : 1}
          >
            {isSaving ? 'Saving...' : 'Save'}
          </LinkButton>
        </View>
        {!defaultCurrency && (
          <View
            mt="$3"
            mb="$1"
            padding="$2"
            borderRadius="$3"
            backgroundColor="$gray3"
            borderColor="$yellow"
            borderWidth={1}
          >
            <Text color="$yellow" fontSize="$2">
              Set your default currency to continue.
            </Text>
          </View>
        )}
        <View mt="$8">
          <CurrencyInput
            ref={amountInputRef}
            onCurrencySelect={() => {
              requestSheetOpen('currency');
            }}
            selectedCurrency={selectedCurrency}
            value={amount}
            onChangeText={handleAmountChange}
            focusOnMount={shouldFocusTransactionAmountInput({
              platform: Platform.OS,
              transaction,
            })}
            onValidationError={setAmountValidationError}
          />
        </View>

        <YGroup borderWidth={1} borderColor="$borderColor" mt="$4">
          <CreateExpenseItem IconComponent={Calendar} label="Date">
            <DatePicker mode="date" date={date} setDate={setDate} />
          </CreateExpenseItem>
          <CreateExpenseItem IconComponent={Clock} label="Time">
            <DatePicker mode="time" date={date} setDate={setDate} />
          </CreateExpenseItem>
          <CreateExpenseItem IconComponent={User} label="Merchant/Payee">
            <Input
              placeholder="Enter merchant name"
              flex={1}
              fontSize="$2"
              value={merchantName}
              onChangeText={setMerchantName}
              onFocus={() => setIsMerchantFocused(true)}
              onBlur={() => setIsMerchantFocused(false)}
            />
          </CreateExpenseItem>
          {isMerchantFocused && merchantSuggestions.length > 0 && (
            <View
              backgroundColor="$gray2"
              paddingVertical="$2"
              paddingHorizontal="$3"
              borderTopWidth={1}
              borderColor="$borderColor"
            >
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="always"
                showsHorizontalScrollIndicator={false}
              >
                <View flexDirection="row" gap="$2">
                  {merchantSuggestions.map((entry) => {
                    const suggestedCategory = entry.categoryId
                      ? categoriesById.get(entry.categoryId)
                      : undefined;
                    return (
                      <Pressable
                        key={entry.merchant}
                        onPress={() => handleSelectMerchantSuggestion(entry)}
                      >
                        <View
                          flexDirection="row"
                          alignItems="center"
                          gap="$1.5"
                          backgroundColor="$gray4"
                          borderWidth={1}
                          borderColor="$gray6"
                          borderRadius="$5"
                          paddingHorizontal="$3"
                          paddingVertical="$1.5"
                        >
                          {suggestedCategory && (
                            <Text fontSize="$2">{suggestedCategory.icon}</Text>
                          )}
                          <Text fontSize="$2" color="white" fontWeight="600">
                            {entry.merchant}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}
          <CreateExpenseItem IconComponent={LayoutGrid} label="Category">
            <LinkButton
              color="white"
              onPress={() => {
                router.push({
                  pathname: '/select-category',
                  params: {
                    selectionId: categorySelectionIdRef.current,
                    selectedCategoryId: selectedCategory?.id,
                  },
                });
              }}
            >
              {selectedCategory ? (
                <View flexDirection="row" alignItems="center" gap="$2">
                  <Text>{selectedCategory.icon}</Text>
                  <Text>{selectedCategory.name} </Text>
                  <ChevronRight color="white" size={18} />
                </View>
              ) : (
                <View flexDirection="row" alignItems="center" gap="$2">
                  <Text>Uncategorized</Text>
                  <ChevronRight color="white" size={18} />
                </View>
              )}
            </LinkButton>
          </CreateExpenseItem>
          {tripsEnabled && (
            <CreateExpenseItem IconComponent={Plane} label="Trip">
              <LinkButton
                color="white"
                onPress={() => {
                  requestSheetOpen('trip');
                }}
              >
                {selectedTrip ? (
                  <View flexDirection="row" alignItems="center" gap="$2">
                    <Text>{selectedTrip.icon}</Text>
                    <Text>{selectedTrip.name}</Text>
                    <ChevronRight color="white" size={18} />
                  </View>
                ) : (
                  <View flexDirection="row" alignItems="center" gap="$2">
                    <Text>No Trip</Text>
                    <ChevronRight color="white" size={18} />
                  </View>
                )}
              </LinkButton>
            </CreateExpenseItem>
          )}
        </YGroup>
        <View mt="$4">
          <TextArea
            placeholder="Enter a note"
            size="$5"
            value={note}
            onChangeText={setNote}
          />
        </View>
      </StyledScrollView>
      {isCurrencySheetMounted && (
        <CurrencySelect
          sheetRef={currencySheetRef}
          containerComponent={modalContainerComponent}
          onSelect={(currency) => {
            setSelectedCurrency(currency.code);
            currencySheetRef.current?.close();
          }}
          selectedCurrency={selectedCurrency}
        />
      )}
      {tripsEnabled && isTripSheetMounted && (
        <TripSelect
          sheetRef={tripSheetRef}
          selectedTrip={selectedTrip}
          onSelect={handleTripSelect}
          containerComponent={modalContainerComponent}
        />
      )}
    </>
  );
}

export default CreateTransaction;
