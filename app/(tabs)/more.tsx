import { ScrollView, View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/Screen";
import { BrandLogo } from "@/components/BrandLogo";
import { COLORS } from "@/theme/colors";

const menu = [
  ["people-outline", "Customers"],
  ["sparkles-outline", "AI Business Assistant"],
  ["bar-chart-outline", "Reports"],
  ["storefront-outline", "Business Profile"],
  ["language-outline", "Language: English"],
  ["settings-outline", "Settings"],
  ["help-circle-outline", "Help & Support"]
] as const;

export default function MoreScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandLogo />
        <View style={styles.profile}>
          <View style={styles.avatar}><Ionicons name="person" size={25} color={COLORS.blue} /></View>
          <View>
            <Text style={styles.profileName}>Ahmed Khan</Text>
            <Text style={styles.profileRole}>Business Owner</Text>
          </View>
        </View>
        <Text style={styles.heading}>Manage your business</Text>
        {menu.map(([icon, label]) => (
          <View key={label} style={styles.menuItem}>
            <Ionicons name={icon} size={20} color={COLORS.navy} />
            <Text style={styles.menuText}>{label}</Text>
            <Ionicons name="chevron-forward" size={17} color={COLORS.muted} />
          </View>
        ))}
        <Text style={styles.version}>ezBiz · Starter build 1.0.0</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 30 },
  profile: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.white, padding: 15, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, marginTop: 22, marginBottom: 25, gap: 12 },
  avatar: { width: 49, height: 49, borderRadius: 25, backgroundColor: "#EAF2FF", alignItems: "center", justifyContent: "center" },
  profileName: { color: COLORS.navy, fontSize: 14, fontWeight: "800" },
  profileRole: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  heading: { color: COLORS.navy, fontWeight: "800", fontSize: 15, marginBottom: 10 },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: COLORS.white, borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, padding: 15, marginBottom: 8 },
  menuText: { flex: 1, color: COLORS.navy, fontWeight: "600", fontSize: 12 },
  version: { color: COLORS.muted, textAlign: "center", fontSize: 10, marginTop: 20 }
});
