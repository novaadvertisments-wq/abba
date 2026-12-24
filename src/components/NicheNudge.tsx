import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

import { Text } from "@/components/AppText";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { loadMyNiches } from "@/lib/niches";
import { colors, typography } from "@/theme";

// Shown on a Nova's Offers screen until they say what they post about.
export function NicheNudge() {
  const router = useRouter();
  const [unset, setUnset] = useState(false);
  useFocusEffect(
    useCallback(() => {
      void loadMyNiches().then((r) => setUnset(r.ok && !r.general && r.niches.length === 0));
    }, []),
  );
  if (!unset) return null;
  return (
    <Card>
      <Text style={{ ...typography.label, color: colors.text }}>What do you post about?</Text>
      <Text style={{ ...typography.body, color: colors.textMuted, fontSize: 14 }}>Pick up to 2 niches, or General, on your Profile. Until you do, you only see offers open to anyone.</Text>
      <Button title="Choose on my Profile" variant="secondary" onPress={() => router.push("/nova/profile")} />
    </Card>
  );
}
