import type { AdOffer } from "../api/ads";

// The ad network is not chosen yet (founder decision), so no provider exists and the reward card
// stays hidden. A provider plays the video for an offer and reports how it ended; the reward itself
// is granted by the server when the network calls it back, never by this result.
// When a network is added, its provider must load the network's TEST ad units whenever offer.mode is not "live"
// (the server says "live" only in production with live ads configured). Never tap our own live ads: test with
// test units only, or the network may close the account for invalid traffic.
// It must also request non-personalised ads unless offer.personalized is true (consent-v1: only a player who
// confirmed 18+ and turned personalised ads on). A missing value means non-personalised.
export type AdResult = "completed" | "dismissed" | "failed";
export interface AdProvider { show: (offer: AdOffer) => Promise<AdResult> }

// Local testing only: EXPO_PUBLIC_AD_PROVIDER=dev in a development server (never in a build) stands in
// for the network's video and reports "completed". It plays nothing and grants nothing by itself; the
// reward still arrives only through the server's signed callback.
const devProvider: AdProvider = { show: async () => "completed" };
let provider: AdProvider | null = __DEV__ && process.env.EXPO_PUBLIC_AD_PROVIDER === "dev" ? devProvider : null;
export const setAdProvider = (p: AdProvider | null) => { provider = p; };
export const getAdProvider = () => provider;
