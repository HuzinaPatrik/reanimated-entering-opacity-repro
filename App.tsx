import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useFrameCallback } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

function hold(ms: number) {
  'worklet';
  const end = performance.now() + ms;
  while (performance.now() < end);
}

// Stands in for mounting the page's content: it holds the UI thread past the end of the 300 ms animation.
function Mount() {
  useEffect(() => {
    const timeout = setTimeout(() => scheduleOnUI(hold, 200), 150);
    return () => clearTimeout(timeout);
  }, []);
  return null;
}

// Stands in for the other animations of the screen: they run in the same UI frame, after the page's own.
function OtherAnimations() {
  useFrameCallback(() => {
    'worklet';
    hold(4);
  });
  return null;
}

// React commits that do not touch the page, one after the other for a second.
function Commits() {
  const [count, setCount] = useState(0);
  const [end] = useState(() => performance.now() + 1000);
  useEffect(() => {
    if (performance.now() < end) setCount((c) => c + 1);
  }, [count, end]);
  return <Text style={styles.count}>{count} commits</Text>;
}

function Screen({ commits }: { commits: boolean }) {
  const [others, setOthers] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setOthers(true), 100);
    return () => clearTimeout(timeout);
  }, []);
  return (
    <>
      {commits && <Commits />}
      {others && <OtherAnimations />}
      <Mount />
      <Animated.View entering={FadeIn.duration(300)} style={styles.page} />
    </>
  );
}

export default function App() {
  const [round, setRound] = useState(0);
  const [commits, setCommits] = useState(true);
  return (
    <View style={styles.screen}>
      <Pressable onPress={() => setRound((r) => r + 1)}>
        <Text style={styles.button}>Open again (round {round})</Text>
      </Pressable>
      <Pressable onPress={() => setCommits((c) => !c)}>
        <Text style={styles.button}>Commits: {commits ? 'on' : 'off'}</Text>
      </Pressable>
      <Screen key={round} commits={commits} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 60, backgroundColor: 'black' },
  button: { padding: 16, marginBottom: 4, fontSize: 18, color: 'black', backgroundColor: 'gold' },
  count: { padding: 8, color: 'white' },
  page: { flex: 1, backgroundColor: 'white' },
});
