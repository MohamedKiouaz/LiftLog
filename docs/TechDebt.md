# Tech debt ledger

Workarounds we carry for bugs or gaps in other projects, and what has to happen before each workaround can go. Check
this list when upgrading a dependency the list names, and add an entry whenever you add a workaround like these.

Each entry says where the workaround lives, why it exists, when it can be removed, and how to check that removing
the workaround is safe.

## react-native-screens orientation-reset flag

- **Where:** `app/src/app/_layout.tsx` sets
  `featureFlags.experiment.androidResetScreenShadowStateOnOrientationChangeEnabled = false`.
- **Why:** On Android, a screen that is covered during a rotation round trip keeps a stale header correction in
  its shadow node. `measure` and `measureInWindow` then report y one header height too large, while the native
  views are in the right place. Anything positioned from a measurement lands in the wrong spot, such as the edit
  dock sitting a header height above the keyboard, or a popover pointing below its trigger.
- **Remove when:** Unknown. The upstream fix in react-native-screens 4.29.0
  ([software-mansion/react-native-screens#4760](https://github.com/software-mansion/react-native-screens/pull/4760))
  does not cover this case: the bug still reproduces on 4.30.1 with the flag removed.
- **Verify:** On Android, start a workout, switch to another tab, rotate to landscape and back, return to the
  workout and edit a weight. The edit dock should sit directly on the keyboard.

## The CLI adapts `node:sqlite` to Drizzle's better-sqlite3 session

- **Where:** `toBetterSQLiteClient` in `app/packages/cli/src/database.ts`.
- **Why:** The Drizzle version that the app uses has no driver for `node:sqlite`. The better-sqlite3 package needs a native build on
  each computer, and `node:sqlite` is part of Node.
- **Remove when:** The app uses a Drizzle version that has a `node:sqlite` driver.
- **Verify:** Run `npm run cli -- sync` and `npm run cli -- get workouts` on a paired computer.

## expo-splash-screen keeps the Android splash up on every launch

- **Where:** `app/patches/expo-splash-screen+58.0.12.patch` resets `keepSplashScreenOnScreen` in
  `SplashScreenManager.registerOnActivity`.
- **Why:** `SplashScreenManager` is a process-wide singleton, and the flag is never reset after the first `hide()`.
  On a warm start, where the app was swiped away but the process is still alive, the activity is recreated and
  the splash drops on the first frame. A blank window shows until the animated splash overlay draws.
- **Remove when:** expo-splash-screen resets the flag itself when it registers on an activity.
- **Verify:** On a release build on Android, open the app, swipe it away from recents without force stopping it, and
  open it again. The logo should be on screen from the first frame, with no blank window before it.

## Compose icons in native buttons and page actions sit in a fixed-size box

- **Where:** `app/src/components/foundation/native-button/native-button.android.tsx` and
  `app/src/components/foundation/page-actions/page-actions.android.tsx` wrap each `Icon` in a `Box`
  sized to the icon.
- **Why:** The expo-ui Android `Icon` loads its source asynchronously and draws nothing until the load finishes.
  A `matchContents` host measures the button without the icon on its first frame, then grows once the icon
  arrives. Because the host is laid out narrower than the button for that frame, the button overflows to the
  right and pushes its neighbours with it, such as the card actions on Home.
- **Remove when:** expo-ui's `Icon` reserves its `size` while the source loads.
- **Verify:** On Android, start a workout from Home. The card actions should not shift right for a frame when
  the current workout card appears.

## The edit dock turns off Android keyboard panning

- **Where:** `EditDockHost` in `app/src/components/foundation/edit-dock/edit-dock.tsx` sets
  `SOFT_INPUT_ADJUST_NOTHING` while its page is focused, and restores the default mode when the page loses focus.
- **Why:** The app uses `softwareKeyboardLayoutMode: "pan"`. Android pans the whole window when an input takes focus
  behind a keyboard that is already open, and the window stays panned after the input slides into view. The edit
  dock then floats above the keyboard by the pan distance. `measure` and `measureInWindow` stay correct, because the
  pan moves the window and not the layout.
- **Remove when:** The app uses `softwareKeyboardLayoutMode: "resize"`, after checking every screen that relies on
  the pan to reveal an input.
- **Verify:** On Android, open the exercise editor from a workout with the keyboard up, go back to the workout and
  open workout notes. The edit dock should sit directly on the keyboard.

## The snackbar action needs the gesture-handler touchable

- **Where:** the action button of `Snackbar` in `app/src/components/app-shell/snackbar-provider.tsx` uses
  `TouchableRipple` instead of a plain `Pressable`.
- **Why:** When a `TouchableRipple` closes its own screen, React Native 0.88 never gets the end of that touch in JS and
  keeps the removed view as the touch responder. The next press on a plain `Pressable` is then ignored.
- **Remove when:** React Native releases the responder when its view is unmounted.
- **Verify:** On Android, add an exercise from the search during a workout, then press Undo. The first press should
  remove the exercise.

## Expo drops a link that arrives while Android recreates the activity

- **Where:** `app/plugins/android-keep-new-intent.js` overrides `onNewIntent` in the generated `MainActivity`.
- **Why:** When Android has closed the app in the background, a link recreates the activity and calls `onNewIntent` straight
  after. `ReactActivityDelegateWrapper.onNewIntent` returns early until the app is loaded, so the app opens without following
  the link. Keeping the new intent on the activity lets `Linking.getInitialURL` find it.
- **Remove when:** Expo passes on the intents it receives before the app is loaded.
- **Verify:** On Android, open the app, go to the home screen, run `adb shell am kill com.limajuice.liftlog`, and press Start on
  the next workout widget. The workout should open.

## Our own config plugin runs expo-widgets on Android only

- **Where:** `app/plugins/android-widgets.js` calls the Android half of the expo-widgets config plugin and sets
  `updatePeriodMillis` to half an hour. `refreshWidgetAt` in `app/modules/native-lib` also sets an alarm for the moment the
  adaptive widget moves on, because Android sometimes drops the periodic refresh when the app is updated.
  `expo.autolinking.ios.exclude` in `app/package.json` leaves the iOS pod out.
- **Why:** The plugin always adds a widget extension and an app group to the iOS app, even without any iOS widget. On Android
  it has no scheduled updates and writes `updatePeriodMillis="0"`, so the adaptive widget would never move on to the next
  workout, or follow dark mode, until the app opens
  ([expo/expo#51633](https://github.com/expo/expo/issues/51633),
  [expo/expo#55833](https://github.com/expo/expo/issues/55833)).
- **Remove when:** expo-widgets has a setting for the refresh period or supports `updateTimeline` on Android, and the app has
  iOS widgets or the plugin can skip iOS.
- **Verify:** On Android, add the Adaptive widget, close the app and switch the system to dark mode. The widget should turn dark
  within an hour. Do not force stop the app first, because that can cancel the refresh.
