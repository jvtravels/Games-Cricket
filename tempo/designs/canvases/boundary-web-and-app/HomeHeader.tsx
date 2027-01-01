import { AppHeader, formatCredits } from "./AppHeader";
import { Crest } from "./GroupSquad";

// Static-mock wrapper: the same AppHeader the production Home uses, with sample wallet values.
export const HomeHeader = ({ name = "Marlow XI", purse = 400, coins = 250, unread = true }: { name?: string; purse?: number; coins?: number; unread?: boolean }) => (
  <AppHeader clubName={name} purse={formatCredits(purse)} coins={coins} unread={unread} crest={<Crest n={name} size={36} tone={3} />} onWallet={() => {}} onActivity={() => {}} />
);
