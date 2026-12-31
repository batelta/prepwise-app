import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { signInWithCustomToken, signOut as signOutOfFirebase } from "firebase/auth";
import { apiUrlStart } from "./api";
import { auth } from "./firebaseConfig";

// Sign-in and the signed token that the server gives. The token is sent with every request to the
// PrepWise server from here, so the screens keep using fetch and axios as usual.
// The phone keeps { id, email, token, home }. The password is never saved.

const readUser = async () => {
  try {
    return JSON.parse(await AsyncStorage.getItem("user"));
  } catch {
    return null;
  }
};

const isOurServer = (url) => typeof url === "string" && url.startsWith(`${apiUrlStart}/api/`);

// for FileSystem.downloadAsync / uploadAsync, which do not go through fetch
export const authHeaders = async () => {
  const token = (await readUser())?.token;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

let onSignedOut = null;
export const setOnSignedOut = (callback) => {
  onSignedOut = callback;
};

// The server refused the token (it expired, or the password was changed): back to the sign-in screen
const handleRefused = async (headers) => {
  const token = (await readUser())?.token;
  if (!token || headers.Authorization !== `Bearer ${token}`) return; // somebody else has already signed in or out
  await onSignedOut?.();
};

const originalFetch = global.fetch;
global.fetch = async (url, options = {}) => {
  if (!isOurServer(url)) return originalFetch(url, options);
  const auth = await authHeaders();
  const response = await originalFetch(url, { ...options, headers: { ...options.headers, ...auth } });
  if (response.status === 401) await handleRefused(auth);
  return response;
};

axios.interceptors.request.use(async (config) => {
  if (isOurServer(config.url)) Object.assign(config.headers, await authHeaders());
  return config;
});
axios.interceptors.response.use(undefined, async (error) => {
  if (error.response?.status === 401) await handleRefused({ Authorization: error.config?.headers?.Authorization });
  throw error;
});

const signInToFirebase = async (user) => {
  await auth.authStateReady();
  if (auth.currentUser?.uid === String(user.id)) {
    const { claims } = await auth.currentUser.getIdTokenResult();
    if (claims.mail === user.email.toLowerCase()) return; // still signed in since the last time
  }
  const response = await fetch(`${apiUrlStart}/api/Users/FirebaseToken`);
  if (!response.ok) throw new Error(`No Firebase token (${response.status})`);
  await signInWithCustomToken(auth, (await response.json()).token);
};

// Signs the same user in to Firebase. Call it before the user is shown the chat, the calendar or the notifications.
// Without it only they stop working, so a problem here does not keep the user out of the app.
export const connectFirebase = async (user) => {
  try {
    await Promise.race([
      signInToFirebase(user),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Firebase did not answer")), 8000)),
    ]);
  } catch (error) {
    console.log("The chat and the calendar are not connected:", error.message);
  }
};

export const disconnectFirebase = () => signOutOfFirebase(auth).catch(() => {});

const homeScreen = ({ isAdmin, isMentor }) => (isAdmin ? "AdminScreen" : isMentor ? "HomePageMentor" : "HomePage");

// Returns { user, profile }, or null when the email or the password is wrong.
// user is what is saved on the phone, profile is what the server knows (name, picture, isMentor, isAdmin...).
export const signIn = async (email, password) => {
  const response = await originalFetch(`${apiUrlStart}/api/Users/SearchUser`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      UserId: 0,
      FirstName: "String",
      LastName: "String",
      Email: email.trim(),
      Password: password,
      CareerField: ["String"],
      Roles: ["String"],
      Company: ["String"],
      Experience: "String",
      Picture: "String",
      Language: ["String"],
      FacebookLink: "String",
      LinkedInLink: "String",
      IsMentor: false,
    }),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Sign in failed (${response.status})`);
  const { token, ...profile } = await response.json();
  const user = { id: profile.userID, email: profile.email, token, home: homeScreen(profile) };
  await AsyncStorage.setItem("user", JSON.stringify(user));
  await connectFirebase(user);
  return { user, profile };
};
