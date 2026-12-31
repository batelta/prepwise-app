import React, { useState } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Calendar } from "react-native-calendars";
import TimeWheels, { nextFullHour } from "./TimeWheels";
import ModalRN from "react-native-modal";
import { Button } from "react-native-paper";
import Icon from "react-native-vector-icons/MaterialIcons";

export default function DateTimePickerModal({ dateTime, setDateTime }) {
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(nextFullHour);
  const handleSave = () => {
    if (selectedDate) {
      const [year, month, day] = selectedDate.split("-").map(Number);

      const newDateTime = new Date(
        year,
        month - 1,
        day,
        selectedTime.hours,
        selectedTime.minutes,
        0
      );

      setDateTime(newDateTime);
      setModalVisible(false);
    } else {
      alert("Please select a date");
    }
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => setModalVisible(true)}
        style={styles.selectButton}
      >
        <Text style={styles.selectButtonText}>
          {dateTime
            ? `${dateTime.toLocaleDateString()} ${dateTime.toLocaleTimeString(
                [],
                { hour: "2-digit", minute: "2-digit" }
              )}`
            : "Select Date & Time"}
        </Text>
      </TouchableOpacity>

      <ModalRN
        isVisible={modalVisible}
        onBackdropPress={() => setModalVisible(false)}
        style={styles.modalStyle}
      >
        <ScrollView style={styles.modalContent} contentContainerStyle={styles.modalInner}>
          <Text style={styles.modalTitle}>Select Date</Text>

          <Calendar
            renderArrow={(direction) => <Icon name={`chevron-${direction}`} size={26} color="#BFB4FF" />}
            onDayPress={(day) => setSelectedDate(day.dateString)}
            minDate={new Date().toISOString().split("T")[0]} // disable past dates
            markedDates={
              selectedDate
                ? {
                    [selectedDate]: {
                      selected: true,
                      selectedColor: "#9FF9D5",
                    },
                  }
                : {}
            }
          />

          <Text style={[styles.modalTitle, styles.timeTitle]}>Select Time</Text>
          <TimeWheels value={selectedTime} onChange={setSelectedTime} />

          <Button
            mode="contained"
            onPress={handleSave}
            style={styles.saveButton}
          >
            Save
          </Button>
        </ScrollView>
      </ModalRN>
    </>
  );
}

const styles = StyleSheet.create({
  selectButton: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 5,
    padding: 12,
    alignItems: "center",
    backgroundColor: "#FFF",
  },

  selectButtonText: {
    fontSize: 14,
    fontFamily: "Inter_200ExtraLight",
    color: "#003D5B",
  },
  modalStyle: {
    justifyContent: "center",
    margin: 0,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 20,
    marginHorizontal: 20,
    maxHeight: "90%",
    flexGrow: 0,
  },
  modalInner: {
    padding: 20,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    marginBottom: 10,
    color: "#003D5B",
  },
  timeTitle: {
    marginTop: 15,
  },
  saveButton: {
    backgroundColor: "#BFB4FF",
    marginTop: 15,
  },
});