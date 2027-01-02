// DEMO ENGINE: runs on the client for the web-first release. Competitive truth must move to the server
// (CLAUDE.md: match and auction are server authoritative) before any real multiplayer launch.
export type Role = "Opener" | "Anchor" | "Middle order" | "Finisher" | "Wicketkeeper" | "All-rounder" | "Fast bowler" | "Spinner";
export interface Player { id: string; name: string; role: Role; age: number; ovr: number; pot: number; bat: number; bowl: number }
export type Approach = "attack" | "balanced" | "defend";
export interface Policy { pp: Approach; mid: Approach; death: Approach }
export interface Decision { approach: Approach; bowlerId?: string }

export interface Listing {
  id: string; player: Player; reserve: number; current: number; bids: number;
  leader: "user" | "rival" | "none"; userMax: number; rivalMax: number; rivalBumpAt: number; rivalBumped: boolean;
  endsAt: number; status: "live" | "won" | "lost" | "unsold"; finalPrice?: number; outbid?: boolean;
}
export interface LedgerEntry { id: string; t: number; cur: "CR" | "COINS"; delta: number; balance: number; memo: string }

export interface BallEv { over: number; ball: number; runs: number; wicket: boolean; batter: string; bowler: string; text: string }
export interface BatLine { runs: number; balls: number; fours: number; sixes: number; out?: string }
export interface BowlLine { balls: number; runs: number; wkts: number }
export interface Innings {
  batting: "user" | "opp"; runs: number; wkts: number; balls: number;
  striker: number; nonStriker: number; next: number;
  bat: Record<number, BatLine>; bowl: Record<string, BowlLine>; lastBowler?: string;
  overs: { over: number; runs: number; wkts: number; bowler: string; approach: Approach }[]; done: boolean;
}
export interface Match {
  id: string; round: number; seed: number; n: number; oppName: string; userXI: Player[]; oppXI: Player[];
  userBatsFirst: boolean; tossText: string; innings: Innings[]; cur: number; status: "live" | "done";
  events: BallEv[]; result?: { winner: "user" | "opp" | "tie"; text: string };
}
export interface Club { id: string; name: string; user?: boolean; base: number }
export interface Fixture { round: number; home: string; away: string; result?: FixtureResult }
export interface FixtureResult { hRuns: number; hWk: number; hBalls: number; aRuns: number; aWk: number; aBalls: number; winner: string | "tie" }
export interface Lineup { xi: string[]; bench: string[]; captain: string }
