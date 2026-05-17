// CRITICAL: react-native-gesture-handler MUST be the very first import.
// On Android new arch (RN 0.79+) the native module initializes at import time;
// any component tree rendered before this import will have frozen touches.
import 'react-native-gesture-handler';
import 'react-native-reanimated';

import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { COLORS } from '@/constants/theme';

// ---------------------------------------------------------------------------
// Auth Guard
// ---------------------------------------------------------------------------

function AuthGuard() {
  const { status } = useAuth();
  const router     = useRouter();
  const segments   = useSegments();

  useEffect(() => {
    if (status === 'loading') return;

    const inAuth    = segments[0] === '(auth)';
    const inGame    = segments[0] === '(game)';
    const onWaiting = inAuth && segments[1] === 'waiting';

    if (status === 'unauthenticated' && (!inAuth || onWaiting)) {
      router.replace('/(auth)');
    } else if (status === 'waiting' && !onWaiting) {
      router.replace('/(auth)/waiting');
    } else if (status === 'authenticated' && !inGame) {
      router.replace('/(game)');
    }
  }, [status, segments]); // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'loading') return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.bg },
        animation: 'fade',
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Root Layout
// ---------------------------------------------------------------------------

export default function RootLayout() {
  return (
    // GestureHandlerRootView must be the outermost React component.
    // style={{ flex: 1 }} is required — without it the view collapses to 0px
    // and all gesture areas disappear on Android.
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <AuthProvider>
        <AuthGuard />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
});
