import type { ComponentType } from "react";
import { Canvas, Storyboard } from "tempo-sdk/canvas";
import { QueryProvider } from "@/query/provider";
import { hs1, hs2, hs3, hs4, hs5, hs6, hs7, hs8, ss1, ss2, ss3, ms1, ms2, hl, he, ho, hm, ml, me, mo, mm, sl, se, so, sm, ll, le, lo, lm, cl, ce, co, cm, lg1, lg2, lg3, ed1, ed2, ed3, ed4, ed5, ed6, mf1, mf2, mf3, mf4, mf5 } from "./states";
import ob1 from "./ob_Storyboard1";
import ob3 from "./ob_Storyboard3";
import ob4 from "./ob_Storyboard4";
import cs1 from "./Storyboard1";
import ob7 from "./ob_Storyboard7";
import cc22 from "./cc_Storyboard22";
import cs4 from "./Storyboard4";
import sp2 from "./sp_Storyboard2";
import sp3 from "./sp_Storyboard3";
import sp4 from "./sp_Storyboard4";
import sp5 from "./sp_Storyboard5";
import sp6 from "./sp_Storyboard6";
import cs18 from "./Storyboard18";
import cs2 from "./Storyboard2";
import ma2 from "./ma_Storyboard2";
import cs3 from "./Storyboard3";
import ma4 from "./ma_Storyboard4";
import cs8 from "./Storyboard8";
import cs12 from "./Storyboard12";
import ma6 from "./ma_Storyboard6";
import ma7 from "./ma_Storyboard7";
import cs22 from "./Storyboard22";
import cs6 from "./Storyboard6";
import ls2 from "./ls_Storyboard2";
import ls3 from "./ls_Storyboard3";
import ls4 from "./ls_Storyboard4";
import ls5 from "./ls_Storyboard5";
import ls6 from "./ls_Storyboard6";
import ls7 from "./ls_Storyboard7";
import ls8 from "./ls_Storyboard8";
import md1 from "./md_Storyboard1";
import md2 from "./md_Storyboard2";
import cs5 from "./Storyboard5";
import cs16 from "./Storyboard16";
import cs17 from "./Storyboard17";
import md6 from "./md_Storyboard6";
import cs19 from "./Storyboard19";
import cs20 from "./Storyboard20";
import md8 from "./md_Storyboard8";
import md9 from "./md_Storyboard9";
import md10 from "./md_Storyboard10";
import cc21 from "./cc_Storyboard21";
import cc24 from "./cc_Storyboard24";
import cc23 from "./cc_Storyboard23";
import cs7 from "./Storyboard7";
import NavMap from "./NavMap";
import cc3 from "./cc_Storyboard3";
import cc4 from "./cc_Storyboard4";
import cc5 from "./cc_Storyboard5";
import cc6 from "./cc_Storyboard6";
import cc13 from "./cc_Storyboard13";
import cc1 from "./cc_Storyboard1";
import cc14 from "./cc_Storyboard14";
import cc15 from "./cc_Storyboard15";
import cc16 from "./cc_Storyboard16";
import cc17 from "./cc_Storyboard17";
import cc7 from "./cc_Storyboard7";
import cc8 from "./cc_Storyboard8";
import cc9 from "./cc_Storyboard9";
import cc10 from "./cc_Storyboard10";
import cc25 from "./cc_Storyboard25";
import cc27 from "./cc_Storyboard27";
import cc11 from "./cc_Storyboard11";
import cc12 from "./cc_Storyboard12";

// One canvas, laid out as the player's journey (rows A to J, each row left to right).
// Screens read server state through TanStack Query, so every storyboard needs a provider.
const wrapped = new Map<ComponentType, ComponentType>();
const q = (C: ComponentType): ComponentType => {
  let W = wrapped.get(C);
  if (!W) { W = () => <QueryProvider><C /></QueryProvider>; wrapped.set(C, W); }
  return W;
};

export default function CoreScreens() {
  return (
    <Canvas name="core-screens" backgroundColor="#232323">
      <Storyboard id="map" name="0 Navigation map" component={NavMap} layout={{ x: -1700, y: 0 }} />
      <Storyboard id="ob1" name="A1 Welcome and sign-up" component={q(ob1)} layout={{ x: 0, y: 0 }} />
      <Storyboard id="ob3" name="A2 Create club" component={q(ob3)} layout={{ x: 450, y: 0 }} />
      <Storyboard id="ob4" name="A3 Optional: own squad" component={q(ob4)} layout={{ x: 900, y: 0 }} />
      <Storyboard id="ed1" name="A4 Sign-in: code expired" component={ed1} layout={{ x: 0, y: 1000 }} />
      <Storyboard id="ed2" name="A5 Sign-in: offline" component={ed2} layout={{ x: 450, y: 1000 }} />
      <Storyboard id="cs1" name="B1 Home" component={q(cs1)} layout={{ x: 0, y: 2300 }} />
      <Storyboard id="ob7" name="B2 Activity" component={q(ob7)} layout={{ x: 450, y: 2300 }} />
      <Storyboard id="cc22" name="B3 Notifications" component={q(cc22)} layout={{ x: 900, y: 2300 }} />
      <Storyboard id="hs1" name="B4 Home: new club, no league" component={hs1} layout={{ x: 0, y: 3300 }} />
      <Storyboard id="hs2" name="B5 Home: in league, lineup not saved" component={hs2} layout={{ x: 450, y: 3300 }} />
      <Storyboard id="hs3" name="B6 Home: lineup saved" component={hs3} layout={{ x: 900, y: 3300 }} />
      <Storyboard id="hs4" name="B7 Home: match in progress" component={hs4} layout={{ x: 1350, y: 3300 }} />
      <Storyboard id="hs5" name="B8 Home: match won" component={hs5} layout={{ x: 1800, y: 3300 }} />
      <Storyboard id="hs6" name="B9 Home: match lost" component={hs6} layout={{ x: 2250, y: 3300 }} />
      <Storyboard id="hs7" name="B10 Home: bids pending" component={hs7} layout={{ x: 2700, y: 3300 }} />
      <Storyboard id="hs8" name="B11 Home: low purse after auctions" component={hs8} layout={{ x: 3150, y: 3300 }} />
      <Storyboard id="ed3" name="B12 Home: back after weeks away" component={ed3} layout={{ x: 0, y: 4300 }} />
      <Storyboard id="ed4" name="B13 Activity: back after weeks away" component={ed4} layout={{ x: 450, y: 4300 }} />
      <Storyboard id="cs4" name="C1 Squad" component={q(cs4)} layout={{ x: 0, y: 5600 }} />
      <Storyboard id="sp2" name="C2 Player profile" component={q(sp2)} layout={{ x: 450, y: 5600 }} />
      <Storyboard id="sp3" name="C3 Train player" component={q(sp3)} layout={{ x: 900, y: 5600 }} />
      <Storyboard id="sp4" name="C4 Lineup" component={q(sp4)} layout={{ x: 1350, y: 5600 }} />
      <Storyboard id="sp5" name="C5 Batting order" component={q(sp5)} layout={{ x: 1800, y: 5600 }} />
      <Storyboard id="sp6" name="C6 Match plan" component={q(sp6)} layout={{ x: 2250, y: 5600 }} />
      <Storyboard id="cs18" name="C7 Captain and vice-captain" component={q(cs18)} layout={{ x: 2700, y: 5600 }} />
      <Storyboard id="ss1" name="C8 Squad: lineup not saved" component={ss1} layout={{ x: 0, y: 6600 }} />
      <Storyboard id="ss2" name="C9 Squad: lineup saved" component={ss2} layout={{ x: 450, y: 6600 }} />
      <Storyboard id="ss3" name="C10 Squad: with auction signings" component={ss3} layout={{ x: 900, y: 6600 }} />
      <Storyboard id="cs2" name="D1 Auction" component={q(cs2)} layout={{ x: 0, y: 7900 }} />
      <Storyboard id="ma2" name="D2 Auction detail" component={q(ma2)} layout={{ x: 450, y: 7900 }} />
      <Storyboard id="cs3" name="D3 Bid confirmation" component={q(cs3)} layout={{ x: 900, y: 7900 }} />
      <Storyboard id="ma4" name="D4 My bids" component={q(ma4)} layout={{ x: 1350, y: 7900 }} />
      <Storyboard id="cs8" name="D5 Sell player" component={q(cs8)} layout={{ x: 1800, y: 7900 }} />
      <Storyboard id="cs12" name="D6 Sell player (not tradable)" component={q(cs12)} layout={{ x: 2250, y: 7900 }} />
      <Storyboard id="ma6" name="D7 My listings" component={q(ma6)} layout={{ x: 2700, y: 7900 }} />
      <Storyboard id="ma7" name="D8 Transfers" component={q(ma7)} layout={{ x: 3150, y: 7900 }} />
      <Storyboard id="ms1" name="D9 Auction: no bids" component={ms1} layout={{ x: 0, y: 8900 }} />
      <Storyboard id="ms2" name="D10 Auction: bids placed" component={ms2} layout={{ x: 450, y: 8900 }} />
      <Storyboard id="cs22" name="E1 Rival club (read only)" component={q(cs22)} layout={{ x: 0, y: 10200 }} />
      <Storyboard id="cs6" name="F1 Leagues" component={q(cs6)} layout={{ x: 0, y: 11500 }} />
      <Storyboard id="ls2" name="F2 Find a league" component={q(ls2)} layout={{ x: 450, y: 11500 }} />
      <Storyboard id="ls3" name="F3 Create league" component={q(ls3)} layout={{ x: 900, y: 11500 }} />
      <Storyboard id="ls4" name="F4 Invite" component={q(ls4)} layout={{ x: 1350, y: 11500 }} />
      <Storyboard id="ls5" name="F5 Season home" component={q(ls5)} layout={{ x: 1800, y: 11500 }} />
      <Storyboard id="ls6" name="F6 Calendar" component={q(ls6)} layout={{ x: 2250, y: 11500 }} />
      <Storyboard id="ls7" name="F7 League standings" component={q(ls7)} layout={{ x: 2700, y: 11500 }} />
      <Storyboard id="ls8" name="F8 Playoffs" component={q(ls8)} layout={{ x: 3150, y: 11500 }} />
      <Storyboard id="lg1" name="F9 Leagues: not in a league" component={lg1} layout={{ x: 0, y: 12500 }} />
      <Storyboard id="lg2" name="F10 Leagues: in a league" component={lg2} layout={{ x: 450, y: 12500 }} />
      <Storyboard id="lg3" name="F11 Leagues: season complete" component={lg3} layout={{ x: 900, y: 12500 }} />
      <Storyboard id="md1" name="G1 Lobby" component={q(md1)} layout={{ x: 0, y: 13800 }} />
      <Storyboard id="md2" name="G2 Toss" component={q(md2)} layout={{ x: 450, y: 13800 }} />
      <Storyboard id="cs5" name="G3 Live match decision" component={q(cs5)} layout={{ x: 900, y: 13800 }} />
      <Storyboard id="cs16" name="G4 Live: queue next over" component={q(cs16)} layout={{ x: 1350, y: 13800 }} />
      <Storyboard id="cs17" name="G5 Live: Impact player" component={q(cs17)} layout={{ x: 1800, y: 13800 }} />
      <Storyboard id="md6" name="G8 Impact player" component={q(md6)} layout={{ x: 3150, y: 13800 }} />
      <Storyboard id="cs19" name="G10 Commentary (audio off)" component={q(cs19)} layout={{ x: 450, y: 14800 }} />
      <Storyboard id="cs20" name="G11 Commentary (audio on)" component={q(cs20)} layout={{ x: 900, y: 14800 }} />
      <Storyboard id="md8" name="G12 Scorecard" component={q(md8)} layout={{ x: 1350, y: 14800 }} />
      <Storyboard id="mf1" name="G13 Lobby: first match" component={mf1} layout={{ x: 0, y: 15800 }} />
      <Storyboard id="mf5" name="G14 Scorecard: after a loss" component={mf5} layout={{ x: 450, y: 15800 }} />
      <Storyboard id="md9" name="H1 Match result" component={q(md9)} layout={{ x: 0, y: 17100 }} />
      <Storyboard id="md10" name="H2 Season result" component={q(md10)} layout={{ x: 450, y: 17100 }} />
      <Storyboard id="cc21" name="H5 Missed match recap" component={q(cc21)} layout={{ x: 1800, y: 17100 }} />
      <Storyboard id="cc24" name="H6 Season recap" component={q(cc24)} layout={{ x: 2250, y: 17100 }} />
      <Storyboard id="cc23" name="H7 Spectate a friend" component={q(cc23)} layout={{ x: 2700, y: 17100 }} />
      <Storyboard id="mf2" name="H8 Result: first win" component={mf2} layout={{ x: 0, y: 18100 }} />
      <Storyboard id="mf3" name="H9 Result: later win" component={mf3} layout={{ x: 450, y: 18100 }} />
      <Storyboard id="mf4" name="H10 Result: loss" component={mf4} layout={{ x: 900, y: 18100 }} />
      <Storyboard id="cs7" name="I1 Club" component={q(cs7)} layout={{ x: 0, y: 19400 }} />
      <Storyboard id="cc3" name="I2 Wallet" component={q(cc3)} layout={{ x: 450, y: 19400 }} />
      <Storyboard id="cc4" name="I3 Shop" component={q(cc4)} layout={{ x: 900, y: 19400 }} />
      <Storyboard id="cc5" name="I4 Buy coins (off)" component={q(cc5)} layout={{ x: 1350, y: 19400 }} />
      <Storyboard id="cc6" name="I5 Earn coins" component={q(cc6)} layout={{ x: 1800, y: 19400 }} />
      <Storyboard id="cc13" name="I6 Earn purse" component={q(cc13)} layout={{ x: 2250, y: 19400 }} />
      <Storyboard id="cc1" name="I7 History" component={q(cc1)} layout={{ x: 2700, y: 19400 }} />
      <Storyboard id="cc14" name="I8 Friends" component={q(cc14)} layout={{ x: 3150, y: 19400 }} />
      <Storyboard id="cc15" name="I9 Friend club card" component={q(cc15)} layout={{ x: 0, y: 20400 }} />
      <Storyboard id="cc16" name="I10 Report or block" component={q(cc16)} layout={{ x: 450, y: 20400 }} />
      <Storyboard id="cc17" name="I11 Gift a cosmetic" component={q(cc17)} layout={{ x: 900, y: 20400 }} />
      <Storyboard id="cc7" name="I12 Promotions" component={q(cc7)} layout={{ x: 1350, y: 20400 }} />
      <Storyboard id="cc8" name="I13 Claim offer" component={q(cc8)} layout={{ x: 1800, y: 20400 }} />
      <Storyboard id="cc9" name="J1 Settings" component={q(cc9)} layout={{ x: 0, y: 21700 }} />
      <Storyboard id="cc10" name="J2 Support" component={q(cc10)} layout={{ x: 450, y: 21700 }} />
      <Storyboard id="cc25" name="J3 Offline state" component={q(cc25)} layout={{ x: 900, y: 21700 }} />
      <Storyboard id="cc27" name="J4 Delete account" component={q(cc27)} layout={{ x: 1350, y: 21700 }} />
      <Storyboard id="cc11" name="J5 Economy lab" component={q(cc11)} layout={{ x: 1800, y: 21700 }} />
      <Storyboard id="cc12" name="J6 Operations" component={q(cc12)} layout={{ x: 2250, y: 21700 }} />
      <Storyboard id="ed5" name="J7 Account suspended" component={ed5} layout={{ x: 0, y: 22700 }} />
      <Storyboard id="ed6" name="J8 Account under review" component={ed6} layout={{ x: 450, y: 22700 }} />
      <Storyboard id="hl" name="K1 Tab states: Home: Loading" component={hl} layout={{ x: 0, y: 24000 }} />
      <Storyboard id="he" name="K2 Tab states: Home: Error" component={he} layout={{ x: 450, y: 24000 }} />
      <Storyboard id="ho" name="K3 Tab states: Home: Offline" component={ho} layout={{ x: 900, y: 24000 }} />
      <Storyboard id="hm" name="K4 Tab states: Home: Empty" component={hm} layout={{ x: 1350, y: 24000 }} />
      <Storyboard id="ml" name="K5 Tab states: Auction: Loading" component={ml} layout={{ x: 0, y: 24900 }} />
      <Storyboard id="me" name="K6 Tab states: Auction: Error" component={me} layout={{ x: 450, y: 24900 }} />
      <Storyboard id="mo" name="K7 Tab states: Auction: Offline" component={mo} layout={{ x: 900, y: 24900 }} />
      <Storyboard id="mm" name="K8 Tab states: Auction: Empty" component={mm} layout={{ x: 1350, y: 24900 }} />
      <Storyboard id="sl" name="K9 Tab states: Squad: Loading" component={sl} layout={{ x: 0, y: 25800 }} />
      <Storyboard id="se" name="K10 Tab states: Squad: Error" component={se} layout={{ x: 450, y: 25800 }} />
      <Storyboard id="so" name="K11 Tab states: Squad: Offline" component={so} layout={{ x: 900, y: 25800 }} />
      <Storyboard id="sm" name="K12 Tab states: Squad: Empty" component={sm} layout={{ x: 1350, y: 25800 }} />
      <Storyboard id="ll" name="K13 Tab states: Leagues: Loading" component={ll} layout={{ x: 0, y: 26700 }} />
      <Storyboard id="le" name="K14 Tab states: Leagues: Error" component={le} layout={{ x: 450, y: 26700 }} />
      <Storyboard id="lo" name="K15 Tab states: Leagues: Offline" component={lo} layout={{ x: 900, y: 26700 }} />
      <Storyboard id="lm" name="K16 Tab states: Leagues: Empty" component={lm} layout={{ x: 1350, y: 26700 }} />
      <Storyboard id="cl" name="K17 Tab states: Club: Loading" component={cl} layout={{ x: 0, y: 27600 }} />
      <Storyboard id="ce" name="K18 Tab states: Club: Error" component={ce} layout={{ x: 450, y: 27600 }} />
      <Storyboard id="co" name="K19 Tab states: Club: Offline" component={co} layout={{ x: 900, y: 27600 }} />
      <Storyboard id="cm" name="K20 Tab states: Club: Empty" component={cm} layout={{ x: 1350, y: 27600 }} />
    </Canvas>
  );
}
