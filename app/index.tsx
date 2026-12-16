import { Redirect } from "expo-router";

export default function Index() {
  // Starter mode: dashboard is the initial route.
  // Sprint 1 will replace this with an auth/session check.
  return <Redirect href="/(tabs)" />;
}
