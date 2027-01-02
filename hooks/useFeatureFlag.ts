import { booleanSetting, useStoredSetting } from './useStoredSetting';

const defaultOffFeatureFlag = booleanSetting(false);
const defaultOnFeatureFlag = booleanSetting(true);

export const useFeatureFlag = (key: string, defaultValue = false) =>
  useStoredSetting(key, defaultValue ? defaultOnFeatureFlag : defaultOffFeatureFlag);
