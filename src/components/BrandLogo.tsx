import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/theme/colors";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.wrap, compact && styles.compact]}>
      <View style={styles.mark}>
        <View style={styles.bars}>
          <View style={[styles.bar, { height: 9 }]} />
          <View style={[styles.bar, { height: 16 }]} />
          <View style={[styles.bar, { height: 23 }]} />
        </View>
        <Ionicons name="arrow-up" size={23} color={COLORS.green} style={styles.arrow} />
      </View>
      <Text style={[styles.word, compact && styles.wordCompact]}>
        ez<Text style={styles.green}>Biz</Text>
      </Text>
      {!compact && <Text style={styles.tagline}>Grow Smarter. Sell Better.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", paddingVertical: 9 },
  compact: { flexDirection: "row", paddingVertical: 0, gap: 7 },
  mark: { height: 29, width: 66, alignItems: "center", justifyContent: "flex-end" },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 5, height: 24 },
  bar: { width: 7, backgroundColor: COLORS.green, borderRadius: 3 },
  arrow: { position: "absolute", right: 0, top: -1, transform: [{ rotate: "40deg" }] },
  word: { color: COLORS.navy, fontSize: 43, lineHeight: 49, fontWeight: "900", letterSpacing: -2 },
  wordCompact: { fontSize: 23, lineHeight: 29, letterSpacing: -1 },
  green: { color: COLORS.green },
  tagline: { color: COLORS.navy, fontSize: 11, fontWeight: "600", marginTop: 2 }
});
