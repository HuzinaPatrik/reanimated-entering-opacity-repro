# A view with an `entering` animation stays partly transparent (Android)

The reproduction of [software-mansion/react-native-reanimated#12053](https://github.com/software-mansion/react-native-reanimated/issues/12053): a blank Expo 58 app with `react-native-reanimated` 4.8.1 and `react-native-worklets` 0.14.1. Everything is in [`App.tsx`](App.tsx).

## Run it

On an Android device or emulator, in release mode, with the system's animations on:

```sh
npm install
npx expo run:android --variant release
```

1. Tap "Open again". The page below the buttons is white, but it stays grey: its `FadeIn` ended and the view kept the opacity of an earlier frame.
2. Tap "Commits: on" to turn the commits off, then "Open again". The page is white.

`Mount` and `OtherAnimations` stand in for the work of a real screen and make the timing reliable. The cause and a possible fix are in the issue.
