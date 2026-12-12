import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/theme/colors";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.green,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarStyle: {
          height: 66,
          paddingTop: 8,
          paddingBottom: 9,
          borderTopColor: COLORS.border,
          backgroundColor: COLORS.white,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{
        title: "Home",
        tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} />
      }} />
      <Tabs.Screen name="products" options={{
        title: "Products",
        tabBarIcon: ({ color, size }) => <Ionicons name="cube" color={color} size={size} />
      }} />
      <Tabs.Screen name="inventory" options={{
        title: "Inventory",
        tabBarIcon: ({ color, size }) => <Ionicons name="layers" color={color} size={size} />
      }} />
      <Tabs.Screen name="orders" options={{
        title: "Orders",
        tabBarIcon: ({ color, size }) => <Ionicons name="receipt" color={color} size={size} />
      }} />
      <Tabs.Screen name="more" options={{
        title: "More",
        tabBarIcon: ({ color, size }) => <Ionicons name="grid" color={color} size={size} />
      }} />
    </Tabs>
  );
}
