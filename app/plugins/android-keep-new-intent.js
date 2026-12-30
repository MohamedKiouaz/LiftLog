const { withMainActivity } = require('expo/config-plugins');

const override = `
  override fun onNewIntent(intent: android.content.Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }
`;

/** Keeps the link that opens a screen Android has closed in the background. See docs/TechDebt.md. */
function keepNewIntent(contents) {
  if (contents.includes('fun onNewIntent')) {
    return contents;
  }
  return contents.replace(/(class MainActivity : ReactActivity\(\) \{\n)/, `$1${override.slice(1)}\n`);
}

module.exports = (config) =>
  withMainActivity(config, (activity) => {
    activity.modResults.contents = keepNewIntent(activity.modResults.contents);
    return activity;
  });
module.exports.keepNewIntent = keepNewIntent;
