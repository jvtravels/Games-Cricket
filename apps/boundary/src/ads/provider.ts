import type { AdOffer } from "../api/ads";

// The ad network is not chosen yet (founder decision), so no provider exists and the reward card
// stays hidden. A provider plays the video for an offer and reports how it ended; the reward itself
// is granted by the server when the network calls it back, never by this result.
export type AdResult = "completed" | "dismissed" | "failed";
export interface AdProvider { show: (offer: AdOffer) => Promise<AdResult> }

let provider: AdProvider | null = null;
export const setAdProvider = (p: AdProvider | null) => { provider = p; };
export const getAdProvider = () => provider;
