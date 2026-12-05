import { useState } from "react";

// Like useState, but the value is also written to the page URL (?key=value), so a link reproduces the view.
export function useUrlState<T extends string = string>(key: string, initial: string): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(key);
    return (fromUrl ?? initial) as T;
  });
  const set = (next: T) => {
    setValue(next);
    const params = new URLSearchParams(window.location.search);
    if (next && next !== initial) params.set(key, next);
    else params.delete(key);
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  };
  return [value, set];
}
