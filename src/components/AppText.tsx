// Text and TextInput that use the ABBA font (Bricolage Grotesque).
// React Native needs one font name per weight, so these two wrappers turn
// fontWeight ("600", "700"...) into the right font name. Every screen uses these
// instead of the plain react-native ones, so the whole app shares one font.
import { Text as RNText, TextInput as RNTextInput, StyleSheet, TextInputProps, TextProps } from "react-native";

import { fontFor } from "@/theme";

function withFont<T extends { fontFamily?: string; fontWeight?: any }>(style: any): any {
  const flat = (StyleSheet.flatten(style) || {}) as T;
  if (flat.fontFamily) return style; // a screen chose its own font on purpose
  return [style, { fontFamily: fontFor(flat.fontWeight), fontWeight: undefined }];
}

export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={withFont(style)} />;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  return <RNTextInput {...rest} style={withFont(style)} />;
}
