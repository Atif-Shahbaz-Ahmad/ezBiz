import { ScrollView, View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { COLORS } from "@/theme/colors";

const alerts = [
  { name: "Rice 5kg", detail: "Current: 4 · Minimum: 5", status: "Low stock" },
  { name: "Cooking Oil 1L", detail: "Current: 2 · Minimum: 10", status: "Critical" },
  { name: "Tea Pack", detail: "Current: 0 · Minimum: 5", status: "Out of stock" }
];

export default function InventoryScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionHeader title="Inventory" subtitle="Keep track of your stock" />
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>542</Text>
            <Text style={styles.summaryLabel}>Total products</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: COLORS.orange }]}>5</Text>
            <Text style={styles.summaryLabel}>Low stock</Text>
          </View>
        </View>
        <SectionHeader title="Needs attention" subtitle="Review these products and restock" />
        {alerts.map((item) => (
          <View key={item.name} style={styles.alertCard}>
            <View style={styles.alertIcon}>
              <Ionicons name="alert-circle-outline" size={22} color={COLORS.orange} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.detail}>{item.detail}</Text>
            </View>
            <Text style={styles.status}>{item.status}</Text>
          </View>
        ))}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color={COLORS.blue} />
          <Text style={styles.infoText}>Minimum stock alerts and automatic vendor notifications will be connected during the inventory sprint.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 30 },
  summaryRow: { flexDirection: "row", gap: 12, marginTop: 18, marginBottom: 26 },
  summaryCard: { flex: 1, backgroundColor: COLORS.white, padding: 17, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border },
  summaryValue: { color: COLORS.navy, fontSize: 25, fontWeight: "800" },
  summaryLabel: { color: COLORS.muted, fontSize: 11, marginTop: 5 },
  alertCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 13, backgroundColor: COLORS.white, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  alertIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#FFF4E5", alignItems: "center", justifyContent: "center" },
  name: { color: COLORS.navy, fontWeight: "700", fontSize: 12 },
  detail: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  status: { color: "#B45309", fontSize: 9, fontWeight: "700", backgroundColor: "#FFF4E5", padding: 7, borderRadius: 8 },
  infoBox: { flexDirection: "row", gap: 9, backgroundColor: "#EAF2FF", borderRadius: 13, padding: 13, marginTop: 12 },
  infoText: { flex: 1, color: COLORS.navy, fontSize: 11, lineHeight: 17 }
});
