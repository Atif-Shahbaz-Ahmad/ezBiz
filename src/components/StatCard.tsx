import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/theme/colors";

type Props = { label: string; value: string; icon: keyof typeof Ionicons.glyphMap; tint: string; warning?: boolean };

export function StatCard({ label, value, icon, tint, warning }: Props) {
  return (
    <View style={styles.card}>
      <View style={[styles.icon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={19} color={warning ? COLORS.orange : COLORS.greenDark} />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { width: "48.2%", backgroundColor: COLORS.white, borderRadius: 17, padding: 13, borderWidth: 1, borderColor: COLORS.border },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", marginBottom: 11 },
  value: { color: COLORS.navy, fontWeight: "800", fontSize: 17 },
  label: { color: COLORS.muted, fontSize: 10, marginTop: 4 }
});
