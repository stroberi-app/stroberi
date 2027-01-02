const { withAppDelegate, withInfoPlist } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const sceneDelegateClass = 'StroberiSceneDelegate';

module.exports = function withSceneLifecycle(config) {
  config = withInfoPlist(config, (mod) => {
    const manifest = mod.modResults.UIApplicationSceneManifest;
    if (
      manifest &&
      manifest.UISceneConfigurations?.UIWindowSceneSessionRoleApplication?.[0]
        ?.UISceneDelegateClassName !== sceneDelegateClass
    ) {
      throw new Error('Remove withSceneLifecycle once the Expo template provides its own scene manifest.');
    }

    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          { UISceneDelegateClassName: sceneDelegateClass },
        ],
      },
    };
    return mod;
  });

  return withAppDelegate(config, (mod) => {
    if (mod.modResults.language !== 'swift') {
      throw new Error('withSceneLifecycle requires the Expo SDK 54 Swift AppDelegate.');
    }
    const sceneDelegate = readFileSync(join(__dirname, 'scenes/StroberiSceneDelegate.swift'), 'utf8');
    mod.modResults.contents = mergeContents({
      src: mod.modResults.contents,
      newSrc: `${sceneDelegate.trimEnd()}\n`,
      tag: 'stroberi-scene-lifecycle',
      anchor: /^@UIApplicationMain$/,
      offset: 0,
      comment: '//',
    }).contents;
    return mod;
  });
};
