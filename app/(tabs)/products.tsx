import { ScrollView, View, Text, StyleSheet, TextInput } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { COLORS } from "@/theme/colors";

const products = [
  { name: "Rice 5kg", category: "Groceries", price: "Rs. 450", stock: "4 left", icon: "basket-outline", low: true },
  { name: "Sugar 1kg", category: "Groceries", price: "Rs. 180", stock: "32 units", icon: "cube-outline" },
  { name: "Wall Paint 1L", category: "Hardware", price: "Rs. 950", stock: "18 units", icon: "color-palette-outline" },
  { name: "Men's T-Shirt", category: "Garments", price: "Rs. 1,200", stock: "12 units", icon: "shirt-outline" }
] as const;

export default function ProductsScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionHeader title="Products" subtitle="Manage your product catalog" />
        <View style={styles.search}>
          <Ionicons name="search" size={19} color={COLORS.muted} />
          <TextInput placeholder="Search products..." placeholderTextColor={COLORS.muted} style={styles.searchInput} />
        </View>
        <View style={styles.filters}>
          {["All", "Groceries", "Hardware", "Garments"].map((item, i) => (
            <View key={item} style={[styles.filter, i === 0 && styles.activeFilter]}>
              <Text style={[styles.filterText, i === 0 && styles.activeFilterText]}>{item}</Text>
            </View>
          ))}
        </View>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>All products</Text>
          <Text style={styles.count}>542 products</Text>
        </View>
        {products.map((p) => (
          <View key={p.name} style={styles.productCard}>
            <View style={styles.productIcon}>
              <Ionicons name={p.icon as any} size={24} color={COLORS.greenDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.productName}>{p.name}</Text>
              <Text style={styles.category}>{p.category}</Text>
              <Text style={styles.price}>{p.price}</Text>
            </View>
            <View style={styles.stockWrap}>
              <Text style={[styles.stock, p.low && styles.lowStock]}>{p.stock}</Text>
              <Ionicons name="ellipsis-vertical" size={17} color={COLORS.muted} />
            </View>
          </View>
        ))}
        <Text style={styles.note}>Starter sample data · Connect the product API in Sprint 2.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 30 },
  search: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.white, borderColor: COLORS.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, height: 48, gap: 9, marginTop: 18 },
  searchInput: { flex: 1, color: COLORS.navy, fontSize: 13 },
  filters: { flexDirection: "row", gap: 7, marginVertical: 17, flexWrap: "wrap" },
  filter: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  activeFilter: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  filterText: { color: COLORS.muted, fontSize: 11, fontWeight: "600" },
  activeFilterText: { color: COLORS.white },
  listHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  listTitle: { color: COLORS.navy, fontWeight: "800", fontSize: 15 },
  count: { color: COLORS.muted, fontSize: 11 },
  productCard: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.white, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10, gap: 12 },
  productIcon: { width: 49, height: 49, borderRadius: 14, backgroundColor: COLORS.greenSoft, alignItems: "center", justifyContent: "center" },
  productName: { color: COLORS.navy, fontWeight: "700", fontSize: 13 },
  category: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  price: { color: COLORS.navy, fontWeight: "700", fontSize: 12, marginTop: 5 },
  stockWrap: { alignItems: "flex-end", gap: 12 },
  stock: { color: COLORS.greenDark, backgroundColor: COLORS.greenSoft, overflow: "hidden", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, fontSize: 10, fontWeight: "700" },
  lowStock: { color: "#B45309", backgroundColor: "#FFF4E5" },
  note: { color: COLORS.muted, fontSize: 10, textAlign: "center", marginTop: 12 }
});
