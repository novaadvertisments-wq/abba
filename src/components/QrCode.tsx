import qrcode from "qrcode-generator";
import { useMemo } from "react";
import { View } from "react-native";

type Props = { value: string; size?: number };

// A QR code drawn with plain views (nothing to download, works in Expo Go). It is dark squares on a white card, with a white border
// around it so a phone can read it from a screenshot. Each row is drawn as a few long dark bars instead of hundreds of tiny squares.
export function QrCode({ value, size = 84 }: Props) {
  const rows = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const out: { start: number; len: number }[][] = [];
    for (let r = 0; r < n; r++) {
      const runs: { start: number; len: number }[] = [];
      let c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) {
          const start = c;
          while (c < n && qr.isDark(r, c)) c++;
          runs.push({ start, len: c - start });
        } else c++;
      }
      out.push(runs);
    }
    return { n, out };
  }, [value]);

  const cell = size / (rows.n + 4); // 2 cells of white border on each side
  return (
    <View
      accessible
      accessibilityLabel="ABBA QR code"
      style={{ width: size, height: size, backgroundColor: "#FFFFFF", borderRadius: 6, padding: cell * 2 }}
    >
      {rows.out.map((runs, r) => (
        <View key={r} style={{ height: cell, width: cell * rows.n }}>
          {runs.map((run) => (
            <View
              key={run.start}
              style={{ position: "absolute", left: run.start * cell, width: run.len * cell + 0.5, height: cell + 0.5, backgroundColor: "#000000" }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
