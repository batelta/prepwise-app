import React, { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, View } from "react-native";

// The mobile version of the offers carousel: same size, timing and swipe as react-native-reanimated-carousel.
// While a Reanimated component is on the screen, Android loses the size updates of the windows and pages
// that open above it (the end of the page is cut), so on mobile the slide is done with the regular Animated.
export default function OffersCarousel({
  width,
  height,
  data,
  renderItem,
  autoPlay,
  autoPlayInterval = 5000,
  scrollAnimationDuration = 1000,
}) {
  const count = data.length;
  const [index, setIndex] = useState(0);
  const position = useRef(new Animated.Value(0)).current;
  const state = useRef({});
  state.current = { ...state.current, count, width };

  const slideTo = (target, duration) => {
    const { count: total, width: w } = state.current;
    if (!total) return;
    state.current.moving = true;
    Animated.timing(position, { toValue: -target * w, duration, useNativeDriver: true }).start(({ finished }) => {
      state.current.moving = false;
      if (!finished) return;
      // one copy of the last item is before the first and one of the first is after the last, for the endless loop
      const real = (target + total) % total;
      if (real !== target) position.setValue(-real * w);
      state.current.index = real;
      setIndex(real);
    });
  };

  useEffect(() => {
    state.current.index = 0;
    position.setValue(0);
    setIndex(0);
  }, [count]);

  useEffect(() => {
    if (!autoPlay || !count) return;
    const timer = setInterval(() => {
      if (!state.current.moving && !state.current.dragging) {
        slideTo((state.current.index || 0) + 1, scrollAnimationDuration);
      }
    }, autoPlayInterval);
    return () => clearInterval(timer);
  }, [autoPlay, autoPlayInterval, count, index]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !state.current.moving && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        state.current.dragging = true;
      },
      onPanResponderMove: (_, g) => {
        const { width: w, index: i = 0 } = state.current;
        position.setValue(-i * w + Math.max(-w, Math.min(w, g.dx)));
      },
      onPanResponderRelease: (_, g) => finishDrag(g),
      onPanResponderTerminate: (_, g) => finishDrag(g),
    })
  ).current;

  const finishDrag = (g) => {
    const { width: w, index: i = 0 } = state.current;
    state.current.dragging = false;
    const passed = Math.abs(g.dx) > w / 3 || Math.abs(g.vx) > 0.5;
    slideTo(passed ? i + (g.dx < 0 ? 1 : -1) : i, 300);
  };

  if (!count) return null;

  return (
    <View style={{ width, height, overflow: "hidden" }} {...pan.panHandlers}>
      <Animated.View style={{ height, width, transform: [{ translateX: position }] }}>
        {[-1, ...data.keys(), count].map((slot) => {
          const itemIndex = (slot + count) % count;
          return (
            <View key={slot} style={{ position: "absolute", top: 0, left: slot * width, width, height }}>
              {renderItem({ item: data[itemIndex], index: itemIndex })}
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}
