import { ScrollView, View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { COLORS } from "@/theme/colors";

export default function OrdersScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionHeader title="Orders" subtitle="Track customer orders" />
        <View style={styles.emptyCard}>
          <View style={styles.iconCircle}>
            <Ionicons name="receipt-outline" size={34} color={COLORS.green} />
          </View>
          <Text style={styles.title}>Orders will appear here</Text>
          <Text style={styles.description}>Customer orders and WhatsApp order management will be added in upcoming development tasks.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { padding: 20, flex: 1 },
  emptyCard: { marginTop: 30, backgroundColor: COLORS.white, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, padding: 25, alignItems: "center" },
  iconCircle: { width: 76, height: 76, borderRadius: 24, backgroundColor: COLORS.greenSoft, alignItems: "center", justifyContent: "center", marginBottom: 17 },
  title: { color: COLORS.navy, fontWeight: "800", fontSize: 16 },
  description: { color: COLORS.muted, fontSize: 12, textAlign: "center", lineHeight: 19, marginTop: 8 }
});
