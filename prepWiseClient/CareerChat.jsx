import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { apiUrlStart } from "./api";

// The career chat: asks about the user and suggests job titles. Only the titles that the user approves are saved in the profile.
// A CV can be attached: the app shows what was understood from it, and saves it after the user approves. The file itself is not kept.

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
    attach: "Attach a CV",
    correct: "What should be corrected?",
    cvTitle: "From your CV",
    cvSave: "That's right, save",
    cvDiscard: "Don't save",
    cvHint: "Something is wrong? Write it below and it will be corrected.",
    cvNotSaved: "The details were not saved. Please try again.",
    education: "Education",
    work: "Work experience",
    skills: "Skills",
    tools: "Tools and technologies",
    languages: "Languages",
    projects: "Projects",
    cvErrors: {
      size: "The file is too big. Choose a file of up to 5 MB and 10 pages.",
      type: "Only PDF or Word (docx) files can be read.",
      unreadable: "The file could not be read. It may be locked or empty. Try another file.",
      not_cv: "This doesn't look like a CV. Try another file, or just continue the chat.",
    },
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
    attach: "צירוף קורות חיים",
    correct: "מה צריך לתקן?",
    cvTitle: "מתוך קורות החיים",
    cvSave: "נכון, לשמור",
    cvDiscard: "לא לשמור",
    cvHint: "משהו לא מדויק? אפשר לכתוב למטה מה לתקן.",
    cvNotSaved: "הפרטים לא נשמרו. כדאי לנסות שוב.",
    education: "השכלה",
    work: "ניסיון תעסוקתי",
    skills: "כישורים",
    tools: "כלים וטכנולוגיות",
    languages: "שפות",
    projects: "פרויקטים",
    cvErrors: {
      size: "הקובץ גדול מדי. אפשר לצרף קובץ של עד 5MB ועד 10 עמודים.",
      type: "אפשר לצרף רק קובץ PDF או Word ‏(docx).",
      unreadable: "לא הצלחתי לקרוא את הקובץ. אולי הוא נעול או ריק. כדאי לנסות קובץ אחר.",
      not_cv: "זה לא נראה כמו קורות חיים. אפשר לנסות קובץ אחר, או פשוט להמשיך בשיחה.",
    },
  },
};

const post = async (path, body) => {
  const isFile = body instanceof FormData;
  const response = await fetch(`${apiUrlStart}/api/Onboarding/${path}`, {
    method: "POST",
    headers: isFile ? {} : { "Content-Type": "application/json" },
    body: isFile ? body : JSON.stringify(body || {}),
  });
  if (!response.ok) {
    const error = new Error(`Career chat: ${response.status}`);
    error.code = (await response.json().catch(() => null))?.code;
    throw error;
  }
  return response.json();
};

const cvTypes = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
const maxCvBytes = 5 * 1024 * 1024; // the same as in the server

// the details of a CV as lines of text, by section
const cvSections = (cv) =>
  [
    ["education", cv.education.map((x) => [x.degree, x.school, x.years])],
    ["work", cv.experience.map((x) => [x.role, x.company, x.years])],
    ["projects", cv.projects.map((x) => [x.name, x.description])],
    ["skills", cv.skills.length ? [[cv.skills.join(", ")]] : []],
    ["tools", cv.tools.length ? [[cv.tools.join(", ")]] : []],
    ["languages", cv.languages.length ? [[cv.languages.join(", ")]] : []],
  ]
    .map(([name, lines]) => ({ name, lines: lines.map((parts) => parts.filter(Boolean).join(" · ")) }))
    .filter(({ lines }) => lines.length > 0);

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
  const [cv, setCv] = useState(null); // { fileName, details, before }: waits for the approval of the user. before = the chat without it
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
    if (cv) return correctCv(text);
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

  const attachCv = async () => {
    if (busy || cv) return;
    const picked = await DocumentPicker.getDocumentAsync({ type: cvTypes, copyToCacheDirectory: true });
    const file = picked.assets?.[0];
    if (picked.canceled || !file) return;
    setError("");
    if (file.size > maxCvBytes) return setError(t.cvErrors.size);
    const before = messages;
    setMessages([...before, { role: "user", text: `📎 ${file.name}` }]);
    setBusy("message");
    try {
      const form = new FormData();
      if (Platform.OS === "web") form.append("file", file.file, file.name);
      else form.append("file", { uri: file.uri, name: file.name, type: file.mimeType || cvTypes[0] });
      const answer = await post(`${sessionId}/cv`, form);
      setMessages((now) => [...now, { role: "bot", text: answer.reply }]);
      setEditing(null);
      setCv({ fileName: file.name, details: answer.cv, before });
    } catch (e) {
      console.log(e.message);
      setMessages(before);
      setError(t.cvErrors[e.code] || t.failed);
    } finally {
      setBusy(null);
    }
  };

  const correctCv = async (text) => {
    const before = messages;
    setMessages([...before, { role: "user", text }]);
    setInput("");
    setError("");
    setBusy("message");
    try {
      const answer = await post(`${sessionId}/cv/correct`, { cv: cv.details, text });
      setMessages((now) => [...now, { role: "bot", text: answer.reply }]);
      setCv((now) => ({ ...now, details: answer.cv }));
    } catch (e) {
      console.log(e.message);
      setMessages(before);
      setInput(text);
      setError(t.failed);
    } finally {
      setBusy(null);
    }
  };

  const saveCv = async () => {
    setBusy("save");
    setError("");
    try {
      const { reply } = await post(`${sessionId}/cv/confirm`, { fileName: cv.fileName, cv: cv.details });
      setMessages((now) => [...now, { role: "bot", text: reply }]);
      setCv(null);
      // the next titles are suggested with the CV in mind
      setCards([]);
      setPrimaryId(null);
    } catch (e) {
      console.log(e.message);
      setError(t.cvNotSaved);
    } finally {
      setBusy(null);
    }
  };

  const discardCv = () => {
    setMessages(cv.before);
    setCv(null);
    setError("");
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

        {cv && (
          <View style={styles.card}>
            <Text style={[styles.cardTitle, directionOf(lastText)]}>{t.cvTitle}</Text>
            {cvSections(cv.details).map(({ name, lines }) => (
              <View key={name}>
                <Text style={[styles.cvSection, directionOf(t[name])]}>{t[name]}</Text>
                {lines.map((line, i) => (
                  <Text key={i} style={[styles.cvLine, directionOf(line)]}>
                    {keepSigns(line)}
                  </Text>
                ))}
              </View>
            ))}
            <Text style={[styles.cardRole, directionOf(t.cvHint), { marginTop: 12 }]}>{t.cvHint}</Text>
            <TouchableOpacity style={styles.mainButton} onPress={saveCv} disabled={!!busy}>
              <Text style={styles.mainButtonText}>{t.cvSave}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quietButton} onPress={discardCv} disabled={!!busy}>
              <Text style={styles.quietButtonText}>{t.cvDiscard}</Text>
            </TouchableOpacity>
          </View>
        )}

        {!cv && cards.map(renderCard)}
        {!cv && cards.some((c) => c.approved) && !editing && (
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
        {!cv && cards.length > 0 && !editing && (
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
          {!cv && (
            <TouchableOpacity accessibilityLabel={t.attach} style={[styles.attach, busy && { opacity: 0.4 }]} onPress={attachCv} disabled={!!busy}>
              <MaterialCommunityIcons name="paperclip" size={24} color="#003D5B" />
            </TouchableOpacity>
          )}
          <TextInput
            style={[styles.input, directionOf(input || lastText)]}
            placeholder={cv ? t.correct : t.placeholder}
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
  cvSection: { fontSize: 13, fontWeight: "600", color: "#8F7FEA", marginTop: 12 },
  cvLine: { fontSize: 14, lineHeight: 21, color: "#003D5B", marginTop: 2 },
  attach: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  savedRow: { alignItems: "center", gap: 8, marginTop: 8 },
  error: { color: "#B3261E", fontSize: 14, marginTop: 10 },
  inputRow: { alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: "#eee", width: "100%", maxWidth: 700, alignSelf: "center" },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 12, backgroundColor: "#F2F2F2", paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: "#003D5B" },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#9FF9D5", alignItems: "center", justifyContent: "center" },
  skip: { paddingVertical: 8, paddingHorizontal: 12 },
  skipText: { color: "#003D5B", fontSize: 15, textDecorationLine: "underline" },
});

export default CareerChat;
