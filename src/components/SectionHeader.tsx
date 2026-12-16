import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "@/theme/colors";

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: string }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action ? <Text style={styles.action}>{action}</Text> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", marginBottom: 13, marginTop: 4 },
  title: { color: COLORS.navy, fontSize: 17, fontWeight: "800" },
  subtitle: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  action: { color: COLORS.greenDark, fontSize: 11, fontWeight: "700" }
});
