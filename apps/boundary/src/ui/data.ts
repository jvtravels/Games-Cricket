// Fictional fixtures derived from Master PRD v3.0 rules. UI-only prototype data.
export const squad = [
  { n: "Aarav Nandal", r: "Opener", age: 24, ovr: 78, pot: 86, st: "XI" },
  { n: "Kofi Mensah", r: "Anchor", age: 29, ovr: 75, pot: 76, st: "XI" },
  { n: "Rohan Tiwari", r: "Middle order", age: 26, ovr: 72, pot: 79, st: "XI" },
  { n: "Mateo Salgado", r: "Finisher", age: 27, ovr: 74, pot: 77, st: "XI" },
  { n: "Idris Bakr", r: "Wicketkeeper", age: 25, ovr: 71, pot: 80, st: "XI" },
  { n: "Lukas Brandt", r: "All-rounder", age: 28, ovr: 73, pot: 75, st: "XI" },
  { n: "Sami Karlsen", r: "Fast bowler", age: 26, ovr: 77, pot: 83, st: "XI" },
  { n: "Tomas Vela", r: "Spinner", age: 31, ovr: 70, pot: 70, st: "Bench" },
];
export const lot = { name: "Sami Karlsen", role: "Fast bowler", age: 26, ovr: 77, pot: 83, reserve: 40, current: 58, next: 63, left: "01:12:44", bids: 9, type: "Peer auction (2 h)" };
export const table = [
  ["1", "Harbour Hawks", 6, 5, 1, 0, "+1.142", 10],
  ["2", "Your club · Marlow XI", 6, 4, 2, 0, "+0.633", 8],
  ["3", "Northgate Rovers", 6, 4, 2, 0, "+0.201", 8],
  ["4", "Eastside Comets", 6, 3, 3, 0, "−0.118", 6],
  ["5", "Dunmore Ironclads", 6, 2, 3, 1, "−0.402", 5],
  ["6", "Kestrel Park", 6, 1, 5, 0, "−1.456", 2],
] as const;
