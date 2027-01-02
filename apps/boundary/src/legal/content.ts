// Terms of Play, Privacy Notice and Cookies and ads disclosure shown in the app (/terms, /privacy, /cookies).
// One version id for all three: the server records which version a player accepted (backend consent.LEGAL_VERSION,
// a backend test checks they match). Change the text -> change the version, and players are asked again.
// Working drafts from docs/legal, written in plain words. Not reviewed by a lawyer yet; operator details are added
// before launch. Keep every statement true to what the code does today.

export const LEGAL_VERSION = "legal-2027-01-02";
export const LEGAL_DATE = "2 January 2027";

export type LegalSection = { h: string; p?: string[]; list?: string[] };
export type LegalPage = { slug: "privacy" | "terms" | "cookies"; title: string; intro: string; sections: LegalSection[] };

export const DRAFT_NOTE =
  "Boundary is in development and has not launched. This is a working draft that has not yet been reviewed by a lawyer. The operator's name and a contact address will be added before launch; until then, reach us through Support in the app.";

export const PRIVACY: LegalPage = {
  slug: "privacy",
  title: "Privacy Notice",
  intro: "What Boundary collects, why, who handles it, how long we keep it and the choices you have.",
  sections: [
    { h: "Who can play", p: [
      "Boundary is for people aged 13 or older. Players who have not confirmed they are 18 or older are treated as under 18: they never see personalised ads and cannot watch bonus videos for rewards.",
      "If you think a child under 13 has signed up, tell us through Support and we will delete the account.",
    ] },
    { h: "What we collect and why", list: [
      "Email address and sign-in details, through our sign-in provider: to create and protect your account. Never shown to other players.",
      "Club name and city: to run your club and show it to other players. Names are checked against a blocklist and can be reported.",
      "Game activity (line-ups, tactics, bids, trades, matches, results, purse and Coins history): to run the game fairly and show your history.",
      "Your choices: the version of these terms you accepted, that you confirmed you are 13 or older and, if you did, 18 or older, and whether you allow personalised ads, each with the date. We store no birth date and no exact age.",
      "Support reports you send us: to answer and act on them.",
      "Bonus video activity, if bonus videos are switched on: which offers you watched and what they paid, so a reward is paid once and only for a finished video.",
      "A fraud signal for bonus videos: a keyed one-way code made from your network address. We never store the address itself. We use it only to stop one network farming rewards through many accounts, and delete it after 30 days.",
      "Technical logs: to keep the service safe and fix faults. We never log sign-in tokens, match seeds, private maximum bids or payment receipts.",
    ] },
    { h: "What we do not do", list: [
      "We do not sell personal data.",
      "We do not use analytics or tracking scripts, and we do not set advertising cookies.",
      "We do not show your email, wallet balances or transactions on public profiles.",
      "Boundary uses play money only: no prizes, no cash-outs and no payments in this version.",
    ] },
    { h: "Advertising", p: [
      "Bonus videos are off while Boundary is in development. When they are switched on, they will be optional rewarded videos from an ad network named here before launch, never during a live match decision. Ads are non-personalised unless you are 18 or older and turn on personalised ads in Settings, Privacy and ads. You can turn that off at any time. See Cookies and ads for details.",
    ] },
    { h: "Who handles your data", p: [
      "Our service providers process data for us: Supabase (sign-in and database, Singapore region), Render (game server, Singapore region) and Cloudflare (delivers the web app). An ad network will be added to this list before bonus videos go on. Your data is stored outside India.",
    ] },
    { h: "How we protect it", list: [
      "All traffic to Boundary uses encrypted connections (HTTPS).",
      "Sign-in uses one-time email codes or Google, so we never hold a password.",
      "The game server checks every request against your sign-in, and only the server can change competitive data or balances.",
      "Staff tools are limited to named staff, and staff reads of player data are logged.",
    ] },
    { h: "How long we keep it", p: [
      "Account data is kept until you delete your account. When you ask to delete it, the account stops working at once; after 14 days it is anonymised. Your login, club name, saved playbooks, support reports, your consent record and stored network codes are erased. Results, auctions and ledger entries stay, no longer linked to you, because other players' records depend on them.",
      "Bonus video fraud signals are kept 30 days and suspicious-activity records 90 days.",
    ] },
    { h: "Your choices and rights", list: [
      "Download your data: Settings, Export my data.",
      "Change your mind about personalised ads: Settings, Privacy and ads.",
      "Correct your club name if a moderator renamed it, or ask Support to correct other details.",
      "Delete your account: Settings, Delete account.",
      "Complain to us through Support. In India you may also approach the Data Protection Board of India.",
    ] },
    { h: "Changes", p: [
      "When these terms change in a way that matters, the app tells you and asks you to accept the new version.",
    ] },
  ],
};

export const TERMS: LegalPage = {
  slug: "terms",
  title: "Terms of Play",
  intro: "The rules for using Boundary.",
  sections: [
    { h: "Play money only", p: ["Purse and Coins are in-game items with no cash value. They cannot be bought, sold, swapped for each other, withdrawn or exchanged for anything outside the game. There are no prizes and no money to win."] },
    { h: "Who may play", p: ["You must be 13 or older. One account per person. Some features, such as bonus videos and personalised ads, are only for players who confirm they are 18 or older."] },
    { h: "Fair play", p: ["The server decides every match and auction. Do not use bots or scripts, exploit bugs, fake ad views, work with others to move purse between accounts, or create extra accounts for an advantage. We may reverse trades or rewards, remove items, or suspend or delete accounts that break these rules."] },
    { h: "Names", p: ["Club and league names must not pretend to be someone else, use real clubs, leagues or athletes, or be abusive. We may rename or remove them. Every player in the game is fictional."] },
    { h: "Trades and auctions", p: ["Completed bids and trades are final. A 5% purse fee applies to auction sales and to the purse part of trades. Rules and limits can change; we will say so in the app."] },
    { h: "Bonus videos", p: ["Bonus videos, when switched on, are optional and pay Coins or purse only for a finished video, within daily limits. Rewards gained by fake views or automation can be reversed and the account blocked from bonus videos. No ad appears during a live match decision."] },
    { h: "The service", p: ["Boundary is in development. We aim for steady service but do not promise it, and we may change or stop features. Free hosting can be slow or pause briefly."] },
    { h: "Deleting your account", p: ["You can delete your account at any time from Settings. The 14-day grace period and anonymisation in the Privacy Notice apply."] },
    { h: "Still to come", p: ["Limits of liability, governing law and where disputes are heard will be added after legal review, before launch."] },
  ],
};

export const COOKIES: LegalPage = {
  slug: "cookies",
  title: "Cookies and ads",
  intro: "What Boundary keeps on your device and how advertising works.",
  sections: [
    { h: "Cookies", p: ["Boundary does not set cookies for tracking or advertising, and uses no analytics scripts. Our sign-in provider and web host may use strictly necessary cookies or similar technology to keep the service secure."] },
    { h: "What is stored on your device", p: ["The app uses your browser's local storage, which you can clear at any time in your browser settings (you will be signed out):"], list: [
      "Your sign-in session, so you stay signed in.",
      "Your preferences: sound, reduce motion and larger text.",
      "Your email address, club name and whether you finished sign-up, so the app can show them straight away.",
      "A read-only copy of your own club data, so you can look at it while offline. It is removed when you sign out or another account signs in.",
      "For one browser tab only: that you ticked the age and terms box, until the server records it.",
      "The app's own files, so it opens quickly and works offline. No game data or sign-in tokens are kept there.",
    ] },
    { h: "Advertising", list: [
      "Bonus videos are switched off while Boundary is in development. No ad network is connected yet; it will be named here before launch.",
      "Bonus videos are optional. Nothing is shown during a live match decision, an auction bid, the toss or line-ups.",
      "Ads are non-personalised by default. Personalised ads need you to confirm you are 18 or older and turn them on in Settings, Privacy and ads. You can turn them off at any time.",
      "Players who have not confirmed they are 18 or older cannot watch bonus videos for rewards.",
      "An ad network may use its own cookies or device identifiers to show and measure an ad, including limiting how often you see it and detecting fraud. Their own privacy policy applies, and it will be linked here.",
      "Rewards are paid only after the ad network confirms a finished video to our server.",
    ] },
    { h: "Your choices", p: ["Settings, Privacy and ads shows what you agreed to and lets you change the personalised ads choice. Clearing your browser's site data removes everything stored on this device."] },
  ],
};

export const LEGAL_PAGES = { privacy: PRIVACY, terms: TERMS, cookies: COOKIES } as const;
