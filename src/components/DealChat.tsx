import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";

import { Button } from "@/components/Button";
import { CONTACT_BLOCKED, ChatMessage, hasContactDetails, loadMessages, sendMessage } from "@/lib/dealChat";
import { colors, radius, spacing, typography } from "@/theme";

type Props = { offerId: string; novaId?: string; demo?: boolean };

// Open chat between a business and a Nova for a demonstrative ad. Phone numbers and meeting plans are fine here.
export function DealChat({ offerId, novaId, demo }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const scroller = useRef<ScrollView>(null);

  const refresh = useCallback(async () => {
    const r = await loadMessages(offerId, novaId);
    if (r.ok) setMessages((cur) => (cur.length === r.messages.length && cur[cur.length - 1]?.id === r.messages[r.messages.length - 1]?.id ? cur : r.messages));
    setLoaded(true);
  }, [offerId, novaId]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000); // a gentle check; fine on a slow network
    return () => clearInterval(t);
  }, [refresh]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    if (!demo && hasContactDetails(body)) return setError(CONTACT_BLOCKED);
    setSending(true);
    setError("");
    const r = await sendMessage(offerId, body, novaId);
    setSending(false);
    if (!r.ok) return setError(r.message); // the text stays so nothing is lost
    setText("");
    refresh();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.wrap}>
      <Text style={styles.hint}>
        {demo
          ? "Talk about the video, share a phone number or arrange to meet. ABBA only pays for the ad itself. Any other costs are between you two."
          : "Ask questions about the deal. Phone numbers, emails and links cannot be sent here."}
      </Text>
      <ScrollView ref={scroller} style={styles.list} contentContainerStyle={styles.listContent} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {loaded && messages.length === 0 && <Text style={styles.hint}>No messages yet. Say hello.</Text>}
        {messages.map((m) => (
          <View key={m.id} style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
            <Text style={[styles.msg, m.mine && { color: colors.onAccent }]} selectable>{m.body}</Text>
            <Text style={[styles.time, m.mine && { color: "#2F4A4E" }]}>{new Date(m.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</Text>
          </View>
        ))}
      </ScrollView>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.inputRow}>
        <TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={colors.textMuted} style={styles.input} multiline maxLength={1000} />
        <Button title="Send" onPress={send} loading={sending} disabled={!text.trim()} style={styles.send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  hint: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.caption, color: "#FF8A8A" },
  list: { maxHeight: 360 },
  listContent: { gap: spacing.sm, paddingVertical: spacing.xs },
  bubble: { maxWidth: "85%", borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.accent },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.surfaceRaised },
  msg: { ...typography.body, color: colors.text },
  time: { fontSize: 11, color: colors.textMuted, alignSelf: "flex-end" },
  inputRow: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-end" },
  input: { flex: 1, minHeight: 48, maxHeight: 120, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, color: colors.text, fontSize: 16 },
  send: { minWidth: 80 },
});
