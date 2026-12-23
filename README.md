# A view with an `entering` animation stays partly transparent (Android)

The reproduction of [software-mansion/react-native-reanimated#12053](https://github.com/software-mansion/react-native-reanimated/issues/12053): a blank Expo 58 app with `react-native-reanimated` 4.8.1 and `react-native-worklets` 0.14.1. The whole reproduction is [`App.tsx`](App.tsx).

> This repository was written by AI (Claude Opus 5.6) on behalf of @HuzinaPatrik.

| 4.8.1 as published | 4.8.1 with [`patches/fix.patch`](patches/fix.patch) |
| --- | --- |
| ![The page stays grey](images/published.png) | ![The page is white](images/with-fix.png) |

Both pictures were taken after the `FadeIn` had ended. The page is white on a black screen, so its grey is the opacity it stays at.

## Run it

On an Android device or emulator, in release mode, with the system's animations on:

```sh
npm install
npx expo run:android --variant release
```

1. Tap "Open again". The page below the buttons stays grey.
2. Tap "Commits: on" to turn the commits off, then "Open again". The page is white.

Two helpers stand in for the work of a real screen and make the timing reliable. `Mount` holds the UI thread past the end of the animation. `OtherAnimations` makes the UI frame in which the animation ends a few milliseconds longer, so a commit can fall into it.

## Results

Openings in which the page stayed dim, counted with [`measure.py`](measure.py):

| Version | Commits on | Commits off |
| --- | --- | --- |
| 4.8.1 as published | 10 of 10 | 0 of 10 |
| 4.8.1 with the fix | 0 of 10 | 0 of 10 |
| 4.9.0-nightly-20261222-ec656a989 as published | 10 of 10 | 0 of 10 |
| 4.9.0-nightly-20261222-ec656a989 with the fix | 0 of 10 | 0 of 10 |

`ec656a989` was the head of `main` on 22 December 2026. Where the page stayed dim, its opacity was between 0.38 and 0.57.

Release builds (Hermes, New Architecture, React Native 0.88.2) on an Android emulator (`sdk_gphone64_x86_64`, API 35), built on Windows.

## What happens

The library's own lines for one opening, with [`patches/logging.patch`](patches/logging.patch). As published, commits on ([full trace](traces/published-commits-on.txt)):

```
02:14:34.295 SEND tag=538 opacity=0.343
02:14:34.312 SEND tag=538 opacity=0.441
02:14:34.589 END tag=538
02:14:34.592 CLEANUP tag=538 uiThread=0 waitingFrameOpacity=1.000
```

With the fix, commits on ([full trace](traces/with-fix-commits-on.txt)):

```
02:16:45.959 SEND tag=2692 opacity=0.358
02:16:45.973 SEND tag=2692 opacity=0.458
02:16:46.231 END tag=2692
02:16:46.236 SEND tag=2692 opacity=1.000
02:16:46.236 CLEANUP tag=2692 uiThread=1 waitingFrameOpacity=-1.000
```

`waitingFrameOpacity` is the opacity of the frame that still waits in `updateMap_` when the cleanup runs; -1 means that none waits.

1. The frames go out in UI-thread pulls. `addOngoingAnimations` gives up the kept opacity with the first frame (`layoutAnimation.opacity.reset()`), so from then on only the frames can bring the view to its final opacity.
2. The UI thread is busy for a while. No frame goes out in the meantime.
3. In the next UI frame the animation writes its last value into `updateMap_` and ends. Its record moves to `completedAnimations_`. The frame is sent later in the same UI frame, by `performOperations`.
4. Before that, a commit on the JS thread pulls a transaction. `addOngoingAnimations` returns early, because `preserveMountedTags_` has no value off the UI thread. The frame stays in `updateMap_`.
5. The same pull goes on to `cleanupAnimations`, then `cleanupCompletedAnimations`. The animation has ended and no kept opacity is left to restore, so its record is erased from `completedAnimations_` and its frame from `updateMap_`.
6. The UI-thread pull finds nothing to send. The view stays as the frame before drew it.

## A possible fix

[`patches/fix.patch`](patches/fix.patch), in `LayoutAnimationsProxy::cleanupAnimations`. It already keeps the records whose frames are not queued yet (`unqueuedBatchTags_`). The change also keeps the ones whose frame still waits in `updateMap_`:

```diff
   for (const auto &[tag, _] : unqueuedBatchTags_) {
     preservedTags.insert(tag);
   }
+  // A JS-thread pull sends no frames. An ended animation whose last frame still waits keeps its record until a
+  // UI-thread pull has sent it.
+  for (const auto &[tag, _] : updateMap_) {
+    preservedTags.insert(tag);
+  }
 #endif
```

On a UI-thread pull `addOngoingAnimations` has just emptied the map, apart from the frames it keeps on purpose, so the cleanup runs as before.

**Not tested:** shared element transitions, `layout` transitions, a physical device and iOS (the changed lines are inside `#ifdef ANDROID`).

## Try the patches

They change the library in `node_modules`, so run them after `npm install`, then build again:

```sh
git apply patches/fix.patch
git apply patches/logging.patch     # 4.8.1 only
adb logcat -v time -s REA           # the lines of logging.patch
```

`git apply -R` takes a patch back. The two can be applied together.

## Try the nightly

```sh
npm install --save-exact react-native-reanimated@4.9.0-nightly-20261222-ec656a989 react-native-worklets@0.16.0-nightly-20261222-ec656a989
```

`expo-modules-core` 58.2.4 does not build with this `react-native-worklets`: it does not define `WORKLETS_STABLE_API_TARGET`. This app does not need that link, so for the test it was turned off in the module's `android/build.gradle` (`npm ls expo-modules-core -p` prints where npm put the module):

```diff
-def enableWorkletsIntegration = !isTests
+def enableWorkletsIntegration = false
```

`fix.patch` applies to the nightly as it is. `logging.patch` does not: `LayoutAnimationsProxyCommon.cpp` is no longer there.

## Measure it

With the app installed and one device connected (`adb` on the `PATH`):

```sh
pip install pillow
python measure.py 10
```
