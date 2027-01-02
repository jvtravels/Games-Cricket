import type { Club, Fixture, Player, Role } from "./types";
import { rand } from "./rng";

const mk = (id: string, name: string, role: Role, age: number, ovr: number, pot: number): Player => {
  const bowler = role === "Fast bowler" || role === "Spinner";
  const ar = role === "All-rounder";
  const bat = bowler ? Math.round(ovr * 0.55) : ar ? ovr - 4 : ovr;
  const bowl = bowler ? ovr : ar ? ovr - 5 : Math.round(ovr * 0.3);
  return { id, name, role, age, ovr, pot, bat, bowl };
};
export const START_SQUAD: Player[] = [
  mk("p1", "Aarav Nandal", "Opener", 24, 78, 86), mk("p2", "Kofi Mensah", "Anchor", 29, 75, 76),
  mk("p3", "Rohan Tiwari", "Middle order", 26, 72, 79), mk("p4", "Mateo Salgado", "Finisher", 27, 74, 77),
  mk("p5", "Idris Bakr", "Wicketkeeper", 25, 71, 80), mk("p6", "Lukas Brandt", "All-rounder", 28, 73, 75),
  mk("p7", "Ivo Voss", "All-rounder", 27, 73, 74), mk("p8", "Tomas Vela", "Spinner", 31, 70, 70),
  mk("p9", "Femi Okonjo", "Fast bowler", 25, 71, 78), mk("p10", "Sami Karlsen", "Fast bowler", 26, 77, 83),
  mk("p11", "Arjun Menon", "Spinner", 24, 72, 80), mk("p12", "Diego Valdés", "Middle order", 23, 66, 78),
  mk("p13", "Chidi Achebe", "Opener", 22, 64, 77), mk("p14", "Jan Marek", "Spinner", 30, 65, 65),
  mk("p15", "Omar Sarkar", "Fast bowler", 21, 63, 79),
];
export const START_LINEUP = { xi: ["p1","p2","p3","p4","p5","p6","p7","p8","p9","p10","p11"], bench: ["p12","p13","p14","p15"], captain: "p2" };

export const CLUBS: Club[] = [
  { id: "marlow", name: "Marlow XI", user: true, base: 73 }, { id: "hawks", name: "Harbour Hawks", base: 75 },
  { id: "rovers", name: "Northgate Rovers", base: 72 }, { id: "comets", name: "Eastside Comets", base: 70 },
  { id: "ironclads", name: "Dunmore Ironclads", base: 68 }, { id: "kestrel", name: "Kestrel Park", base: 65 },
];

const FIRST = ["Arlo","Bram","Cato","Dev","Eli","Finn","Gus","Hari","Ilan","Joss","Kian","Leo","Milo","Nico","Otto","Pavan","Quin","Ravi","Soren","Tarun","Uri","Vik","Wren","Yusuf","Zane"];
const LAST = ["Abara","Bellamy","Castell","Dhillon","Ekwueme","Fontaine","Gallo","Hargreave","Iyer","Jansen","Kovac","Lindqvist","Moreau","Nakamura","Ostrowski","Pereira","Quesada","Rahman","Sandoval","Takeda","Underhill","Varga","Whitlock","Yilmaz","Zielinski"];
const ROLES: Role[] = ["Opener","Anchor","Middle order","Finisher","Wicketkeeper","All-rounder","All-rounder","Fast bowler","Fast bowler","Spinner","Spinner"];
export function genPlayer(seed: number, k: number, ovrBase: number, role?: Role): Player {
  const r = (i: number) => rand(seed, k * 10 + i);
  const rl = role ?? ROLES[Math.floor(r(0) * ROLES.length)];
  const ovr = Math.max(55, Math.min(86, Math.round(ovrBase + (r(1) - 0.5) * 12)));
  return mk(`g${seed}_${k}`, `${FIRST[Math.floor(r(2) * FIRST.length)]} ${LAST[Math.floor(r(3) * LAST.length)]}`, rl, 19 + Math.floor(r(4) * 16), ovr, Math.min(90, ovr + Math.floor(r(5) * 9)));
}
export function genXI(seed: number, base: number): Player[] {
  return ROLES.map((role, i) => genPlayer(seed, i, base, role));
}

export function genFixtures(): Fixture[] {
  const ids = CLUBS.map((c) => c.id); const out: Fixture[] = [];
  const arr = [...ids];
  for (let leg = 0; leg < 2; leg++) {
    for (let r = 0; r < 5; r++) {
      for (let i = 0; i < 3; i++) {
        const a = arr[i], b = arr[5 - i];
        out.push({ round: leg * 5 + r + 1, home: (r + leg) % 2 ? b : a, away: (r + leg) % 2 ? a : b });
      }
      arr.splice(1, 0, arr.pop()!);
    }
  }
  return out;
}
