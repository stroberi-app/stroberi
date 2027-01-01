import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { Crown, Download, ShieldCheck, Upload } from '@tamagui/lucide-icons-2';
import dayjs from 'dayjs';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useRouter } from 'expo-router';
import type React from 'react';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spinner, Text, View } from 'tamagui';
import {
  exportFullBackupSnapshot,
  restoreFullBackupSnapshot,
} from '../../database/actions/backup';
import { useRevenueCat } from '../../hooks/useRevenueCat';
import useToast from '../../hooks/useToast';
import { doExport } from '../../lib/downloads';
import {
  buildBackupFileName,
  getBackupSummary,
  parseFullBackupJson,
} from '../../lib/fullBackup';
import { LinkButton } from '../button/LinkButton';
import { CustomBackdrop } from '../CustomBackdrop';
import { backgroundStyle, handleIndicatorStyle } from './constants';

type FullBackupSheetProps = {
  sheetRef: React.RefObject<BottomSheetModal | null>;
};

export const FullBackupSheet = ({ sheetRef }: FullBackupSheetProps) => {
  const { bottom } = useSafeAreaInsets();
  const snapPoints = useMemo(() => ['72%'], []);
  const router = useRouter();
  const toast = useToast();
  const { hasPro } = useRevenueCat();
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const handleCreateBackup = async () => {
    if (isExporting || isRestoring) {
      return;
    }

    if (!hasPro) {
      sheetRef.current?.dismiss();
      router.push({ pathname: '/paywall', params: { source: 'backup' } });
      return;
    }

    setIsExporting(true);
    try {
      const snapshot = await exportFullBackupSnapshot();
      const fileName = buildBackupFileName();
      await doExport(fileName, JSON.stringify(snapshot, null, 2), 'application/json');
      toast.show({
        title: 'Backup Created',
        message: 'Saved your complete local Stroberi workspace.',
        preset: 'done',
        haptic: 'success',
      });
      sheetRef.current?.dismiss();
    } catch (error) {
      toast.show({
        title: 'Backup Failed',
        message: error instanceof Error ? error.message : 'Unable to export backup file.',
        preset: 'error',
        haptic: 'error',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (isExporting || isRestoring) {
      return;
    }

    setIsRestoring(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'public.json', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        setIsRestoring(false);
        return;
      }

      const raw = await FileSystem.readAsStringAsync(result.assets[0].uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const backup = parseFullBackupJson(raw);
      const summary = getBackupSummary(backup);
      const formattedDate = dayjs(summary.exportedAt).isValid()
        ? dayjs(summary.exportedAt).format('MMM D, YYYY')
        : 'unknown date';

      setIsRestoring(false);

      Alert.alert(
        'Restore Full Backup?',
        `Backup from ${formattedDate} contains:\n• ${summary.transactions} transactions\n• ${summary.categories} categories\n• ${summary.budgets} budgets\n• ${summary.trips} trips\n• ${summary.recurringTransactions} recurring rules\n\nRestoring replaces the data currently stored on this device.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              setIsRestoring(true);
              try {
                await restoreFullBackupSnapshot(backup);
                toast.show({
                  title: 'Backup Restored',
                  message: `Restored ${summary.transactions} transactions and all settings.`,
                  preset: 'done',
                  haptic: 'success',
                });
                sheetRef.current?.dismiss();
              } catch (restoreError) {
                toast.show({
                  title: 'Restore Failed',
                  message:
                    restoreError instanceof Error
                      ? restoreError.message
                      : 'Unable to restore backup file.',
                  preset: 'error',
                  haptic: 'error',
                });
              } finally {
                setIsRestoring(false);
              }
            },
          },
        ]
      );
    } catch (error) {
      setIsRestoring(false);
      Alert.alert(
        'Invalid Backup File',
        error instanceof Error ? error.message : 'Could not read the selected file.'
      );
    }
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={CustomBackdrop}
      handleIndicatorStyle={handleIndicatorStyle}
      backgroundStyle={backgroundStyle}
    >
      <BottomSheetView style={{ flex: 1 }}>
        <BottomSheetScrollView
          style={{ paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingBottom: bottom + 20 }}
        >
          <Text fontSize="$7" fontWeight="bold" color="white" marginBottom="$2">
            Full Backup & Restore
          </Text>
          <Text fontSize="$3" color="$gray10" lineHeight={20} marginBottom="$4">
            Back up or move your entire Stroberi database — transactions, categories,
            budgets, trips, recurring rules, and settings — in one private file you store
            anywhere (Files, iCloud Drive, or local storage).
          </Text>

          <View
            backgroundColor="$gray3"
            borderWidth={1}
            borderColor="$gray5"
            borderRadius="$4"
            padding="$3.5"
            gap="$3"
            marginBottom="$3"
          >
            <View flexDirection="row" alignItems="center" justifyContent="space-between">
              <View flexDirection="row" alignItems="center" gap="$2">
                <Download size={18} color="$green" />
                <Text fontSize="$4" fontWeight="bold" color="white">
                  Create Full Backup
                </Text>
              </View>
              {!hasPro && (
                <View
                  backgroundColor="$stroberi"
                  paddingHorizontal="$2"
                  paddingVertical="$1"
                  borderRadius="$3"
                  flexDirection="row"
                  alignItems="center"
                  gap="$1"
                >
                  <Crown size={12} color="white" />
                  <Text fontSize="$1" fontWeight="bold" color="white">
                    PRO
                  </Text>
                </View>
              )}
            </View>
            <Text fontSize="$2" color="$gray10" lineHeight={18}>
              Saves a complete JSON snapshot for phone upgrades or offline archiving.
              Standard CSV/JSON transaction export stays free forever.
            </Text>
            <LinkButton
              backgroundColor={hasPro ? '$green' : '$stroberi'}
              color="white"
              width="100%"
              justifyContent="center"
              onPress={handleCreateBackup}
              disabled={isExporting || isRestoring}
            >
              {isExporting ? (
                <Spinner size="small" color="white" />
              ) : (
                <Text color="white" fontWeight="bold" fontSize="$4">
                  {hasPro ? 'Export Full Backup' : 'Unlock Full Backup'}
                </Text>
              )}
            </LinkButton>
          </View>

          <View
            backgroundColor="$gray3"
            borderWidth={1}
            borderColor="$gray5"
            borderRadius="$4"
            padding="$3.5"
            gap="$3"
            marginBottom="$3"
          >
            <View flexDirection="row" alignItems="center" gap="$2">
              <Upload size={18} color="$stroberi" />
              <Text fontSize="$4" fontWeight="bold" color="white">
                Restore From Backup
              </Text>
            </View>
            <Text fontSize="$2" color="$gray10" lineHeight={18}>
              Pick a previously exported Stroberi full backup file. Restoring is always
              free so your backups are never locked away.
            </Text>
            <LinkButton
              backgroundColor="$gray5"
              color="white"
              width="100%"
              justifyContent="center"
              onPress={handleRestoreBackup}
              disabled={isExporting || isRestoring}
            >
              {isRestoring ? (
                <Spinner size="small" color="white" />
              ) : (
                <Text color="white" fontWeight="bold" fontSize="$4">
                  Choose Backup File
                </Text>
              )}
            </LinkButton>
          </View>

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
              Backups never pass through Stroberi servers — you choose exactly where the
              file is saved.
            </Text>
          </View>
        </BottomSheetScrollView>
      </BottomSheetView>
    </BottomSheetModal>
  );
};
