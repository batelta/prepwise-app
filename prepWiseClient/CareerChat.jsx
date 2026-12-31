import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { apiUrlStart } from "./api";

// The career chat: asks about the user and suggests job titles. Only the titles that the user approves are saved in the profile.

const isHebrew = (text) => /[\u0590-\u05FF]/.test(text || "");
// every text is shown in the direction of its own language
const directionOf = (text) => (isHebrew(text) ? { textAlign: "right", writingDirection: "rtl" } : { textAlign: "left", writingDirection: "ltr" });

// inside Hebrew text the signs of "C#" and "C++" jump to the other side, an invisible mark keeps them in place
const keepSigns = (text) => text.replace(/([A-Za-z])([#+]+)/g, "$1$2\u200E");

const words = {
  en: {
    skip: "Skip",
    placeholder: "Write your answer...",
    approve: "Approve",
    approved: "Approved",
    edit: "Edit",
    reject: "Reject",
    done: "Done",
    cancel: "Cancel",
    primary: "Main title",
    makePrimary: "Make main",
    noRole: "Not in the app's lists, so it won't affect mentor matching",
    save: "Save to my profile",
    noneFit: "None of these fit me",
    experience: "Years of work in this field",
    saved: "Saved to your profile!",
    home: "Go to the home page",
    failed: "The advisor is not available right now. Try again in a moment.",
    notSaved: "The titles were not saved. Please try again.",
    duplicate: "This title is already on the list.",
    retry: "Try again",
  },
  he: {
    skip: "דילוג",
    placeholder: "אפשר לכתוב כאן...",
    approve: "אישור",
    approved: "אושר",
    edit: "עריכה",
    reject: "דחייה",
    done: "סיום",
    cancel: "ביטול",
    primary: "טייטל ראשי",
    makePrimary: "להפוך לראשי",
    noRole: "לא נמצא ברשימות של האפליקציה, ולכן לא ישפיע על ההתאמה למנטורים",
    save: "שמירה בפרופיל",
    noneFit: "אף אחד מהם לא מתאים לי",
    experience: "שנות עבודה בתחום הזה",
    saved: "נשמר בפרופיל!",
    home: "למסך הבית",
    failed: "אין כרגע חיבור ליועץ. כדאי לנסות שוב עוד רגע.",
    notSaved: "הטייטלים לא נשמרו. כדאי לנסות שוב.",
    duplicate: "הטייטל הזה כבר ברשימה.",
    retry: "ניסיון נוסף",
  },
};

const post = async (path, body) => {
  const response = await fetch(`${apiUrlStart}/api/Onboarding/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  if (!response.ok) throw new Error(`Career chat: ${response.status}`);
  return response.json();
};

const experiences = ["0", "1-2", "2-4", "5-7", "8+", "10+"]; // the same groups as in the profile

const toCards = (titles) => (titles || []).map((title, id) => ({ ...title, id, approved: false }));

const CareerChat = ({ navigation }) => {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [cards, setCards] = useState([]); // the titles of the last message
  const [primaryId, setPrimaryId] = useState(null);
  const [experience, setExperience] = useState(null);
  const [editing, setEditing] = useState(null); // { id, text }
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(null); // start / message / title / save
  const [error, setError] = useState("");
  const [savedTitles, setSavedTitles] = useState(null);
  const scroll = useRef(null);

  // the words around the chat follow its language
  const lastText = [...messages].reverse().find((m) => m.role === "bot")?.text;
  const t = isHebrew(lastText) ? words.he : words.en;
  const row = { flexDirection: isHebrew(lastText) ? "row-reverse" : "row" };

  const goHome = useCallback(() => navigation.popTo("HomePage"), [navigation]);
  const skip = useCallback(() => (navigation.canGoBack() ? navigation.goBack() : goHome()), [navigation, goHome]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        savedTitles ? null : (
          <TouchableOpacity onPress={skip} style={styles.skip}>
            <Text style={styles.skipText}>{t.skip}</Text>
          </TouchableOpacity>
        ),
    });
  }, [navigation, skip, t, savedTitles]);

  const start = async () => {
    setBusy("start");
    setError("");
    try {
      const chat = await post("start");
      setSessionId(chat.sessionId);
      setMessages(chat.messages);
      setExperience(chat.experience);
      setCards(toCards(chat.messages[chat.messages.length - 1].suggestedTitles));
    } catch (e) {
      console.log(e.message);
      setError(t.failed);
    } finally {
      setBusy(null);
    }
  };
  useEffect(() => {
    start();
  }, []);

  const send = async (text) => {
    text = text.trim();
    if (!text || busy || !sessionId) return;
    const before = { messages, cards, primaryId };
    setMessages([...messages, { role: "user", text }]);
    setCards([]);
    setPrimaryId(null);
    setEditing(null);
    setInput("");
    setError("");
    setBusy("message");
    try {
      const answer = await post(`${sessionId}/message`, { text });
      setMessages((now) => [...now, { role: "bot", text: answer.reply }]);
      setCards(toCards(answer.suggestedTitles));
      if (experiences.includes(answer.experience)) setExperience(answer.experience);
    } catch (e) {
      // nothing was saved, so the message goes back to the text box
      console.log(e.message);
      setMessages(before.messages);
      setCards(before.cards);
      setPrimaryId(before.primaryId);
      setInput(text);
      setError(t.failed);
    } finally {
      setBusy(null);
    }
  };

  const setApproved = (id, approved) => {
    const next = cards.map((card) => (card.id === id ? { ...card, approved } : card));
    setCards(next);
    // the first approved title is the main one, until the user chooses another
    if (approved && primaryId === null) setPrimaryId(id);
    if (!approved && primaryId === id) setPrimaryId(next.find((card) => card.approved)?.id ?? null);
  };

  const reject = (id) => {
    const next = cards.filter((card) => card.id !== id);
    if (next.length === 0) return send(t.noneFit);
    setCards(next);
    if (primaryId === id) setPrimaryId(next.find((card) => card.approved)?.id ?? null);
  };

  const saveEdit = async () => {
    const text = editing.text.trim();
    const card = cards.find((c) => c.id === editing.id);
    if (!text || text === card.title) return setEditing(null);
    if (cards.some((c) => c.id !== card.id && c.title.toLowerCase() === text.toLowerCase())) return setError(t.duplicate);
    setBusy("title");
    setError("");
    try {
      const { title, role, careerField } = await post(`${sessionId}/title`, { text });
      setCards((now) => now.map((c) => (c.id === card.id ? { ...c, title, role, careerField, reason: "", approved: true } : c)));
      setPrimaryId((now) => now ?? card.id);
      setEditing(null);
    } catch (e) {
      console.log(e.message);
      setError(t.failed);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    setError("");
    try {
      const titles = cards.filter((c) => c.approved).map(({ id, title, role }) => ({ title, role, isPrimary: id === primaryId }));
      setSavedTitles((await post(`${sessionId}/confirm`, { titles, experience })).titles);
      setCards([]);
    } catch (e) {
      console.log(e.message);
      setError(t.notSaved);
    } finally {
      setBusy(null);
    }
  };

  const renderCard = (card) => {
    const isPrimary = card.id === primaryId;
    if (editing?.id === card.id)
      return (
        <View key={card.id} style={styles.card}>
          <TextInput
            style={[styles.editInput, directionOf(editing.text)]}
            value={editing.text}
            maxLength={100}
            autoFocus
            onChangeText={(text) => setEditing({ id: card.id, text })}
            onSubmitEditing={saveEdit}
          />
          <View style={[styles.actions, row]}>
            <TouchableOpacity style={[styles.action, styles.actionOn]} onPress={saveEdit} disabled={!!busy}>
              {busy === "title" ? <ActivityIndicator size="small" color="#003D5B" /> : <Text style={styles.actionText}>{t.done}</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.action} onPress={() => setEditing(null)} disabled={!!busy}>
              <Text style={styles.actionText}>{t.cancel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    return (
      <View key={card.id} style={[styles.card, card.approved && styles.cardApproved]}>
        <Text style={[styles.cardTitle, directionOf(lastText)]}>{card.title}</Text>
        <Text style={[styles.cardRole, directionOf(lastText)]}>{card.role ? `${card.careerField} · ${card.role}` : t.noRole}</Text>
        {card.reason ? <Text style={[styles.cardReason, directionOf(card.reason)]}>{keepSigns(card.reason)}</Text> : null}
        <View style={[styles.actions, row]}>
          <TouchableOpacity style={[styles.action, card.approved && styles.actionOn]} onPress={() => setApproved(card.id, !card.approved)} disabled={!!busy}>
            <Text style={styles.actionText}>{card.approved ? `✓ ${t.approved}` : t.approve}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={() => setEditing({ id: card.id, text: card.title })} disabled={!!busy}>
            <Text style={styles.actionText}>{t.edit}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={() => reject(card.id)} disabled={!!busy}>
            <Text style={styles.actionText}>{t.reject}</Text>
          </TouchableOpacity>
        </View>
        {card.approved && (
          <TouchableOpacity style={[styles.primaryRow, row]} onPress={() => setPrimaryId(card.id)} disabled={!!busy}>
            <MaterialCommunityIcons name={isPrimary ? "star" : "star-outline"} size={18} color="#8F7FEA" />
            <Text style={styles.primaryText}>{isPrimary ? t.primary : t.makePrimary}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          // Android reports the new size a moment before it can scroll to it
          if (!editing) setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 150);
        }}
      >
        {messages.map((message, i) => (
          <View key={i} style={message.role === "user" ? styles.userRow : styles.botRow}>
            {message.role === "bot" && <MaterialCommunityIcons name="robot" size={24} color="#003D5B" style={styles.robot} />}
            <View style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.botBubble]}>
              <Text style={[styles.messageText, directionOf(message.text)]}>{keepSigns(message.text)}</Text>
            </View>
          </View>
        ))}

        {cards.map(renderCard)}
        {cards.some((c) => c.approved) && !editing && (
          <View style={{ marginTop: 16 }}>
            <Text style={[styles.messageText, directionOf(lastText)]}>{t.experience}</Text>
            <View style={[styles.actions, row, { marginTop: 8 }]}>
              {experiences.map((years) => (
                <TouchableOpacity key={years} style={[styles.years, experience === years && styles.actionOn]} onPress={() => setExperience(years)} disabled={!!busy}>
                  <Text style={styles.actionText}>{years}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        {cards.length > 0 && !editing && (
          <TouchableOpacity
            style={cards.some((c) => c.approved) ? styles.mainButton : styles.quietButton}
            onPress={() => (cards.some((c) => c.approved) ? save() : send(t.noneFit))}
            disabled={!!busy}
          >
            <Text style={cards.some((c) => c.approved) ? styles.mainButtonText : styles.quietButtonText}>
              {cards.some((c) => c.approved) ? t.save : t.noneFit}
            </Text>
          </TouchableOpacity>
        )}

        {savedTitles && (
          <View style={[styles.card, styles.cardApproved]}>
            <Text style={[styles.cardTitle, directionOf(lastText)]}>{t.saved}</Text>
            {savedTitles.map(({ title, isPrimary }) => (
              <View key={title} style={[styles.savedRow, row]}>
                <MaterialCommunityIcons name={isPrimary ? "star" : "check"} size={18} color="#8F7FEA" />
                <Text style={styles.messageText}>{title}</Text>
              </View>
            ))}
            <TouchableOpacity style={styles.mainButton} onPress={goHome}>
              <Text style={styles.mainButtonText}>{t.home}</Text>
            </TouchableOpacity>
          </View>
        )}

        {(busy === "start" || busy === "message" || busy === "save") && <ActivityIndicator color="#BFB4FF" style={{ margin: 12 }} />}
        {error ? <Text style={[styles.error, directionOf(error)]}>{error}</Text> : null}
        {error && !sessionId ? (
          <TouchableOpacity style={styles.mainButton} onPress={start}>
            <Text style={styles.mainButtonText}>{t.retry}</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>

      {sessionId && !savedTitles && !editing && (
        <View style={[styles.inputRow, row]}>
          <TextInput
            style={[styles.input, directionOf(input || lastText)]}
            placeholder={t.placeholder}
            placeholderTextColor="#888"
            value={input}
            onChangeText={setInput}
            maxLength={1500}
            multiline
            rows={1}
            onKeyPress={(e) => {
              // on a computer Enter sends, and Shift+Enter makes a new line
              if (Platform.OS === "web" && e.nativeEvent.key === "Enter" && !e.nativeEvent.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <TouchableOpacity
            accessibilityLabel="Send"
            style={[styles.send, (!input.trim() || busy) && { opacity: 0.4 }]}
            onPress={() => send(input)}
            disabled={!input.trim() || !!busy}
          >
            <MaterialCommunityIcons name="arrow-up" size={22} color="#003D5B" />
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  messages: { padding: 16, width: "100%", maxWidth: 700, alignSelf: "center" },
  botRow: { flexDirection: "row", alignItems: "flex-start", marginVertical: 6, paddingRight: 30 },
  userRow: { flexDirection: "row", justifyContent: "flex-end", marginVertical: 6, paddingLeft: 60 },
  robot: { marginRight: 8, marginTop: 8 },
  bubble: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, flexShrink: 1 },
  botBubble: { backgroundColor: "#DDFBEF" },
  userBubble: { backgroundColor: "#ECE8FF" },
  messageText: { fontSize: 15, lineHeight: 22, color: "#003D5B" },
  card: { borderWidth: 1, borderColor: "#ddd", borderRadius: 12, padding: 14, marginTop: 10, backgroundColor: "#fff" },
  cardApproved: { borderColor: "#BFB4FF", backgroundColor: "#FAF9FF" },
  cardTitle: { fontSize: 17, fontWeight: "600", color: "#003D5B" },
  cardRole: { fontSize: 12, color: "#777", marginTop: 3 },
  cardReason: { fontSize: 14, lineHeight: 20, color: "#444", marginTop: 8 },
  actions: { flexWrap: "wrap", gap: 8, marginTop: 12 },
  action: { borderWidth: 1, borderColor: "#BFB4FF", borderRadius: 18, paddingVertical: 8, paddingHorizontal: 14, minWidth: 70, alignItems: "center" },
  years: { borderWidth: 1, borderColor: "#BFB4FF", borderRadius: 18, paddingVertical: 8, minWidth: 46, alignItems: "center" },
  actionOn: { backgroundColor: "#9FF9D5", borderColor: "#9FF9D5" },
  actionText: { fontSize: 14, color: "#003D5B" },
  primaryRow: { alignItems: "center", gap: 6, marginTop: 12 },
  primaryText: { fontSize: 13, color: "#003D5B" },
  editInput: { borderWidth: 1, borderColor: "#BFB4FF", borderRadius: 8, padding: 10, fontSize: 16, color: "#003D5B" },
  mainButton: { backgroundColor: "#BFB4FF", borderRadius: 8, padding: 14, alignItems: "center", marginTop: 14 },
  mainButtonText: { color: "#003D5B", fontSize: 15, fontWeight: "600" },
  quietButton: { padding: 14, alignItems: "center", marginTop: 6 },
  quietButtonText: { color: "#003D5B", fontSize: 14, textDecorationLine: "underline" },
  savedRow: { alignItems: "center", gap: 8, marginTop: 8 },
  error: { color: "#B3261E", fontSize: 14, marginTop: 10 },
  inputRow: { alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: "#eee", width: "100%", maxWidth: 700, alignSelf: "center" },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 12, backgroundColor: "#F2F2F2", paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: "#003D5B" },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#9FF9D5", alignItems: "center", justifyContent: "center" },
  skip: { paddingVertical: 8, paddingHorizontal: 12 },
  skipText: { color: "#003D5B", fontSize: 15, textDecorationLine: "underline" },
});

export default CareerChat;
