import { useEffect, useState } from "react";

const STORAGE_KEY = "dark_mode";

export function useDarkMode() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    chrome.storage.sync.get(STORAGE_KEY).then((v) => {
      const saved = v[STORAGE_KEY] as boolean | undefined;
      const initial = saved ?? window.matchMedia("(prefers-color-scheme: dark)").matches;
      setDark(initial);
      document.documentElement.classList.toggle("dark", initial);
    });

    const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== "sync" || !(STORAGE_KEY in changes)) return;
      const next = changes[STORAGE_KEY].newValue as boolean;
      setDark(next);
      document.documentElement.classList.toggle("dark", next);
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    chrome.storage.sync.set({ [STORAGE_KEY]: next });
  }

  return { dark, toggle };
}
