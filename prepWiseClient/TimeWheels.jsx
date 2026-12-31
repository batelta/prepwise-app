import React, { useEffect, useMemo, useRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Modal from "./AppModal";

const ITEM = 44; // height of one row
const VISIBLE = 5; // rows shown, the middle one is the chosen one
const pad = (n) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, i) => i);

// first suggestion: the next full hour
export const nextFullHour = () => ({ hours: (new Date().getHours() + 1) % 24, minutes: 0 });

function Wheel({ values, value, onChange, label }) {
  const ref = useRef(null);
  const settle = useRef(null);
  const shown = useRef(null); // the value the wheel is standing on
  const ready = useRef(false);
  const index = Math.max(0, values.indexOf(value));

  const scrollTo = (i, animated) => ref.current?.scrollTo({ y: i * ITEM, animated });

  // Android can scroll only after the rows were measured
  const onReady = () => {
    if (!ready.current) {
      ready.current = true;
      setTimeout(() => scrollTo(index, false), 0);
    }
  };

  useEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    const timer = setTimeout(() => scrollTo(index, false), 0);
    return () => clearTimeout(timer);
  }, [value, index]);

  useEffect(() => () => clearTimeout(settle.current), []);

  const onScroll = (e) => {
    if (!ready.current) return;
    const y = e.nativeEvent.contentOffset.y;
    const i = Math.min(values.length - 1, Math.max(0, Math.round(y / ITEM)));
    if (values[i] !== shown.current) {
      shown.current = values[i];
      onChange(values[i]);
    }
    // browsers have no snapToInterval, so line the row up when the scrolling stops
    if (Platform.OS === "web") {
      clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        if (Math.abs(y - i * ITEM) > 1) scrollTo(i, true);
      }, 120);
    }
  };

  return (
    <ScrollView
      ref={ref}
      style={styles.wheel}
      contentContainerStyle={{ paddingVertical: ITEM * ((VISIBLE - 1) / 2) }}
      contentOffset={{ x: 0, y: index * ITEM }}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM}
      decelerationRate="fast"
      scrollEventThrottle={16}
      nestedScrollEnabled
      onScroll={onScroll}
      onContentSizeChange={onReady}
      accessibilityLabel={label}
    >
      {values.map((v, i) => {
        const distance = Math.abs(i - index);
        return (
          <TouchableOpacity key={v} style={styles.item} activeOpacity={0.6} onPress={() => scrollTo(i, true)}>
            <Text style={[styles.itemText, distance === 0 ? styles.itemChosen : { opacity: distance === 1 ? 0.55 : 0.25 }]}>
              {pad(v)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// Hours and minutes wheels, 24-hour clock. value: { hours, minutes }
export default function TimeWheels({ value, onChange }) {
  const latest = useRef(value);
  latest.current = value;
  // steps of 5 minutes, plus the exact minute of a meeting that is being edited
  const extra = useRef(value.minutes).current;
  const minutes = useMemo(
    () => [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), extra])].sort((a, b) => a - b),
    [extra]
  );
  const change = (part) => {
    latest.current = { ...latest.current, ...part };
    onChange(latest.current);
  };

  return (
    <View style={styles.wheels}>
      <View style={styles.band} pointerEvents="none" />
      <Wheel label="Hours" values={HOURS} value={value.hours} onChange={(hours) => change({ hours })} />
      <Text style={styles.colon}>:</Text>
      <Wheel label="Minutes" values={minutes} value={value.minutes} onChange={(m) => change({ minutes: m })} />
    </View>
  );
}

// The wheels in a window of their own
export function TimePickerWindow({ visible, value, onDismiss, onConfirm }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      {visible && <TimeCard value={value} onDismiss={onDismiss} onConfirm={onConfirm} />}
    </Modal>
  );
}

function TimeCard({ value, onDismiss, onConfirm }) {
  const [time, setTime] = React.useState(value || nextFullHour);
  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel="Close" />
      <View style={styles.card}>
        <Text style={styles.title}>Select Time</Text>
        <TimeWheels value={time} onChange={setTime} />
        <View style={styles.buttons}>
          <TouchableOpacity style={[styles.button, styles.cancel]} onPress={onDismiss}>
            <Text style={styles.buttonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.confirm]} onPress={() => onConfirm(time)}>
            <Text style={styles.buttonText}>Confirm</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wheels: {
    height: ITEM * VISIBLE,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  band: {
    position: "absolute",
    top: ITEM * ((VISIBLE - 1) / 2),
    height: ITEM,
    width: 220,
    borderRadius: 14,
    backgroundColor: "#ECE8FF",
  },
  wheel: { width: 90, flexGrow: 0, height: ITEM * VISIBLE },
  item: { height: ITEM, justifyContent: "center", alignItems: "center" },
  itemText: { fontSize: 20, fontFamily: "Inter_300Light", color: "#003D5B" },
  itemChosen: { fontSize: 26, fontFamily: "Inter_700Bold" },
  colon: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#003D5B", marginBottom: 4 },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  card: {
    width: "85%",
    maxWidth: 360,
    padding: 24,
    borderRadius: 20,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 18,
    marginBottom: 12,
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    color: "#003D5B",
  },
  buttons: { flexDirection: "row", gap: 12, marginTop: 20 },
  button: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center" },
  cancel: { backgroundColor: "#F2F2F5" },
  confirm: { backgroundColor: "#BFB4FF" },
  buttonText: { fontSize: 15, fontFamily: "Inter_400Regular", color: "#003D5B" },
});
