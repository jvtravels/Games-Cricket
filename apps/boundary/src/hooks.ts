import { useLayoutEffect, useRef, useState } from "react";

/** A ref that always holds the latest value, written after render (never during it). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => { ref.current = value; });
  return ref;
}

const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

/**
 * A stable token that changes only when one of `deps` changes, plus whether it changed on this render.
 * Lets a hook reset its own state during render when its inputs change, instead of in an effect
 * (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
 */
export function useDepsKey(deps: readonly unknown[]): [key: readonly unknown[], changed: boolean] {
  const [key, setKey] = useState(deps);
  if (same(key, deps)) return [key, false];
  setKey(deps);
  return [deps, true];
}
