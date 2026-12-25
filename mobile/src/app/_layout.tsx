import "../lib/nativeObservability.bootstrap";
import "../lib/backgroundWalk";
import { Stack, usePathname } from "expo-router";
import { useEffect } from "react";
import { requireOptionalNativeModule } from "expo-modules-core";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { NativeBillingRecovery } from "../components/NativeBillingRecovery";
import { NativeHeaderActions } from "../components/NativeHeaderActions";
import { ActiveWalkBar } from "../components/ActiveWalkBar";
import { NarrationMiniPlayer } from "../components/NarrationMiniPlayer";
import { RevenueCatIdentitySync } from "../components/RevenueCatIdentitySync";
import { colors } from "../design/tokens";
import { NativeLocaleProvider } from "../localization/LocaleProvider";
import { NativeTabScrollProvider } from "../lib/tabNavigation";
import { NarrationProvider } from "../lib/narration/NarrationProvider";

import { isMainAppEntry, onboardingLifecycle } from "../lib/onboardingLifecycle";

export default function RootLayout() {
  const pathname = usePathname();
  useEffect(() => {
    if (typeof __DEV__ === "undefined" || !__DEV__) return;
    const preferences = requireOptionalNativeModule<{
      setPreferencesAsync(settings: { showFloatingActionButton: boolean }): Promise<void>;
    }>("DevMenuPreferences");
    void preferences?.setPreferencesAsync({ showFloatingActionButton: false }).catch(() => undefined);
  }, []);
  useEffect(() => {
    // An explicit main-app deep link is also a guest entry point.
    if (isMainAppEntry(pathname)) void onboardingLifecycle.complete();
  }, [pathname]);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NativeLocaleProvider>
          <NativeTabScrollProvider>
          <RevenueCatIdentitySync />
          <NativeBillingRecovery />
          <StatusBar style="dark" />
          {/* Narration lives above navigation so it keeps playing between screens (#498). */}
          <NarrationProvider>
          <View style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTintColor: colors.text,
              contentStyle: { backgroundColor: colors.background },
              headerBackButtonDisplayMode: "minimal",
              headerRight: () => <NativeHeaderActions />,
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="city/[citySlug]/index" options={{ title: "CITYWALK" }} />
            <Stack.Screen name="city/[citySlug]/place/[placeSlug]" options={{ title: "CITYWALK" }} />
            <Stack.Screen name="city/[citySlug]/tour/[tourSlug]" options={{ title: "CITYWALK" }} />
            <Stack.Screen name="city/[citySlug]/guide/[placeSlug]" options={{ title: "CITYWALK" }} />
            <Stack.Screen name="account/index" options={{ title: "CITYWALK" }} />
            <Stack.Screen name="legal" options={{ title: "CITYWALK" }} />
            <Stack.Screen name="feedback" options={{ title: "CITYWALK" }} />
          </Stack>
          </View>
          <ActiveWalkBar />
          <NarrationMiniPlayer />
          </NarrationProvider>
          </NativeTabScrollProvider>
        </NativeLocaleProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
