import { Crown, Lock, Sparkles } from '@tamagui/lucide-icons-2';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { Text, View } from 'tamagui';
import type { PaywallSource } from '../../lib/proGating';
import { LinkButton } from '../button/LinkButton';

type ProUpgradeBannerProps = {
  title: string;
  description: string;
  ctaLabel?: string;
  source: PaywallSource;
  compact?: boolean;
};

export const ProUpgradeBanner = ({
  title,
  description,
  ctaLabel = 'Upgrade to Pro',
  source,
  compact = false,
}: ProUpgradeBannerProps) => {
  const router = useRouter();

  const handleOpenPaywall = () => {
    router.push({ pathname: '/paywall', params: { source } });
  };

  if (compact) {
    return (
      <Pressable onPress={handleOpenPaywall}>
        <View
          backgroundColor="$gray3"
          borderWidth={1}
          borderColor="$stroberi"
          borderRadius="$4"
          padding="$3"
          marginBottom="$3"
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
          gap="$3"
        >
          <View flexDirection="row" alignItems="center" gap="$2.5" flex={1}>
            <View
              backgroundColor="$stroberi"
              width={32}
              height={32}
              borderRadius="$2"
              alignItems="center"
              justifyContent="center"
            >
              <Crown size={16} color="white" />
            </View>
            <View flex={1}>
              <Text fontSize="$3" fontWeight="bold" color="white">
                {title}
              </Text>
              <Text fontSize="$2" color="$gray10">
                {description}
              </Text>
            </View>
          </View>
          <Text fontSize="$2" fontWeight="bold" color="$stroberi">
            {ctaLabel}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View
      backgroundColor="$gray3"
      borderWidth={1}
      borderColor="$stroberi"
      borderRadius="$4"
      padding="$4"
      marginBottom="$3"
      gap="$3"
    >
      <View flexDirection="row" alignItems="center" gap="$2">
        <View
          backgroundColor="$stroberi"
          width={32}
          height={32}
          borderRadius="$2"
          alignItems="center"
          justifyContent="center"
        >
          <Sparkles size={16} color="white" />
        </View>
        <View flex={1}>
          <Text fontSize="$2" fontWeight="600" color="$stroberi">
            STROBERI PRO
          </Text>
          <Text fontSize="$5" fontWeight="bold" color="white">
            {title}
          </Text>
        </View>
        <Lock size={16} color="$gray9" />
      </View>

      <Text fontSize="$3" color="$gray10" lineHeight={20}>
        {description}
      </Text>

      <LinkButton
        backgroundColor="$stroberi"
        color="white"
        width="100%"
        justifyContent="center"
        onPress={handleOpenPaywall}
      >
        <Crown size={16} color="white" />
        <Text color="white" fontWeight="bold" fontSize="$4">
          {ctaLabel}
        </Text>
      </LinkButton>
    </View>
  );
};
