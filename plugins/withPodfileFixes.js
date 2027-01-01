const { withFinalizedMod } = require('@expo/config-plugins');
const plist = require('@expo/plist');
const fs = require('fs');
const path = require('path');

const SIMDJSON_LINE_REGEX = /^(\s*)(pod\s+['"]simdjson['"].*)$/m;

const DEPLOYMENT_TARGET_SNIPPET = `
    min_ios = podfile_properties['ios.deploymentTarget'] || '15.1'
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || Gem::Version.new(current.to_s) < Gem::Version.new(min_ios)
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = min_ios
        end
      end
    end`;

/**
 * Keeps generated iOS native files buildable and App Store–ready across
 * `expo prebuild --clean` (runs as a finalized mod after all other plugins):
 * 1. Comments out WatermelonDB's duplicate explicit `simdjson` pod declaration
 *    (React Native autolinking already declares `@nozbe/simdjson`).
 * 2. Clamps legacy pod targets (< 15.1) up to `ios.deploymentTarget` for Xcode 27+.
 * 3. Strips `aps-environment` auto-injected by `expo-notifications`, because
 *    Stroberi uses 100% on-device local notifications and intentionally omits
 *    the Push Notifications capability on `com.stroberi`.
 */
function withPodfileFixes(config) {
  return withFinalizedMod(config, [
    'ios',
    async (modConfig) => {
      const iosRoot = modConfig.modRequest.platformProjectRoot;
      const podfilePath = path.join(iosRoot, 'Podfile');
      if (fs.existsSync(podfilePath)) {
        let content = fs.readFileSync(podfilePath, 'utf8');

        if (SIMDJSON_LINE_REGEX.test(content)) {
          content = content.replace(
            SIMDJSON_LINE_REGEX,
            `$1# WatermelonDB autolinking already declares simdjson; a second source breaks CocoaPods.\n$1# $2`
          );
        }

        if (!content.includes("build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']")) {
          const postInstallClose = /(\s*react_native_post_install\([\s\S]*?\)\n)(\s*end)/;
          if (postInstallClose.test(content)) {
            content = content.replace(
              postInstallClose,
              `$1${DEPLOYMENT_TARGET_SNIPPET}\n$2`
            );
          }
        }

        fs.writeFileSync(podfilePath, content, 'utf8');
      }

      const projectName = modConfig.modRequest.projectName || 'Stroberi';
      const entitlementsPath = path.join(iosRoot, projectName, `${projectName}.entitlements`);
      if (fs.existsSync(entitlementsPath)) {
        const raw = fs.readFileSync(entitlementsPath, 'utf8');
        const parsed = plist.default ? plist.default.parse(raw) : plist.parse(raw);
        if (parsed && Object.prototype.hasOwnProperty.call(parsed, 'aps-environment')) {
          delete parsed['aps-environment'];
          const rebuilt = plist.default ? plist.default.build(parsed) : plist.build(parsed);
          fs.writeFileSync(entitlementsPath, `${rebuilt}\n`, 'utf8');
        }
      }

      return modConfig;
    },
  ]);
}

module.exports = withPodfileFixes;
