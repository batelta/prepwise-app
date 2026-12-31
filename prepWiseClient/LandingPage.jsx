import React, { useContext, useEffect, useState } from "react";
import { View, Text, Image, StyleSheet, Animated, Pressable, ScrollView, TouchableOpacity, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { layoutOS } from "./layoutOS";
import { UserContext } from "./UserContext";
import { Button } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient"; 
import { useFonts } from 'expo-font';
import { Inter_400Regular, Inter_700Bold, Inter_100Thin, Inter_200ExtraLight, Inter_300Light } from '@expo-google-fonts/inter';

const highlights = [
  { icon: "account-heart-outline", text: "Get matched with a mentor who fits you" },
  { icon: "briefcase-check-outline", text: "Keep all your job applications in one place" },
  { icon: "robot-outline", text: "Ask the AI assistant anything on the way" },
];

// The first screen. When the app opens, somebody who is already signed in goes straight to their home screen.
export default function LandingPage({ navigation }) {
  const { Loggeduser, loadingUser } = useContext(UserContext);
  const [opening] = useState(loadingUser); // false after signing out: stay here
  const home = opening && Loggeduser?.home;
  useEffect(() => {
    if (!loadingUser && home) navigation.reset({ index: 0, routes: [{ name: home }] });
  }, [loadingUser]);

  const [waiting, setWaiting] = useState(opening);
  useEffect(() => {
    if (!loadingUser && !home) setWaiting(false);
  }, [loadingUser]);
  if (waiting) return <View style={{ flex: 1, backgroundColor: "#F5EFFF" }} />;

  return layoutOS === "web" ? <WebLanding navigation={navigation} /> : <PhoneLanding navigation={navigation} />;
}

function PhoneLanding({ navigation }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const imageHeight = Math.max(100, Math.min(210, height - 470)); // on a short screen the buttons stay in view
  return (
    <LinearGradient colors={["#F5EFFF", "#fff"]} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[phone.page, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Image source={require("./assets/LogoTransparent.png")} style={phone.logo} />
        <Image source={require("./assets/landingPageImage.png")} style={[phone.image, { height: imageHeight }]} />

        <Text style={phone.heading}>Your next job starts here</Text>
        <View style={phone.highlights}>
          {highlights.map(({ icon, text }) => (
            <View key={icon} style={phone.highlight}>
              <MaterialCommunityIcons name={icon} size={24} color="#003D5B" />
              <Text style={phone.highlightText}>{text}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity style={phone.mainButton} onPress={() => navigation.navigate("SignUp")}>
          <Text style={phone.buttonText}>Create account</Text>
        </TouchableOpacity>
        <TouchableOpacity style={phone.secondButton} onPress={() => navigation.navigate("SignIn")}>
          <Text style={phone.buttonText}>Log in</Text>
        </TouchableOpacity>
      </ScrollView>
    </LinearGradient>
  );
}

function WebLanding({ navigation }) {
  const [isHovered, setIsHovered] = useState(false);
  const [fillWidth] = useState(new Animated.Value(0)); 

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_700Bold,
    Inter_100Thin,
    Inter_200ExtraLight,
    Inter_300Light
  });

  // Function to animate width from 0 to 100% on hover
  const handleHoverIn = () => {
    setIsHovered(true);
    Animated.timing(fillWidth, {
      toValue: 1, // 100% width
      duration: 500, // Duration of animation
      useNativeDriver: false, // Since we're animating width, set to false
    }).start();
  };

  const handleHoverOut = () => {
    setIsHovered(false);
    Animated.timing(fillWidth, {
      toValue: 0, // 0% width
      duration: 500, // Duration of animation
      useNativeDriver: false, // Since we're animating width, set to false
    }).start();
  };

  return (
    <LinearGradient colors={['#F5EFFF', '#fff']} style={styles.container}>
      {/* Navbar */}
      <View style={styles.navbar}>
        <Image source={require("./assets/LogoTransparent.png")} style={styles.logo} />
        <View style={styles.navLeft}>
          <Button
            mode="outlined"
            onPress={() => { navigation.navigate('SignIn') }}
            style={styles.navButton}
            labelStyle={styles.navButtonText}
          >
            Sign In
          </Button>
          <Button
            mode="contained"
            onPress={() => { navigation.navigate('SignUp') }}
            labelStyle={styles.getStartedButtonText}
            style={styles.getStartedButton}
          >
            Get Started
          </Button>
        </View>
      </View>

      {/* Main Content */}
      <View style={styles.mainContent}>
        <View style={styles.TextContainer}>
          <Text style={styles.heading}>Welcome to Prepwise</Text>
          <Text style={styles.description}>
            Get matched with a mentor who fits you, keep all your job applications in one place and ask the AI assistant anything on the way.
          </Text>
          {/* Get Started Button */}
          <Pressable
            onPress={() => navigation.navigate('SignUp')}
            onHoverIn={handleHoverIn}
            onHoverOut={handleHoverOut}
            style={styles.mainButton}
          >
            <Animated.View
              style={[
                styles.buttonFill,
                { width: fillWidth.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }, // Fill width
              ]}
            />
            <Text style={styles.mainButtonText}>Get Started</Text>
          </Pressable>
        </View>
        <Image source={require("./assets/landingPageImage.png")} style={styles.landingImage} />
      </View>
    </LinearGradient>
  );
}

const phone = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 28 },
  logo: { width: 130, height: 62, resizeMode: "contain", alignSelf: "center" },
  image: { width: "100%", resizeMode: "contain", marginTop: 16 },
  heading: { fontFamily: "Inter_700Bold", fontSize: 26, color: "#003D5B", textAlign: "center", marginTop: 20 },
  highlights: { marginTop: 20, marginBottom: 28, gap: 14, alignSelf: "center" },
  highlight: { flexDirection: "row", alignItems: "center", gap: 12 },
  highlightText: { fontFamily: "Inter_400Regular", fontSize: 15, color: "#003D5B", flexShrink: 1 },
  mainButton: { backgroundColor: "#BFB4FF", borderRadius: 12, paddingVertical: 15, alignItems: "center" },
  secondButton: { borderWidth: 1.5, borderColor: "#BFB4FF", borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 12 },
  buttonText: { fontFamily: "Inter_700Bold", fontSize: 16, color: "#003D5B" },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
  },
  navbar: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    position: "absolute",
    top: 0,
    height: 60,
    zIndex: 10,
  },
  navButtonText: {
    color: "#003D5B",
    fontFamily: "Inter_300Light",
  },
  getStartedButton: {
    backgroundColor: "white",
  },
  getStartedButtonText: {
    color: "#003D5B",
    fontFamily: "Inter_300Light"
  },
  navLeft: {
    flexDirection: "row",
    gap: 15,
  },
  navButton: {
    borderColor: "#003D5B",
  },
  logo: {
    width: 120,
    height: 60,
    resizeMode: "contain",
  },
  mainContent: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    marginTop: 100,
    paddingHorizontal: 20,
    marginBottom: 40,
  },
  TextContainer: {
    flexDirection: "column",
    alignItems: "center", 
    maxWidth: "50%",
    padding: 10,
  },
  heading: {
    fontSize: 36,
    color: "#003D5B",
    fontWeight: "bold",
    textAlign: "center",
    fontFamily: "Inter_400Regular"
  },
  description: {
    fontSize: 18,
    color: "#003D5B",
    textAlign: "center",
    marginVertical: 20,
    fontFamily: "Inter_300Light"
  },
  mainButton: {
    backgroundColor: "#d6cbff",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
    marginTop: 20,
    width: 180,
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
    zIndex: 1,
  },
  buttonFill: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: "#BFB4FF", // The color to fill on hover
    borderRadius: 25,
    zIndex: -1, // So it appears behind the text
  },
  mainButtonText: {
    color: "#fff",
    fontSize: 18,
    textAlign: "center",
    fontFamily: "Inter_300Light"
  },
  landingImage: {
    width: "45%",
    height: 440,
    resizeMode: "contain",
  },
});
