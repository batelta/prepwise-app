import React, { useState, useEffect, useContext, useCallback } from "react";
import { View, Text, ActivityIndicator, Alert, SafeAreaView } from "react-native";
import SessionListPane from "./SessionListPane";
import { UserContext } from "../UserContext";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import {apiUrlStart} from '../api';

export default function SessionListMobile() {
  const { Loggeduser } = useContext(UserContext);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userType, setUserType] = useState("");
  const route = useRoute();
  const navigation = useNavigation();

  const { jobseekerID, mentorID, JourneyID, FirstName, LastName, otherUserEmail } = route.params;

  // reload whenever we come back from the Session screen
  useFocusEffect(
    useCallback(() => {
      if (Loggeduser?.id) fetchSessions();
    }, [Loggeduser?.id])
  );

  useEffect(() => {
    if (Loggeduser?.id) {
      if (Loggeduser?.id === mentorID) setUserType("mentor");
      else setUserType("jobSeeker");
    }
  }, [Loggeduser]);

  const fetchSessions = async () => {
    try {
      const response = await fetch(`${apiUrlStart}/api/Session/userSessions/${jobseekerID}/${mentorID}`);
      const data = await response.json();
      setSessions(data || []);
    } catch (error) {
      console.error("Failed to fetch sessions", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSessionArchive = async (sessionId) => {
    try {
      const response = await fetch(`${apiUrlStart}/api/Session/archive/${sessionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      });
      if (response.ok) {
        fetchSessions(); // refresh
      }
    } catch (error) {
      console.error("Error archiving session", error);
    }
  };

  // same flow as SessionSplitView (web): a job seeker sends a request to the mentor
  const handleRequestNew = async () => {
    try {
      const response = await fetch(
        `${apiUrlStart}/api/Session/requestSession/${jobseekerID}/${mentorID}/${JourneyID}`,
        { method: "POST", headers: { "Content-Type": "application/json" } }
      );
      if (response.ok) {
        await fetchSessions();
        Alert.alert("Success", "Session request sent successfully.");
      } else {
        const errorData = await response.json();
        Alert.alert(
          "Error",
          errorData.message === "A pending session already exists for this journey."
            ? "You already requested a session with this mentor."
            : "Something went wrong. Please try again."
        );
      }
    } catch (error) {
      Alert.alert("Error", "Unexpected error. Please try again.");
    }
  };

  const handleAddNew = () => {
    if (userType !== "mentor") {
      handleRequestNew();
      return;
    }
    navigation.navigate("Session", {
      sessionMode: sessions.length > 0 ? "add" : "new",
      jobseekerID,
      mentorID,
      JourneyID,
      OtherUserName: FirstName,
      otherUserEmail,
    });
  };

  const handleSelectSession = (id) => {
    navigation.navigate("Session", {
      sessionId: id,
      sessionMode: "edit",
      jobseekerID,
      mentorID,
      JourneyID,
      OtherUserName: FirstName,
      otherUserEmail,
    });
  };

  if (loading) {
    return (
      <View style={{ marginTop: 20 }}>
        <ActivityIndicator />
        <Text>Loading sessions...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView>
      <SessionListPane
        sessions={sessions}
        selectedId={null}
        setSelectedId={handleSelectSession}
        FirstName={FirstName}
        LastName={LastName}
        handleSessionArchive={handleSessionArchive}
        userType={userType}
        onAddNewSession={handleAddNew}
      />
    </SafeAreaView>
  );
}
