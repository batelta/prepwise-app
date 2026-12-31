import { layoutOS } from "./layoutOS";
import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Image,
  Switch,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Platform,
  Alert,
  Button,
} from "react-native";
import AntDesign from "@expo/vector-icons/AntDesign";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import NavBar from "./NavBar";
import NavBarMentor from "./Mentor/NavBarMentor";
import EditFilesModal from "./FilesComps/EditFilesModal";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_300Light,
  Inter_700Bold,
  Inter_100Thin,
  Inter_200ExtraLight,
} from "@expo-google-fonts/inter";
import CustomPopup from "./CustomPopup";
import { Linking } from 'react-native';

import { useContext } from "react";
import { UserContext } from "./UserContext"; // adjust the path
import {apiUrlStart} from './api';

const Profile = () => {
  const { Loggeduser, signOut } = useContext(UserContext);
  const [IsMentor, setIsMentor] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [targetTitles, setTargetTitles] = useState([]); // approved in the career chat

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_700Bold,
    Inter_100Thin,
    Inter_200ExtraLight,
    Inter_300Light,
  });

  const [popupVisible, setPopupVisible] = useState(false);
    const [expanded, setExpanded] = useState(false);

  const navigation = useNavigation();

  useFocusEffect(
    useCallback(() => {
      fetch(`${apiUrlStart}/api/Onboarding/status`)
        .then((response) => (response.ok ? response.json() : { titles: [] }))
        .then(({ titles }) => setTargetTitles(titles))
        .catch((error) => console.log("Target titles:", error.message));
    }, [])
  );

  // משתנה לשמירת פרטי המשתמש
  const [user, setUser] = useState({
    firstName: "",
    lastName: "",
    email: "",
    picture: "",
  });

  const [showEditModal, setShowEditModal] = useState(false); //for files

  const [userID, setUserID] = useState(null); // To store userID
  useEffect(() => {
    if (Loggeduser) {
      setUser(Loggeduser);
      setUserID(Loggeduser.id); // if needed elsewhere
      loadMyProfile(); // use it directly from Loggeduser here
      setEmail(Loggeduser.email);
    }
  }, [Loggeduser]);

  const loadMyProfile = async () => {

    try {
      console.log("Sending request to API...");
      const response = await fetch(`${apiUrlStart}/api/Users?userId=${Loggeduser.id}`);

      console.log("response ok?", response.ok);

      if (response.ok) {
        console.log("user found ");

        // Convert response JSON to an object
        const userData = await response.json();
        console.log(userData);
        console.log(userData.picture);

        if (userData.picture === "string")
          setProfileImage(require("./assets/defaultProfileImage.jpg"));
        else setProfileImage({ uri: userData.picture });
        setFirstName(userData.firstName);
        setLastName(userData.lastName);
        setIsMentor(userData.isMentor);
        //setProfileImage(userData.profileImage)
        console.log("mentor?", IsMentor);
        console.log("firstName?", firstName);

        console.log("Profile Image URL:", profileImage);
      }
if (!response.ok) {
        throw new Error("failed to find user");
      }
    } catch (error) {
      console.log(error);
    }
  };
  //delete user function
  const handleConfirmDelete = async () => {
    try {
      const response = await fetch(
        `${apiUrlStart}/api/Users/Deletebyid?userid=${userID}`,
        {
          method: "DELETE",
        }
      );

      if (response.ok) {
        Alert.alert("Success", "Your profile has been deleted.");

        await signOut();
      } else {
        Alert.alert("Error", "Failed to delete your profile.");
      }
    } catch (error) {
      Alert.alert("Error", "Something went wrong. Please try again.");
      console.error("Delete error:", error);
    }
  };
  const deleteUserProfile = () => {
    setPopupVisible(true); // רק פותח את הפופאפ, לא מוחק
  };

  //log out function
  const handleLogOut = () => signOut();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Image
          source={require("./assets/backgroundProfileImage.jpg")}
          style={styles.headerBackground}
        />

        <View style={styles.cardContainer}>
          <View style={styles.detailsContainer}>
            {/* פרטי משתמש ,תמונת הפרופיל */}
            <Image source={profileImage} style={styles.profileImage} />
            <Text style={styles.name}>
              {firstName} {lastName}
            </Text>
            <Text style={styles.email}>{email}</Text>
            {targetTitles.length > 0 && (
              <View style={styles.titles}>
                {targetTitles.map(({ title, isPrimary }) => (
                  <Text key={title} style={[styles.targetTitle, isPrimary && styles.primaryTitle]}>
                    {isPrimary ? `★ ${title}` : title}
                  </Text>
                ))}
              </View>
            )}
          </View>
          <View style={styles.boxContainer}>
            {/* תיבה ראשונה - עליונה */}
            <View style={styles.box}>
              {/**NAVIGATION TO EDIT PROFILE PAGE */}
              <TouchableOpacity
                style={styles.option}
                onPress={() => {
                  if (IsMentor) navigation.navigate("EditProfileMentor");
                  else navigation.navigate("EditProfile");
                }}
              >
                <Text style={styles.optionText}>
                  <AntDesign name="edit" size={20} color="black" /> Edit profile
                  information
                </Text>
              </TouchableOpacity>

              {/**THE CAREER CHAT */}
              {!IsMentor && (
                <TouchableOpacity style={styles.option} onPress={() => navigation.navigate("CareerChat")}>
                  <Text style={styles.optionText}>
                    <MaterialCommunityIcons name="robot-outline" size={20} color="black" />{" "}
                    {targetTitles.length > 0 ? "Update my job titles" : "Find my job titles"}
                  </Text>
                </TouchableOpacity>
              )}

              {/**NAVIGATION TO EDIT files list PAGE */}
              <TouchableOpacity
                style={styles.option}
                onPress={() => {
                  setShowEditModal(true);
                }}
              >
                <Text style={styles.optionText}>
                  <AntDesign name="edit" size={20} color="black" /> Manage Files
                  List
                </Text>
              </TouchableOpacity>

                {/**DELETE ACCOUNT */}
              
              <TouchableOpacity
                style={styles.option}
                onPress={() => deleteUserProfile()}
              >
                <Text style={styles.optionText}>
                  <AntDesign name="delete" size={20} color="black" /> Delete My
                  Account
                </Text>
              </TouchableOpacity>
            </View>
{/* תיבה שנייה - תחתונה */}
            <View style={styles.box}>
              {/**LOG OUT */}
              <TouchableOpacity
                style={styles.option}
                onPress={() => handleLogOut()}
              >
                <Text style={styles.optionText}>
                  <MaterialCommunityIcons
                    name="logout-variant"
                    size={20}
                    color="black"
                  />{" "}
                  Log Out
                </Text>
              </TouchableOpacity>
              {/**CONTACT US */}
              <TouchableOpacity style={styles.option}
               onPress={() => setExpanded(!expanded)}>
                <Text style={styles.optionText}>
                  <MaterialCommunityIcons
                    name="message-processing-outline"
                    size={20}
                    color="black"
                  />{" "}
                  Contact us
                </Text>
              </TouchableOpacity>

    {/* EXPANDED CONTACT INFO */}
{expanded && (
  <View style={styles.contactInfo}>
    <Text style={styles.contactText}>✨ Batel Tesema ✨</Text>
    <View style={styles.iconRow}>
      <MaterialCommunityIcons
        name="email-outline"
        size={20}
        color="#003D5B"
        onPress={() => Linking.openURL(`mailto:${process.env.EXPO_PUBLIC_CONTACT_BATEL}`)}
      />
      <Text style={styles.emailText}> {process.env.EXPO_PUBLIC_CONTACT_BATEL}</Text>
    </View>
    <View style={styles.iconRow}>
      <MaterialCommunityIcons
        name="linkedin"
        size={20}
        color="#003D5B"
        onPress={() => Linking.openURL('https://www.linkedin.com/in/batel-tesema/')}
      />
      <Text style={styles.emailText}> LinkedIn</Text>
    </View>

    {/* Repeat for others */}
    <Text style={styles.contactText}>✨ Shahar Hekter ✨</Text>
    <View style={styles.iconRow}>
      <MaterialCommunityIcons
        name="email-outline"
        size={20}
        color="#003D5B"
        onPress={() => Linking.openURL(`mailto:${process.env.EXPO_PUBLIC_CONTACT_SHAHAR}`)}
      />
      <Text style={styles.emailText}> {process.env.EXPO_PUBLIC_CONTACT_SHAHAR}</Text>
    </View>
    <View style={styles.iconRow}>
      <MaterialCommunityIcons
        name="linkedin"
        size={20}
        color="#003D5B"
        onPress={() => Linking.openURL('http://linkedin.com/in/shaharhekter')}
      />
      <Text style={styles.emailText}> LinkedIn</Text>
    </View>

    <Text style={styles.contactText}>✨ Or Elbaz ✨</Text>
    <View style={styles.iconRow}>
      <MaterialCommunityIcons
        name="email-outline"
        size={20}
        color="#003D5B"
        onPress={() => Linking.openURL(`mailto:${process.env.EXPO_PUBLIC_CONTACT_OR}`)}
      />
      <Text style={styles.emailText}> {process.env.EXPO_PUBLIC_CONTACT_OR}</Text>
    </View>
    <View style={styles.iconRow}>
      <MaterialCommunityIcons
        name="linkedin"
        size={20}
        color="#003D5B"
        onPress={() => Linking.openURL('http://linkedin.com/in/or-elbaz-823278328')}
      />
      <Text style={styles.emailText}> LinkedIn</Text>
    </View>
  </View>
)}




              {/**PRIVACY POLICY */}
              <TouchableOpacity style={styles.option}>
                <Text style={styles.optionText}>
                  <AntDesign name="lock" size={20} color="black" /> Privacy
                  policy
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {popupVisible && ( //צריך להוסיף בשביל ההחשכה
          <View style={styles.overlay}>
            {" "}
            {/*צריך גם להוסיף בשביל ההחשכה*/}
            <CustomPopup
              visible={popupVisible}
              isConfirmation={true}
              icon="alert-circle-outline"
              message="Are you sure?"
              onConfirm={() => {
                setPopupVisible(false);
                handleConfirmDelete(); // signs out when the account is deleted
              }}
              onCancel={() => setPopupVisible(false)}
            />
          </View>
        )}

        {/* סרגל הניווט */}
        <View style={styles.tabContainer}>
          {IsMentor ? <NavBarMentor /> : <NavBar />}
        </View>

        <EditFilesModal
          visible={showEditModal}
          onClose={() => setShowEditModal(false)}
          userId={userID}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  overlay: {
    //צריך להוסיף בשביל ההחשכה, את כל העיצוב של overlay
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollContainer: {
    alignItems: "center",
    paddingTop: 205,
    paddingBottom: 60,
    flexGrow: 1, // זה יגרום ל-ScrollView למלא את כל הגובה של המסך, כך ש-NavBar יהיה בתחתית
  },

  headerBackground: {
    position: "absolute",
    top: 0,
    width: "100%",
    height: layoutOS === "web" ? "100%" : 220,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    alignSelf: "center",
    resizeMode: "cover",
    opacity: layoutOS === "web" ? 0.5 : 1,
  },

  profileImage: {
    width: layoutOS === "web" ? 200 : 150,
    height: layoutOS === "web" ? 200 : 150,
    borderRadius: layoutOS === "web" ? 130 : 80,
    borderWidth: 3,
    borderColor: "white",
    alignSelf: "flex-start",
    marginLeft: 20,
  },
name: {
    fontSize: 22,
    marginTop: layoutOS === "web" ? 10 : 15,
    fontFamily: "Inter_400Regular",
    alignSelf: "flex-start",
    marginLeft: layoutOS === "web" ? 70 : 45,
    color: "#003D5B",
  },
  titles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignSelf: "flex-start",
    marginLeft: layoutOS === "web" ? 67 : 45,
    marginRight: 20,
    marginTop: -8,
    marginBottom: 20,
  },
  targetTitle: {
    fontSize: 13,
    color: "#003D5B",
    borderWidth: 1,
    borderColor: "#BFB4FF",
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  primaryTitle: { backgroundColor: "#ECE8FF" },
  email: {
    fontSize: 14,
    color: "gray",
    marginBottom: 20,
    fontFamily: "Inter_400Regular",
    alignSelf: "flex-start",
    marginLeft: layoutOS === "web" ? 67 : 45,
    marginTop: 5,
  },
  box: {
    width: layoutOS === "web" ? "50%" : "90%",
    backgroundColor: "white",
    borderRadius: 15,
    padding: 15,
    marginBottom: 30,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 1.5, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    marginRight: layoutOS === "web" ? 200 : 0,
  },
  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
iconRow: {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 5,
},
emailText: {
  marginLeft: 6,
  color: '#003D5B',
},
  contactInfo: {
    paddingLeft: 32,
    paddingBottom: 10,
  },
  contactText: {
    fontSize: 14,
    color: "#444",
    marginTop: 4,
  },
  optionText: {
    fontSize: 16,
    fontFamily: "Inter_300Light",
  },
  tabContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    width: "100%",
  },

  boxContainer: {
    width: layoutOS === "web" ? "90%" : "100%",
    marginLeft: layoutOS === "web" ? "500px" : 40,
    marginRight: layoutOS === "web" ? 0 : 0,

    transform: layoutOS === "web" ? [{ translateY: -400 }] : [],
  },

  cardContainer: {
    height: "60%",
    width: layoutOS === "web" ? "85%" : "100%",
    marginRight: layoutOS === "web" ? 0 : 30,
    backgroundColor: layoutOS === "web" ? "white" : "null",
    borderRadius: layoutOS === "web" ? "12px" : "0px",
    boxShadow: layoutOS === "web" ? "0 4px 8px rgba(0, 0, 0, 0.1)" : "0",
    padding: layoutOS === "web" ? "150px" : "0px",
  },

  detailsContainer: {
    width: layoutOS === "web" ? "40%" : "100%",
    backgroundColor: layoutOS === "web" ? "white" : "null",
    borderRadius: layoutOS === "web" ? "12px" : "0px",
    boxShadow: layoutOS === "web" ? "0 6px 12px rgba(0, 0, 0, 0.2)" : "0",
    padding: layoutOS === "web" ? "20px" : "0px",
    //check for the mobile
    alignItems: "center",
    transform: layoutOS === "web" ? [{ translateY: -90 }] : [],
  },
});

export default Profile;

