const { withDangerousMod } = require('expo/config-plugins');
const withAndroidWidgets = require('expo-widgets/plugin/build/android/withAndroidWidgets').default;
const fs = require('fs');
const path = require('path');

const widgets = [
  {
    name: 'Adaptive',
    displayName: 'Adaptive',
    description: 'Last workout, then the next one',
    android: {
      minWidth: 110,
      minHeight: 40,
      targetCellWidth: 2,
      targetCellHeight: 1,
      resizeMode: 'horizontal',
      initialLayout: './src/widgets/adaptive-widget.android.tsx',
    },
  },
];

function refreshEveryHalfHour(xml) {
  const refreshed = xml.replace('android:updatePeriodMillis="0"', 'android:updatePeriodMillis="1800000"');
  if (refreshed === xml) {
    throw new Error('expo-widgets no longer sets updatePeriodMillis to 0. See docs/TechDebt.md.');
  }
  return refreshed;
}

/** Adds the widgets made with expo-widgets, on Android only. See docs/TechDebt.md. */
module.exports = (config) =>
  // The mod added last runs first, so this one finds the files that expo-widgets wrote.
  withAndroidWidgets(
    withDangerousMod(config, [
      'android',
      (mod) => {
        const file = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml/adaptive_info.xml');
        fs.writeFileSync(file, refreshEveryHalfHour(fs.readFileSync(file, 'utf8')));
        return mod;
      },
    ]),
    { widgets },
  );
