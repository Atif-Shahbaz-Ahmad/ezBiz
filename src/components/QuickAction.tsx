import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/theme/colors";

export function QuickAction({ title, icon, color }: { title: string; icon: keyof typeof Ionicons.glyphMap; color: string }) {
  return (
    <View style={styles.card}>
      <View style={[styles.icon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={23} color={color} />
      </View>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { width: "48.2%", backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: 13, minHeight: 91, justifyContent: "center" },
  icon: { width: 39, height: 39, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  title: { color: COLORS.navy, fontSize: 11, fontWeight: "700" }
});
