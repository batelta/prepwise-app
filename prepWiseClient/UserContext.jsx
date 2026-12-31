import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
//import meetingNotifications from './MeetingNotifications'; 
import GlobalNotifications from './GlobalNotifications'; 
import { ModalHost } from './AppModal';
import { connectFirebase, disconnectFirebase, setOnSignedOut } from './session';

export const UserContext = createContext();

export const UserProvider = ({ children, navigationRef }) => {
  const [Loggeduser, setLoggedUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [currentRoute, setCurrentRoute] = useState(null);

  const loadUser = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('user');
      const user = storedUser ? JSON.parse(storedUser) : null;
      if (user?.token) {
        await connectFirebase(user);
        if (await AsyncStorage.getItem('user')) setLoggedUser(user); // the server may have refused the token meanwhile
      } else if (user) {
        await AsyncStorage.removeItem('user'); // saved by an older version, with the password. Sign in again
      }
    } catch (error) {
      console.error("Error loading user from storage:", error);
    } finally {
      setLoadingUser(false);
    }
  };

  // forget the user and open the sign-in screen, with only the opening screen behind it
  const signOut = async () => {
    await AsyncStorage.removeItem('user');
    setLoggedUser(null);
    if (navigationRef?.isReady()) navigationRef.resetRoot({ index: 1, routes: [{ name: 'LandingPage' }, { name: 'SignIn' }] });
    disconnectFirebase();
  };

  useEffect(() => {
    loadUser();
    setOnSignedOut(signOut);
  }, []);

  // ✅ מאזין לשינויים בניווט (כשה־navigation מוכן)
  useEffect(() => {
    const interval = setInterval(() => {
      if (navigationRef?.isReady()) {
        const route = navigationRef.getCurrentRoute();
        setCurrentRoute(route?.name);
      }
    }, 500); // בודק כל חצי שניה (אפשר לשפר את זה עם טריגר טוב יותר)

    return () => clearInterval(interval);
  }, [navigationRef]);

 // const { NotificationModal } = meetingNotifications(Loggeduser?.email);

  const routeNamesToHideIcon = ['LandingPage', 'SignIn', 'SignUp', 'SignUpJobSeeker', 'SignUpMentor', 'CareerChat'];
  const shouldShowBell = Loggeduser?.email && !routeNamesToHideIcon.includes(currentRoute);

  return (
    <>
      <UserContext.Provider value={{ Loggeduser, setLoggedUser, loadUser, loadingUser, signOut }}>
        {children}
        {/*<NotificationModal />*/}
        {shouldShowBell && <GlobalNotifications userEmail={Loggeduser.email} />}
        <ModalHost />
      </UserContext.Provider>
    </>
  );
};