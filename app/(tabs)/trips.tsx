import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Q } from '@nozbe/watermelondb';
import { useDatabase } from '@nozbe/watermelondb/hooks';
import { PlusCircle } from '@tamagui/lucide-icons-2';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, View } from 'tamagui';
import { LinkButton } from '../../components/button/LinkButton';
import { ProUpgradeBanner } from '../../components/pro/ProUpgradeBanner';
import { TripFormSheet } from '../../components/sheet/TripFormSheet';
import TripsList from '../../components/TripsList';
import type { TripModel } from '../../database/trip-model';
import { useRevenueCat } from '../../hooks/useRevenueCat';
import { canCreateTrip, FREE_TRIP_LIMIT } from '../../lib/proGating';

export default function TripsScreen() {
  const { top } = useSafeAreaInsets();
  const database = useDatabase();
  const router = useRouter();
  const tripFormSheetRef = useRef<BottomSheetModal | null>(null);
  const [tripToEdit, setTripToEdit] = useState<TripModel | null>(null);
  const [activeTripCount, setActiveTripCount] = useState(0);
  const { hasPro } = useRevenueCat();

  useEffect(() => {
    const subscription = database
      .get<TripModel>('trips')
      .query(Q.where('isArchived', false))
      .observeCount()
      .subscribe(setActiveTripCount);

    return () => subscription.unsubscribe();
  }, [database]);

  const handleAddTrip = () => {
    if (!canCreateTrip({ activeTripCount, hasPro })) {
      router.push({ pathname: '/paywall', params: { source: 'trips' } });
      return;
    }
    setTripToEdit(null);
    tripFormSheetRef.current?.present();
  };

  const handleEditTrip = (trip: TripModel) => {
    setTripToEdit(trip);
    tripFormSheetRef.current?.present();
  };

  const handlePressTrip = (trip: TripModel) => {
    // For now, pressing a trip opens the edit sheet
    // In the future, this could navigate to trip details
    handleEditTrip(trip);
  };

  const handleSuccess = () => {
    setTripToEdit(null);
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
            Trips
          </Text>
          <LinkButton backgroundColor="$green" onPress={handleAddTrip} spacing="small">
            <PlusCircle size={20} color="white" />
          </LinkButton>
        </View>

        {!hasPro && activeTripCount >= FREE_TRIP_LIMIT && (
          <ProUpgradeBanner
            compact
            source="trips"
            title={`${FREE_TRIP_LIMIT} of ${FREE_TRIP_LIMIT} free active trip used`}
            description="Upgrade to Pro for unlimited trips across 36 currencies"
            ctaLabel="Unlock"
          />
        )}

        <TripsList
          database={database}
          onAdd={handleAddTrip}
          onEdit={handleEditTrip}
          onPress={handlePressTrip}
        />
      </View>

      <TripFormSheet
        sheetRef={tripFormSheetRef}
        trip={tripToEdit}
        onSuccess={handleSuccess}
      />
    </>
  );
}
