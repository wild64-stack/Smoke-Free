import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FullScreenMessage } from '@/components/FullScreenMessage';
import { DatabaseProvider } from '@/db/DatabaseProvider';
import { FeedbackProvider } from '@/providers/FeedbackProvider';
import { LogsProvider } from '@/providers/LogsProvider';
import { ProfileProvider, useProfile } from '@/providers/ProfileProvider';
import { SettingsProvider } from '@/providers/SettingsProvider';
import { TimersProvider } from '@/providers/TimersProvider';
import { fontFamily } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

function ThemedStack() {
  const { scheme, colors } = useTheme();
  const { hasCompletedOnboarding } = useProfile();

  const modalHeaderOptions = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.background },
    headerTitleStyle: {
      fontFamily: fontFamily.semibold,
      fontSize: 18,
      color: colors.text,
    },
    headerTintColor: colors.text,
    headerShadowVisible: false,
  };

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={hasCompletedOnboarding}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="edit-profile"
            options={{ ...modalHeaderOptions, title: 'Edit Profile' }}
          />
          <Stack.Screen
            name="log-smoke"
            options={{ ...modalHeaderOptions, title: 'Log Cigarette', presentation: 'modal' }}
          />
          <Stack.Screen
            name="log-craving"
            options={{ ...modalHeaderOptions, title: 'Log Craving', presentation: 'modal' }}
          />
          <Stack.Screen
            name="add-savings-goal"
            options={{ ...modalHeaderOptions, title: 'New Savings Goal', presentation: 'modal' }}
          />
          <Stack.Screen
            name="craving-sos"
            options={{ headerShown: false, presentation: 'fullScreenModal' }}
          />
          <Stack.Screen
            name="cessation-support"
            options={{ ...modalHeaderOptions, title: 'Professional Support & NRT' }}
          />
          <Stack.Screen
            name="challenge-setup"
            options={{
              ...modalHeaderOptions,
              title: 'Smoke-Free Challenge',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="daily-checkin"
            options={{
              ...modalHeaderOptions,
              title: 'Daily Check-In',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="lapse-recovery"
            options={{
              ...modalHeaderOptions,
              title: 'Moving Forward',
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={!hasCompletedOnboarding}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <FullScreenMessage loading title="SmokeFree" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <DatabaseProvider>
        <SettingsProvider>
          <ProfileProvider>
            <LogsProvider>
              <TimersProvider>
                <FeedbackProvider>
                  <ThemedStack />
                </FeedbackProvider>
              </TimersProvider>
            </LogsProvider>
          </ProfileProvider>
        </SettingsProvider>
      </DatabaseProvider>
    </SafeAreaProvider>
  );
}
