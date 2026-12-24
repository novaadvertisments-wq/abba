import { Ionicons } from "@expo/vector-icons";
import { Image, Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";

import { Avatar } from "@/components/Avatar";
import { colors, spacing, typography } from "@/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  uri?: string;
  name: string;
  subtitle?: string;
  ring?: string;
};

// A big look at someone's picture. Tap anywhere to close.
export function PictureViewer({ visible, onClose, uri, name, subtitle, ring }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close picture">
        <View style={styles.center}>
          <Avatar uri={uri} name={name} size={280} ring={ring} />
          <Text style={styles.name}>{name}</Text>
          {!!subtitle && <Text style={styles.sub}>{subtitle}</Text>}
        </View>
        <View style={styles.close}>
          <Ionicons name="close" size={26} color={colors.text} />
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrimStrong, alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", gap: spacing.sm },
  name: { ...typography.heading, color: colors.text, marginTop: spacing.md },
  sub: { ...typography.caption, color: colors.textMuted },
  close: { position: "absolute", top: 48, right: 20 },
});
