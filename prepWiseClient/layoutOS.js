import { Platform } from "react-native";

// Which design to show. The same as Platform.OS, except in the browser of a phone (Safari on an iPhone),
// which gets the mobile design as it is on Android. For browser abilities (choosing a file, downloads) keep using Platform.OS.
const phoneBrowser = Platform.OS === "web" && Math.min(window.screen.width, window.innerWidth) < 768;

export const layoutOS = phoneBrowser ? "android" : Platform.OS;

if (phoneBrowser) {
  // A browser squeezes "flex: 1" areas inside a scrolled page, a phone app gives them the height of their content.
  // These are the class names react-native-web gives to: a scrolled page, flex: 1, a row, a hidden overflow.
  const css = document.createElement("style");
  css.textContent = `
    .r-1rnoaur div { min-height: auto; }
    .r-1rnoaur .r-13awgt0 { flex-basis: auto; }
    .r-1rnoaur .r-18u37iz > .r-13awgt0 { flex-basis: 0%; }
    .r-11yh6sk { overflow-x: clip; }
  `;
  document.head.append(css);
  // no automatic zoom when a text box is touched, and a full screen when it is added to the Home Screen
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1");
  const app = document.createElement("meta");
  app.name = "apple-mobile-web-app-capable";
  app.content = "yes";
  document.head.append(app);
}
