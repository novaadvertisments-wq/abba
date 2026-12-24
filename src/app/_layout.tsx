import {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/bricolage-grotesque";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";

import { SecurityGate } from "@/components/SecurityGate";
import { AuthProvider, useAuth } from "@/lib/auth";
import { registerForPush } from "@/lib/push";
import { colors } from "@/theme";

function PushRegistrar() {
  const { profile } = useAuth();
  const uid = profile?.id;
  useEffect(() => {
    if (uid) void registerForPush();
  }, [uid]);
  return null;
}

export default function RootLayout() {
  // The ABBA font is bundled inside the app, so this takes a moment, not a download.
  const [fontsReady, fontError] = useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  // If the font ever fails, carry on with the phone's own font rather than a blank screen.
  if (!fontsReady && !fontError) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    // AuthProvider lets every screen know who is logged in
    <AuthProvider>
      <PushRegistrar />
      <StatusBar style="light" />
      <SecurityGate>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          contentStyle: { backgroundColor: colors.background },
        }}
      />
      </SecurityGate>
    </AuthProvider>
  );
}
