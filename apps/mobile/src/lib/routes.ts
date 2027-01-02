// Single source of truth for every screen path (docs/SCREEN_MATRIX.md). Ids are fixed mock ids until the API exists.
const A = 'a1', P = 'p1', S = 's1', F = 'f1', M = 'm1';

export const R = {
  welcome: '/welcome', setupClub: '/setup/club', setupSquad: '/setup/squad',
  home: '/', activity: '/activity',
  market: '/market', auction: `/market/${A}`, bid: `/market/${A}/bid`, myBids: '/market/my-bids', myListings: '/market/my-listings', transfers: '/market/transfers',
  sell: `/squad/${P}/sell`, rivalClub: '/clubs/rival',
  squad: '/squad', player: `/players/${P}`, train: `/players/${P}/train`, lineup: '/squad/lineup', order: '/squad/order', plan: '/squad/plan',
  leagues: '/leagues', discover: '/leagues/discover', createLeague: '/leagues/create',
  invite: `/seasons/${S}/invite`, season: `/seasons/${S}`, calendar: '/calendar', table: `/seasons/${S}/table`, bracket: `/seasons/${S}/bracket`,
  lobby: `/fixtures/${F}/lobby`, toss: `/matches/${M}/toss`, live: `/matches/${M}`,
  impact: `/matches/${M}/impact`, scorecard: `/matches/${M}/scorecard`,
  result: `/fixtures/${F}/result`, seasonResult: `/seasons/${S}/result`,
  clubHistory: '/club/history', club: '/club', wallet: '/wallet', shop: '/shop', buy: '/wallet/buy', earn: '/wallet/earn', earnPurse: '/wallet/purse', friends: '/friends', commentary: '/commentary', missed: '/missed', notifications: '/notifications', watch: '/watch', recap: '/recap', offline: '/offline', deleteAccount: '/delete-account', captain: '/squad/captain', gift: '/friends/gift', friendCard: '/friends/card', friendBlock: '/friends/block',
  promotions: '/promotions', promoClaim: '/promotions/pr1/claim', settings: '/settings', support: '/support',
  economyLab: '/staff/economy-lab', operations: '/staff/operations',
} as const;
