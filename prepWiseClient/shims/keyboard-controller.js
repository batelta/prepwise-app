// Stand-in for react-native-keyboard-controller, which is not part of Expo Go.
// Covers only what react-native-gifted-chat uses.
import { useEffect } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

export const KeyboardProvider = ({ children }) => children;

export function useReanimatedKeyboardAnimation() {
  const height = useSharedValue(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    // Android makes the page shorter by itself when the keyboard opens, only iOS needs the page to be moved up
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => {
      height.value = withTiming(-e.endCoordinates.height, { duration: e.duration || 250 });
      progress.value = 1;
    });
    const hide = Keyboard.addListener('keyboardWillHide', (e) => {
      height.value = withTiming(0, { duration: e.duration || 250 });
      progress.value = 0;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return { height, progress };
}
