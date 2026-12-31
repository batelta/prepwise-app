import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Animated, BackHandler, Modal, Platform, StyleSheet, useWindowDimensions } from "react-native";
import { ThemeProvider, useTheme } from "react-native-paper";
import { NavigationContext } from "@react-navigation/native";

// On Android a Modal that opens above a running animation (the arrow and the carousel of the home page)
// gets a size of 0: it is not drawn, or is drawn and doesn't react to touch.
// So on mobile the windows are drawn by ModalHost, a layer on top of the whole app. On web it is the regular Modal.
const windows = new Map();
let refreshHost = () => {};
let nextId = 1;

export default function AppModal(props) {
  return Platform.OS === "web" ? <Modal {...props} /> : <MobileModal {...props} />;
}

function MobileModal({ visible = true, animationType, onRequestClose, children }) {
  const theme = useTheme();
  const navigation = useContext(NavigationContext);
  const [id] = useState(() => nextId++);

  useLayoutEffect(() => {
    if (visible) {
      windows.set(id, { theme, navigation, animationType, onRequestClose, children });
      refreshHost();
    } else if (windows.delete(id)) {
      refreshHost();
    }
  });

  useLayoutEffect(() => () => {
    if (windows.delete(id)) refreshHost();
  }, [id]);

  return null;
}

export function ModalHost() {
  const [, setVersion] = useState(0);

  useLayoutEffect(() => {
    refreshHost = () => setVersion((v) => v + 1);
    refreshHost();
    return () => {
      refreshHost = () => {};
    };
  }, []);

  return [...windows].map(([id, item]) => <ModalWindow key={id} {...item} />);
}

function ModalWindow({ theme, navigation, animationType, onRequestClose, children }) {
  const { height } = useWindowDimensions();
  const animated = animationType === "fade" || animationType === "slide";
  const progress = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const close = useRef(onRequestClose);
  close.current = onRequestClose;

  useEffect(() => {
    if (animated) Animated.timing(progress, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      close.current?.();
      return true;
    });
    return () => back.remove();
  }, []);

  const motion =
    animationType === "slide"
      ? { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }
      : { opacity: progress };

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 10000, elevation: 100 }, motion]}>
      <NavigationContext.Provider value={navigation}>
        <ThemeProvider theme={theme}>{children}</ThemeProvider>
      </NavigationContext.Provider>
    </Animated.View>
  );
}
