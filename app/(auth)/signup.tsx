import { ScrollView, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { Link } from "expo-router";
import { BrandLogo } from "@/components/BrandLogo";
import { Screen } from "@/components/Screen";
import { COLORS } from "@/theme/colors";

export default function SignupScreen() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BrandLogo />
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Start managing your business with ezBiz</Text>
        {["Full name", "Email address", "Phone number", "Password", "Confirm password"].map((p) => (
          <TextInput key={p} placeholder={p} placeholderTextColor={COLORS.muted} style={styles.input} secureTextEntry={p.toLowerCase().includes("password")} />
        ))}
        <Pressable style={styles.button}><Text style={styles.buttonText}>Create Account</Text></Pressable>
        <Text style={styles.helper}>Registration will be connected in Sprint 1.</Text>
        <Link href="/(auth)/login" style={styles.link}>Already have an account? Sign in</Link>
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "center", padding: 24 },
  title: { color: COLORS.navy, fontWeight: "800", fontSize: 25, textAlign: "center", marginTop: 32 },
  subtitle: { color: COLORS.muted, textAlign: "center", fontSize: 13, marginTop: 7, marginBottom: 23 },
  input: { height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, backgroundColor: COLORS.white, paddingHorizontal: 15, marginBottom: 11, color: COLORS.navy },
  button: { backgroundColor: COLORS.green, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 6 },
  buttonText: { color: COLORS.white, fontWeight: "800" },
  helper: { color: COLORS.muted, fontSize: 10, textAlign: "center", marginTop: 15 },
  link: { color: COLORS.greenDark, textAlign: "center", fontWeight: "700", marginTop: 17 }
});
