import { ScrollView, View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/Screen";
import { BrandLogo } from "@/components/BrandLogo";
import { StatCard } from "@/components/StatCard";
import { SectionHeader } from "@/components/SectionHeader";
import { QuickAction } from "@/components/QuickAction";
import { COLORS } from "@/theme/colors";

export default function DashboardScreen() {
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>YOUR BUSINESS AT A GLANCE</Text>
            <Text style={styles.greeting}>Hello, Ahmed!</Text>
            <Text style={styles.subGreeting}>Ahmed General Store</Text>
          </View>
          <Pressable style={styles.notification} accessibilityLabel="Notifications">
            <Ionicons name="notifications-outline" size={22} color={COLORS.navy} />
            <View style={styles.dot} />
          </Pressable>
        </View>

        <View style={styles.brandRow}>
          <BrandLogo compact />
          <View style={styles.growthPill}>
            <Ionicons name="trending-up" size={15} color={COLORS.green} />
            <Text style={styles.growthText}>Growing every day</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <StatCard label="Today's Sales" value="Rs. 24,750" icon="cart-outline" tint="#EAF2FF" />
          <StatCard label="Total Products" value="542" icon="cube-outline" tint="#E8F7EE" />
          <StatCard label="Total Orders" value="68" icon="receipt-outline" tint="#F1ECFF" />
          <StatCard label="Low Stock" value="5 items" icon="alert-circle-outline" tint="#FFF4E5" warning />
        </View>

        <SectionHeader title="Quick Actions" subtitle="Common tasks, one tap away" />
        <View style={styles.actionsGrid}>
          <QuickAction title="Add Product" icon="add-circle-outline" color={COLORS.blue} />
          <QuickAction title="New Sale" icon="cart-outline" color={COLORS.green} />
          <QuickAction title="Manage Stock" icon="layers-outline" color="#8B5CF6" />
          <QuickAction title="Customers" icon="people-outline" color="#E58A24" />
        </View>

        <SectionHeader title="Inventory Alert" subtitle="Products that need your attention" action="View all" />
        <View style={styles.alertCard}>
          <View style={styles.alertIcon}>
            <Ionicons name="warning-outline" size={21} color={COLORS.orange} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>Rice 5kg is running low</Text>
            <Text style={styles.alertDescription}>Only 4 units remaining · Minimum 5</Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color={COLORS.muted} />
        </View>

        <View style={styles.salesCard}>
          <View style={styles.salesHeader}>
            <View>
              <Text style={styles.cardTitle}>Sales overview</Text>
              <Text style={styles.cardSubtitle}>Your weekly performance</Text>
            </View>
            <Text style={styles.salesPercent}>+18%</Text>
          </View>
          <View style={styles.chartBars}>
            {[34, 48, 43, 63, 55, 77, 91].map((height, index) => (
              <View key={index} style={styles.barColumn}>
                <View style={[styles.bar, { height }]} />
                <Text style={styles.dayLabel}>{["M", "T", "W", "T", "F", "S", "S"][index]}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 28 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  eyebrow: { color: COLORS.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  greeting: { color: COLORS.navy, fontSize: 25, fontWeight: "800", marginTop: 5 },
  subGreeting: { color: COLORS.muted, fontSize: 13, marginTop: 3 },
  notification: { width: 44, height: 44, borderRadius: 15, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  dot: { position: "absolute", right: 10, top: 9, width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.green },
  brandRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  growthPill: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.greenSoft, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20, gap: 5 },
  growthText: { color: COLORS.greenDark, fontSize: 11, fontWeight: "700" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, marginBottom: 25 },
  actionsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 11, marginBottom: 25 },
  alertCard: { backgroundColor: COLORS.white, borderRadius: 17, padding: 14, flexDirection: "row", alignItems: "center", gap: 11, borderWidth: 1, borderColor: COLORS.border, marginBottom: 23 },
  alertIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#FFF4E5", alignItems: "center", justifyContent: "center" },
  alertTitle: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  alertDescription: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  salesCard: { backgroundColor: COLORS.white, borderRadius: 19, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  salesHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { color: COLORS.navy, fontSize: 15, fontWeight: "800" },
  cardSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  salesPercent: { color: COLORS.green, fontWeight: "800", fontSize: 14 },
  chartBars: { height: 125, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around", paddingTop: 15 },
  barColumn: { alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 7 },
  bar: { width: 20, borderRadius: 7, backgroundColor: COLORS.green },
  dayLabel: { color: COLORS.muted, fontSize: 10 }
});
