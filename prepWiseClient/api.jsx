import { Platform } from "react-native";

// Address of the local PrepWise server.
// 10.0.2.2 is how the Android emulator reaches this computer.
// For a physical phone, build with EXPO_PUBLIC_API_URL=http://<computer-ip>:5062
export const apiUrlStart =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "android"
    ? "http://10.0.2.2:5062"
    : Platform.OS === "web" && process.env.NODE_ENV === "production"
    ? window.location.origin // the packed web version is served by the PrepWise server itself
    : "http://localhost:5062");
