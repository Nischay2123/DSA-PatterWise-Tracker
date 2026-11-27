import { useState } from "react";

// A boolean UI preference kept in localStorage (a collapsed sidebar, say).
// Storage can throw in private mode; the flag then just isn't remembered.
export function usePersistentFlag(key: string, initial: boolean): [boolean, (v: boolean) => void] {
  const [value, setValue] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v === null ? initial : v === "1";
    } catch {
      return initial;
    }
  });
  const set = (v: boolean) => {
    setValue(v);
    try {
      localStorage.setItem(key, v ? "1" : "0");
    } catch {
      /* not remembered */
    }
  };
  return [value, set];
}
