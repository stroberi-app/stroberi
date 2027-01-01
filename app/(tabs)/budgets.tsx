import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Q } from '@nozbe/watermelondb';
import { useDatabase } from '@nozbe/watermelondb/hooks';
import { PlusCircle } from '@tamagui/lucide-icons-2';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, View } from 'tamagui';
import BudgetsList from '../../components/BudgetsList';
import { LinkButton } from '../../components/button/LinkButton';
import { ProUpgradeBanner } from '../../components/pro/ProUpgradeBanner';
import { BudgetFormSheet } from '../../components/sheet/BudgetFormSheet';
import type { BudgetModel } from '../../database/budget-model';
import type { CategoryModel } from '../../database/category-model';
import { parseBudgetInsightRoute } from '../../features/budget/insightRoute';
import { useRevenueCat } from '../../hooks/useRevenueCat';
import { canCreateBudget, FREE_BUDGET_LIMIT } from '../../lib/proGating';

export default function BudgetsScreen() {
  const params = useLocalSearchParams<{
    openCreate?: string | string[];
    categoryId?: string | string[];
  }>();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const database = useDatabase();
  const budgetFormSheetRef = React.useRef<BottomSheetModal | null>(null);
  const [budgetToEdit, setBudgetToEdit] = useState<BudgetModel | null>(null);
  const [initialCategories, setInitialCategories] = useState<CategoryModel[]>([]);
  const [activeBudgetCount, setActiveBudgetCount] = useState(0);
  const { hasPro } = useRevenueCat();

  useEffect(() => {
    const subscription = database
      .get<BudgetModel>('budgets')
      .query(Q.where('isActive', true))
      .observeCount()
      .subscribe(setActiveBudgetCount);

    return () => subscription.unsubscribe();
  }, [database]);

  const canAddBudget = canCreateBudget({ activeBudgetCount, hasPro });

  const openBudgetPaywall = useCallback(() => {
    router.push({ pathname: '/paywall', params: { source: 'budgets' } });
  }, [router]);

  const insightRoute = useMemo(
    () =>
      parseBudgetInsightRoute({
        openCreate: params.openCreate,
        categoryId: params.categoryId,
      }),
    [params.categoryId, params.openCreate]
  );

  useEffect(() => {
    if (!insightRoute) return;

    let cancelled = false;
    let presentationFrame: number | null = null;

    const openBudgetForm = async () => {
      if (!canAddBudget) {
        router.setParams({ openCreate: undefined, categoryId: undefined });
        openBudgetPaywall();
        return;
      }

      const category = insightRoute.categoryId
        ? await database
            .get<CategoryModel>('categories')
            .find(insightRoute.categoryId)
            .catch(() => null)
        : null;

      if (cancelled) return;

      setBudgetToEdit(null);
      setInitialCategories(category ? [category] : []);
      presentationFrame = requestAnimationFrame(() => {
        if (cancelled) return;

        budgetFormSheetRef.current?.present();
        router.setParams({ openCreate: undefined, categoryId: undefined });
      });
    };

    openBudgetForm();

    return () => {
      cancelled = true;
      if (presentationFrame !== null) {
        cancelAnimationFrame(presentationFrame);
      }
    };
  }, [canAddBudget, database, insightRoute, openBudgetPaywall, router]);

  const handleAddBudget = () => {
    if (!canAddBudget) {
      openBudgetPaywall();
      return;
    }
    setBudgetToEdit(null);
    setInitialCategories([]);
    budgetFormSheetRef.current?.present();
  };

  const handleEditBudget = (budget: BudgetModel) => {
    setInitialCategories([]);
    setBudgetToEdit(budget);
    budgetFormSheetRef.current?.present();
  };

  const handleSuccess = () => {
    setBudgetToEdit(null);
  };

  return (
    <>
      <View
        paddingTop={top || '$2'}
        flex={1}
        backgroundColor="$bgPrimary"
        paddingHorizontal="$2"
      >
        <View
          flexDirection="row"
          justifyContent="space-between"
          alignItems="center"
          marginBottom="$4"
        >
          <Text fontSize="$8" fontWeight="bold">
            Budgets
          </Text>
          <LinkButton backgroundColor="$green" onPress={handleAddBudget} spacing="small">
            <PlusCircle size={20} color="white" />
          </LinkButton>
        </View>

        {!hasPro && activeBudgetCount >= FREE_BUDGET_LIMIT && (
          <ProUpgradeBanner
            compact
            source="budgets"
            title={`${FREE_BUDGET_LIMIT} of ${FREE_BUDGET_LIMIT} free budget used`}
            description="Upgrade to Pro for unlimited budgets & rollover"
            ctaLabel="Unlock"
          />
        )}

        <BudgetsList
          database={database}
          onAdd={handleAddBudget}
          onEdit={handleEditBudget}
        />
      </View>

      <BudgetFormSheet
        sheetRef={budgetFormSheetRef}
        budget={budgetToEdit}
        initialCategories={initialCategories}
        onSuccess={handleSuccess}
      />
    </>
  );
}
