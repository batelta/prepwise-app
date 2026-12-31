import { Alert } from "react-native";

// Alert.alert does nothing in a browser, so use the browser's own windows
Alert.alert = (title, message, buttons = []) => {
  const text = [title, message].filter(Boolean).join("\n\n");
  const cancel = buttons.find((b) => b.style === "cancel");
  const action = buttons.find((b) => b !== cancel);
  if (!cancel) {
    window.alert(text);
    action?.onPress?.();
  } else if (window.confirm(text)) {
    action?.onPress?.();
  } else {
    cancel.onPress?.();
  }
};
