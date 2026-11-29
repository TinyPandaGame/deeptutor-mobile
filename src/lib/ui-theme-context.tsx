import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { DEFAULT_UI_THEME, normalizeUiTheme, type UiThemeName } from "./ui-theme";

const themeKey = "deeptutor-mobile-ui-theme";
const ThemeContext = createContext({
  name: DEFAULT_UI_THEME as UiThemeName,
  reduceMotion: true,
  saveError: "",
  select: (_name: UiThemeName) => {},
});

async function readTheme() {
  return Platform.OS === "web"
    ? localStorage.getItem(themeKey)
    : SecureStore.getItemAsync(themeKey);
}

async function writeTheme(name: UiThemeName) {
  if (Platform.OS === "web") localStorage.setItem(themeKey, name);
  else await SecureStore.setItemAsync(themeKey, name);
}

export function UiThemeProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState<UiThemeName>(DEFAULT_UI_THEME);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [saveError, setSaveError] = useState("");
  const revision = useRef(0);
  const pendingWrite = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    void readTheme().then(value => {
      if (active && revision.current === 0) setName(normalizeUiTheme(value));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    let changed = false;
    const motionChange = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      changed = true;
      setReduceMotion(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active && !changed) setReduceMotion(value);
    }).catch(() => {});
    return () => { active = false; motionChange?.remove(); };
  }, []);

  function select(next: UiThemeName) {
    const current = ++revision.current;
    setName(next);
    setSaveError("");
    pendingWrite.current = pendingWrite.current.then(() => writeTheme(next)).catch(() => {
      if (current === revision.current) setSaveError("主题暂时无法保存，再点一次即可重试。");
    });
  }

  return <ThemeContext.Provider value={{ name, reduceMotion, saveError, select }}>{children}</ThemeContext.Provider>;
}

export const useUiThemeSettings = () => useContext(ThemeContext);
