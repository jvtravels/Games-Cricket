// UI-only fixtures. All names fictional.
export const club = { name: 'Harbour Kings', city: 'Port Meridian', purse: 4800, reserved: 900, coins: 310 };
export const nextFixture = { opponent: 'Riverside Comets', when: 'Today, toss 19:00', league: 'Monsoon Cup · Round 4', status: 'Lineup locks 18:45' };
export const listings = [
  { id: 'a1', name: 'Arjun Veldt', role: 'Opening bat', age: 24, rating: 71, price: 850, ends: '1h 12m', leading: true, pot: 84, bat: 78, bwl: 21, fld: 70, bidders: 5 },
  { id: 'a2', name: 'Tomas Okafor', role: 'Pace bowler', age: 27, rating: 68, price: 320, ends: '3h 40m', leading: false, pot: 80, bat: 30, bwl: 77, fld: 66, bidders: 3 },
  { id: 'a3', name: 'Ravi Santorini', role: 'Spinner', age: 22, rating: 64, price: 85, ends: '22h', leading: false, pot: 79, bat: 25, bwl: 72, fld: 62, bidders: 2 },
  { id: 'a4', name: 'Eli Marchetti', role: 'Keeper-bat', age: 30, rating: 66, price: 140, ends: '2h 05m', leading: false, pot: 76, bat: 68, bwl: 18, fld: 74, bidders: 4 },
  { id: 'a5', name: 'Noor Calder', role: 'Pace bowler', age: 19, rating: 55, price: 20, ends: '23h', leading: false, pot: 82, bat: 22, bwl: 58, fld: 60, bidders: 1 },
];
export const squadGroups = [
  { role: 'Batters', players: [['Kai Brannigan', 74, 'XI'], ['Dev Okonkwo', 69, 'XI'], ['Sam Reyes', 63, 'Bench']] },
  { role: 'All-rounders', players: [['Nico Haldane', 70, 'XI'], ['Ben Adeyemi', 61, 'XI']] },
  { role: 'Bowlers', players: [['Lars Mbeki', 72, 'XI'], ['Yusuf Tanner', 66, 'XI'], ['Omar Pike', 58, 'Bench']] },
];
export const match = {
  battingTeam: 'Harbour Kings', bowlingTeam: 'Riverside Comets', score: '112/3', overs: '13.2', target: 168, need: 56, balls: 40, rrr: '8.40', crr: '8.40',
  recent: ['1', '4', 'W', '0', '6', '1'], deadline: 11,
};
export const leagueTable = [
  ['Harbour Kings', 4, 3, 1, 0, '+0.842', 6], ['Riverside Comets', 4, 3, 1, 0, '+0.511', 6], ['Dockside Lions', 4, 2, 2, 0, '+0.120', 4], ['Summit Royals', 4, 1, 3, 0, '-0.390', 2], ['Coral Bay XI', 4, 0, 4, 0, '-1.002', 0],
] as const;

// Lineup (fictional). Positions are 0-1 coordinates on the field oval, x across, y down.
export const lineupXI = [
  { n: 'Kai Brannigan', r: 74, role: 'Batter', x: 0.5, y: 0.82, tag: 'C' },
  { n: 'Dev Okonkwo', r: 69, role: 'Batter', x: 0.22, y: 0.68 },
  { n: 'Nico Haldane', r: 70, role: 'All-rounder', x: 0.78, y: 0.68, tag: 'VC' },
  { n: 'Ben Adeyemi', r: 61, role: 'All-rounder', x: 0.12, y: 0.45 },
  { n: 'Eli Marchetti', r: 66, role: 'Keeper-bat', x: 0.5, y: 0.58, tag: 'WK' },
  { n: 'Sam Reyes', r: 63, role: 'Batter', x: 0.88, y: 0.45 },
  { n: 'Lars Mbeki', r: 72, role: 'Pace bowler', x: 0.28, y: 0.26 },
  { n: 'Yusuf Tanner', r: 66, role: 'Pace bowler', x: 0.72, y: 0.26 },
  { n: 'Omar Pike', r: 58, role: 'Spinner', x: 0.5, y: 0.36 },
  { n: 'Tomas Okafor', r: 68, role: 'Pace bowler', x: 0.18, y: 0.12 },
  { n: 'Ravi Santorini', r: 64, role: 'Spinner', x: 0.82, y: 0.12 },
] as const;
