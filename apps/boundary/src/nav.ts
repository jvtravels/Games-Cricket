import { createContext, useContext } from "react";
// One navigation hook for the whole app. The root layout wires it to Expo Router.
let go: (id: string) => void = () => {};
let goBack: () => void = () => {};
export const setNav = (n: { go: (id: string) => void; back: () => void }) => { go = n.go; goBack = n.back; };
export const navigate = (id: string) => go(id);
export const back = () => goBack();

// Route params through one hook too, so screens do not import the router directly (a host such as the design canvas can supply its own).
type Params = Record<string, string | undefined>;
let paramsHook: () => Params = () => ({});
export const setParams = (h: () => Params) => { paramsHook = h; };
export const ParamsCtx = createContext<Params | null>(null);
export const useParams = <T extends Params = Params>(): Partial<T> => {
  const given = useContext(ParamsCtx);
  const routed = paramsHook();
  return (given ?? routed) as Partial<T>;
};
