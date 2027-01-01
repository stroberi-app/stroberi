import { CheckCircle2, Crown, ShieldCheck, X } from '@tamagui/lucide-icons-2';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, Spinner, Text, View } from 'tamagui';
import { LinkButton } from '../components/button/LinkButton';
import { useRevenueCat } from '../hooks/useRevenueCat';
import useToast from '../hooks/useToast';
import { getPaywallCopy, PRO_HIGHLIGHTS, parsePaywallSource } from '../lib/proGating';
import {
  formatPurchasesError,
  hasActiveProEntitlement,
  type ProPlanKind,
} from '../lib/revenuecat';

const BASE_WEBSITE_URL = 'https://stroberi.app';

export default function PaywallScreen() {
  const params = useLocalSearchParams<{ source?: string | string[] }>();
  const router = useRouter();
  const toast = useToast();
  const { top, bottom } = useSafeAreaInsets();
  const {
    plans,
    hasPro,
    isConfigured,
    isLoading,
    isPurchasing,
    isRestoring,
    error,
    purchasePackage,
    restorePurchases,
    refreshOfferings,
  } = useRevenueCat();

  const source = useMemo(() => parsePaywallSource(params.source), [params.source]);
  const copy = useMemo(() => getPaywallCopy(source), [source]);

  const [selectedKind, setSelectedKind] = useState<ProPlanKind>('annual');

  useEffect(() => {
    if (plans.length > 0 && !plans.some((plan) => plan.kind === selectedKind)) {
      setSelectedKind(plans[0].kind);
    }
  }, [plans, selectedKind]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.kind === selectedKind) ?? plans[0] ?? null,
    [plans, selectedKind]
  );

  const handlePurchase = async () => {
    if (isPurchasing || isRestoring) {
      return;
    }

    if (!selectedPlan) {
      return;
    }

    if (!selectedPlan.pkg) {
      if (!isConfigured) {
        Alert.alert(
          'Store not configured',
          'In-app purchases are not configured in this build yet. Add your RevenueCat public SDK keys to test live purchases.'
        );
        return;
      }

      try {
        await refreshOfferings();
      } catch {
        // Error state is handled by context.
      }
      Alert.alert(
        'Plans loading',
        'Store pricing is still loading. Please try again in a moment.'
      );
      return;
    }

    try {
      const updatedInfo = await purchasePackage(selectedPlan.pkg);
      if (hasActiveProEntitlement(updatedInfo)) {
        toast.show({
          title: 'Welcome to Stroberi Pro',
          message: 'All Pro features are now unlocked on your device.',
          preset: 'done',
          haptic: 'success',
        });
        router.back();
      }
    } catch (err) {
      Alert.alert('Purchase failed', formatPurchasesError(err));
    }
  };

  const handleRestore = async () => {
    if (isPurchasing || isRestoring) {
      return;
    }

    try {
      const restoredInfo = await restorePurchases();
      if (hasActiveProEntitlement(restoredInfo)) {
        toast.show({
          title: 'Purchases Restored',
          message: 'Stroberi Pro is active on this device.',
          preset: 'done',
          haptic: 'success',
        });
        router.back();
      } else {
        Alert.alert(
          'No Active Purchases',
          'No active Stroberi Pro purchase was found for this store account.'
        );
      }
    } catch (err) {
      Alert.alert('Restore failed', formatPurchasesError(err));
    }
  };

  const ctaText = useMemo(() => {
    if (!selectedPlan) {
      return copy.primaryCta;
    }
    if (selectedPlan.trialLabel) {
      return `Start ${selectedPlan.trialLabel}`;
    }
    if (selectedPlan.kind === 'lifetime') {
      return `Unlock Lifetime · ${selectedPlan.priceString}`;
    }
    return `Continue · ${selectedPlan.priceString} ${selectedPlan.billingCaption}`;
  }, [copy.primaryCta, selectedPlan]);

  return (
    <View
      flex={1}
      backgroundColor="$bgPrimary"
      paddingTop={Platform.OS === 'ios' ? '$4' : top || '$3'}
    >
      <View
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
        paddingHorizontal="$3"
        paddingBottom="$2"
      >
        <View
          backgroundColor="$gray3"
          borderColor="$stroberi"
          borderWidth={1}
          borderRadius="$6"
          paddingHorizontal="$3"
          paddingVertical="$1.5"
          flexDirection="row"
          alignItems="center"
          gap="$1.5"
        >
          <Crown size={14} color="$stroberi" />
          <Text fontSize="$2" fontWeight="bold" color="$stroberi">
            {copy.badge}
          </Text>
        </View>

        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Close paywall"
          hitSlop={12}
        >
          <View
            backgroundColor="$gray3"
            width={34}
            height={34}
            borderRadius={17}
            alignItems="center"
            justifyContent="center"
          >
            <X size={18} color="$gray11" />
          </View>
        </Pressable>
      </View>

      <ScrollView
        flex={1}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: bottom + 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text fontSize="$8" fontWeight="bold" color="white" marginTop="$2">
          {copy.title}
        </Text>
        <Text fontSize="$4" color="$gray10" marginTop="$2" lineHeight={22}>
          {copy.subtitle}
        </Text>

        {hasPro && (
          <View
            marginTop="$4"
            padding="$3"
            borderRadius="$4"
            backgroundColor="$gray3"
            borderWidth={1}
            borderColor="$green"
            flexDirection="row"
            alignItems="center"
            gap="$2.5"
          >
            <CheckCircle2 size={20} color="$green" />
            <Text fontSize="$3" fontWeight="600" color="white" flex={1}>
              Stroberi Pro is already active on this device.
            </Text>
          </View>
        )}

        <View marginTop="$5" gap="$3">
          {PRO_HIGHLIGHTS.map((item) => (
            <View
              key={item.id}
              flexDirection="row"
              alignItems="flex-start"
              gap="$3"
              backgroundColor="$gray2"
              borderWidth={1}
              borderColor="$gray4"
              borderRadius="$4"
              padding="$3"
            >
              <CheckCircle2 size={18} color="$green" />
              <View flex={1}>
                <Text fontSize="$4" fontWeight="600" color="white">
                  {item.title}
                </Text>
                <Text fontSize="$2" color="$gray10" marginTop="$1">
                  {item.description}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <Text
          fontSize="$5"
          fontWeight="bold"
          color="white"
          marginTop="$5"
          marginBottom="$3"
        >
          Choose your plan
        </Text>

        {isLoading ? (
          <View padding="$5" alignItems="center">
            <Spinner size="large" color="$stroberi" />
          </View>
        ) : (
          <View gap="$2.5">
            {plans.map((plan) => {
              const isSelected = selectedPlan?.kind === plan.kind;
              return (
                <Pressable
                  key={plan.kind}
                  onPress={() => setSelectedKind(plan.kind)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View
                    backgroundColor={isSelected ? '$gray3' : '$gray2'}
                    borderWidth={isSelected ? 2 : 1}
                    borderColor={isSelected ? '$stroberi' : '$gray5'}
                    borderRadius="$4"
                    padding="$3.5"
                  >
                    <View
                      flexDirection="row"
                      justifyContent="space-between"
                      alignItems="center"
                      gap="$2"
                    >
                      <View flexDirection="row" alignItems="center" gap="$2" flex={1}>
                        <Text fontSize="$5" fontWeight="bold" color="white">
                          {plan.title}
                        </Text>
                        {plan.badge && (
                          <View
                            backgroundColor={
                              plan.kind === 'annual' ? '$stroberi' : '$green'
                            }
                            paddingHorizontal="$2"
                            paddingVertical="$1"
                            borderRadius="$3"
                          >
                            <Text fontSize="$1" fontWeight="bold" color="white">
                              {plan.badge}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View alignItems="flex-end">
                        <Text fontSize="$5" fontWeight="bold" color="white">
                          {plan.priceString}
                        </Text>
                        <Text fontSize="$1" color="$gray10">
                          {plan.billingCaption}
                        </Text>
                      </View>
                    </View>

                    <Text fontSize="$2" color="$gray10" marginTop="$1.5">
                      {plan.subtitle}
                    </Text>

                    {plan.trialLabel && (
                      <Text fontSize="$2" fontWeight="600" color="$green" marginTop="$1">
                        Includes {plan.trialLabel}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {error && (
          <View
            marginTop="$3"
            padding="$3"
            borderRadius="$3"
            backgroundColor="$gray3"
            borderWidth={1}
            borderColor="$yellow"
            gap="$2"
          >
            <Text fontSize="$2" color="$yellow">
              {error}
            </Text>
            <Pressable
              onPress={() => {
                void refreshOfferings().catch(() => {});
              }}
            >
              <Text fontSize="$2" fontWeight="bold" color="white">
                Tap to retry loading plans
              </Text>
            </Pressable>
          </View>
        )}

        <View marginTop="$5" gap="$3">
          <LinkButton
            backgroundColor="$stroberi"
            color="white"
            width="100%"
            justifyContent="center"
            paddingVertical="$3.5"
            height="auto"
            onPress={handlePurchase}
            disabled={isPurchasing || isRestoring || hasPro}
            opacity={isPurchasing || isRestoring || hasPro ? 0.65 : 1}
          >
            {isPurchasing ? (
              <Spinner size="small" color="white" />
            ) : (
              <Text color="white" fontWeight="bold" fontSize="$4">
                {hasPro ? 'Stroberi Pro Active' : ctaText}
              </Text>
            )}
          </LinkButton>

          <View
            flexDirection="row"
            alignItems="center"
            gap="$2"
            backgroundColor="$gray2"
            borderRadius="$3"
            padding="$3"
          >
            <ShieldCheck size={18} color="$green" />
            <Text fontSize="$2" color="$gray10" flex={1} lineHeight={18}>
              Stroberi Pro does not change where your data lives. Your transactions stay
              100% on your device, and core tracking remains free forever.
            </Text>
          </View>
        </View>

        <View
          flexDirection="row"
          justifyContent="center"
          alignItems="center"
          gap="$4"
          marginTop="$5"
          flexWrap="wrap"
        >
          <Pressable onPress={handleRestore} disabled={isRestoring || isPurchasing}>
            <Text fontSize="$2" color="$gray10" fontWeight="600">
              {isRestoring ? 'Restoring...' : 'Restore Purchases'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/webview',
                params: { url: `${BASE_WEBSITE_URL}/terms-and-conditions` },
              })
            }
          >
            <Text fontSize="$2" color="$gray9">
              Terms
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/webview',
                params: { url: `${BASE_WEBSITE_URL}/privacy-policy` },
              })
            }
          >
            <Text fontSize="$2" color="$gray9">
              Privacy
            </Text>
          </Pressable>
        </View>

        <Text
          fontSize="$1"
          color="$gray8"
          textAlign="center"
          marginTop="$3"
          lineHeight={16}
        >
          Subscriptions renew automatically unless canceled at least 24 hours before the
          end of the current period in your App Store or Google Play settings. Lifetime is
          a one-time non-consumable purchase.
        </Text>
      </ScrollView>
    </View>
  );
}
