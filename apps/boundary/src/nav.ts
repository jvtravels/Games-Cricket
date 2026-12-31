// One navigation hook for the whole app. The root layout wires it to Expo Router.
let go: (id: string) => void = () => {};
let goBack: () => void = () => {};
export const setNav = (n: { go: (id: string) => void; back: () => void }) => { go = n.go; goBack = n.back; };
export const navigate = (id: string) => go(id);
export const back = () => goBack();
