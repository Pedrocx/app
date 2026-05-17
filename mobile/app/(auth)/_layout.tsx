import { Stack } from 'expo-router';
import { COLORS } from '@/constants/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.bg },
        // fade_from_bottom da un efecto "holográfico" al transicionar entre pantallas de auth.
        animation: 'fade_from_bottom',
      }}
    />
  );
}
