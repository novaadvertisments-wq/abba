import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, shadows } from "@/theme";

// Space the scrolling screens leave at the bottom so the floating bar never covers the last item.
export const FLOAT_BAR_SPACE = 110;

// How the bottom tab bar looks. Both the Business and Nova areas use this,
// so they always match. It also leaves room for the phone's own bottom bar
// (the line or buttons at the very bottom of some Android phones).
export function useTabBarOptions() {
  const insets = useSafeAreaInsets();

  return {
    headerShown: false,
    tabBarActiveTintColor: colors.icon,
    tabBarInactiveTintColor: colors.iconMuted,
    tabBarLabelStyle: { fontSize: 12, fontWeight: "600" as const },
    tabBarHideOnKeyboard: true,
    // A solid bar that floats above the content, with room around it.
    tabBarStyle: {
      position: "absolute" as const,
      left: 16,
      right: 16,
      bottom: 10 + insets.bottom,
      height: 72,
      borderRadius: 32,
      backgroundColor: colors.tabBar,
      borderTopWidth: 0,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingTop: 10,
      paddingBottom: 10,
      boxShadow: shadows.floating,
    },
  };
}
