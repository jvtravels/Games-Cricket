import { forgetIntents } from "./intent";
import { clearOffline } from "./offline";

/** Everything this device keeps for the signed-in account: the offline read copy and pending write intents. */
export function forgetLocalData() {
  clearOffline();
  forgetIntents();
}
