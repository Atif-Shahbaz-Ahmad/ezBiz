import { View, Text, TextInput, Pressable, StyleSheet, ScrollView } from "react-native";
import { Link } from "expo-router";
import { BrandLogo } from "@/components/BrandLogo";
import { Screen } from "@/components/Screen";
import { COLORS } from "@/theme/colors";

export default function LoginScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BrandLogo />
        <Text style={styles.title}>Welcome Back!</Text>
        <Text style={styles.subtitle}>Sign in to your ezBiz account</Text>
        <TextInput placeholder="Email or phone number" placeholderTextColor={COLORS.muted} style={styles.input} autoCapitalize="none" />
        <TextInput placeholder="Password" placeholderTextColor={COLORS.muted} style={styles.input} secureTextEntry />
        <Pressable style={styles.button}><Text style={styles.buttonText}>Sign In</Text></Pressable>
        <Text style={styles.helper}>Authentication will be connected in Sprint 1.</Text>
        <Link href="/(auth)/signup" style={styles.link}>Don't have an account? Sign up</Link>
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "center", padding: 24 },
  title: { color: COLORS.navy, fontWeight: "800", fontSize: 25, textAlign: "center", marginTop: 38 },
  subtitle: { color: COLORS.muted, textAlign: "center", fontSize: 13, marginTop: 7, marginBottom: 28 },
  input: { height: 52, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, backgroundColor: COLORS.white, paddingHorizontal: 15, marginBottom: 13, color: COLORS.navy },
  button: { backgroundColor: COLORS.navy, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 7 },
  buttonText: { color: COLORS.white, fontWeight: "800" },
  helper: { color: COLORS.muted, fontSize: 10, textAlign: "center", marginTop: 18 },
  link: { color: COLORS.greenDark, textAlign: "center", fontWeight: "700", marginTop: 18 }
});
