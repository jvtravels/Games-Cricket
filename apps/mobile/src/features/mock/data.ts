// UI-only fixtures. All names fictional.
export const club = { name: 'Harbour Kings', city: 'Port Meridian', credits: 420, reserved: 95, coins: 310 };
export const nextFixture = { opponent: 'Riverside Comets', when: 'Today, 19:30', league: 'Monsoon Cup · Round 4', status: 'Lineup due in 42m' };
export const listings = [
  { id: 'a1', name: 'Arjun Veldt', role: 'Opening bat', age: 24, rating: 71, price: 85, ends: '1h 12m', leading: true },
  { id: 'a2', name: 'Tomas Okafor', role: 'Pace bowler', age: 27, rating: 68, price: 60, ends: '3h 40m', leading: false },
  { id: 'a3', name: 'Ravi Santorini', role: 'Spinner', age: 22, rating: 64, price: 45, ends: '22h', leading: false },
  { id: 'a4', name: 'Eli Marchetti', role: 'Keeper-bat', age: 30, rating: 66, price: 70, ends: '2h 05m', leading: false },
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
