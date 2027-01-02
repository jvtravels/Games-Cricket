import { Canvas, Storyboard } from "tempo-sdk/canvas";
import { live } from "./LiveApp";
import Storyboard1 from "./Storyboard1";
import Storyboard2 from "./Storyboard2";
import Storyboard3 from "./Storyboard3";
import Storyboard4 from "./Storyboard4";
import Storyboard5 from "./Storyboard5";
import Storyboard6 from "./Storyboard6";
import Storyboard7 from "./Storyboard7";
import Storyboard8 from "./Storyboard8";
import Storyboard9 from "./Storyboard9";
import Storyboard10 from "./Storyboard10";
import Storyboard11 from "./Storyboard11";
import Storyboard12 from "./Storyboard12";
import Storyboard13 from "./Storyboard13";
import Storyboard14 from "./Storyboard14";
import Storyboard15 from "./Storyboard15";
import Storyboard16 from "./Storyboard16";
import Storyboard17 from "./Storyboard17";
import Storyboard18 from "./Storyboard18";
import Storyboard19 from "./Storyboard19";

import { S01Welcome, S03SetupClub, S04SetupSquad, S07Activity, S39ClubHistory, S47Settings, S48Support } from "./GroupStart";
import { S09AuctionDetail, S11MyBids, S12SellRelease, S13MyListings, S14Transfers, S16PlayerProfile, S17TrainPlayer } from "./GroupMarket";
import { S18Lineup, S19Order, S20Plan, S54Captain, S22Discover, S23Create, S24Invite } from "./GroupSquad";
import { S25Season, S26Calendar, S27Table, S28Bracket, S29Lobby, S30Toss, S32Bat, S33Bowl } from "./GroupLeague";
import {  } from "./GroupMatch";
import { S43Buy, S44Earn, S45Promotions, S46Claim, S49EconomyLab, S50Operations } from "./GroupEconomy";
import { S34Impact, S35Break, S36Scorecard, S55Queue, S37Result, S38Season, S41Wallet, S42Shop } from "./GroupMatch";
import { E01AuctionLastMinute, E02AuctionOutbid, E03AuctionSold, E04BidInsufficient, E05BidRosterFull, E06BidTimeout, E07LineupStale, E08LineupInvalid, E09HomeNoLeague, E10HomeNoFixture, E11OfflineSquad, E12MatchReconnecting, E13MissedDecision, E14TossWaiting, E15NoContest, E16TieSuperOver, E17SessionExpired, E18Maintenance, E19LargeText, E20DeleteAccount } from "./GroupStates";
import LabelS01 from "./LabelS01";
import LabelS09 from "./LabelS09";
import LabelS18 from "./LabelS18";
import LabelS25 from "./LabelS25";
import LabelS34 from "./LabelS34";
import LabelS43 from "./LabelS43";

export default function BoundaryWebAndAppCanvas() {
  return (
    <Canvas name="Boundary Web and App" backgroundColor="#232323">
      <Storyboard id="Playable" name="Playable prototype" component={Storyboard19} layout={{ x: -1200, y: 700 }} />
      <Storyboard id="StyleGuide" name="Style guide" component={Storyboard14} layout={{ x: 0, y: -251 }} />
      <Storyboard id="DeskLanding" name="Desktop: Landing" component={Storyboard1} layout={{ x: 0, y: 700 }} />
      <Storyboard id="DeskHome" name="Desktop: Home" component={Storyboard2} layout={{ x: 1540, y: 700 }} />
      <Storyboard id="DeskAuction" name="Desktop: Auction room" component={Storyboard3} layout={{ x: 3080, y: 700 }} />
      <Storyboard id="DeskSquad" name="Desktop: Squad and lineup" component={Storyboard4} layout={{ x: 0, y: 2000 }} />
      <Storyboard id="DeskLeague" name="Desktop: League and fee" component={Storyboard5} layout={{ x: 1540, y: 2000 }} />
      <Storyboard id="DeskMatch" name="Desktop: Live match" component={Storyboard6} layout={{ x: 3080, y: 2000 }} />
      <Storyboard id="MobHome" name="Mobile: Home" component={live("home")} layout={{ x: 0, y: 3200 }} />
      <Storyboard id="MobMarket" name="Mobile: Market" component={live("market")} layout={{ x: 470, y: 3200 }} />
      <Storyboard id="MobBid" name="Mobile: Bid" component={live("bid")} layout={{ x: 940, y: 3200 }} />
      <Storyboard id="MobSquad" name="Mobile: Squad" component={live("squad")} layout={{ x: 1410, y: 3200 }} />
      <Storyboard id="MobLeagues" name="Mobile: Leagues" component={live("leagues")} layout={{ x: 1880, y: 3200 }} />
      <Storyboard id="MobClub" name="Mobile: Club" component={live("club")} layout={{ x: 2350, y: 3200 }} />
      <Storyboard id="MobMatch" name="Mobile: Live match" component={live("live")} layout={{ x: 2820, y: 3200 }} />
      <Storyboard id="Visuals" name="Icons, illustration and 3D" component={Storyboard15} layout={{ x: 1092, y: -1111 }} />
      <Storyboard id="Objects3D" name="3D objects" component={Storyboard16} layout={{ x: 2400, y: -1111 }} />
      <Storyboard id="ElementsOne" name="Elements: type, buttons, inputs" component={Storyboard17} layout={{ x: 0, y: -2500 }} />
      <Storyboard id="ElementsTwo" name="Elements: cards, data, feedback" component={Storyboard18} layout={{ x: 1400, y: -2500 }} />
      <Storyboard id="S01" name="S01 Welcome" component={live("s01")} layout={{ x: 16, y: 4500 }} />
      <Storyboard id="S03" name="S03 Set up club" component={live("s03")} layout={{ x: 470, y: 4500 }} />
      <Storyboard id="S04" name="S04 Starting squad" component={live("s04")} layout={{ x: 940, y: 4500 }} />
      <Storyboard id="S07" name="S07 Activity (club log)" component={live("s07")} layout={{ x: 1410, y: 4500 }} />
      <Storyboard id="S39" name="S39 Club history" component={live("s39")} layout={{ x: 1880, y: 4500 }} />
      <Storyboard id="S47" name="S47 Settings" component={live("s47")} layout={{ x: 2350, y: 4500 }} />
      <Storyboard id="S48" name="S48 Support" component={live("s48")} layout={{ x: 2820, y: 4500 }} />
      <Storyboard id="Notifications" name="Notifications (standalone, opens from the bell)" component={live("notifications")} layout={{ x: 3290, y: 4500 }} />
      <Storyboard id="S09" name="S09 Auction detail (design only)" component={S09AuctionDetail} layout={{ x: 0, y: 5650 }} />
      <Storyboard id="S11" name="S11 My bids" component={live("s11")} layout={{ x: 470, y: 5650 }} />
      <Storyboard id="S12" name="S12 Sell or release" component={live("s12")} layout={{ x: 940, y: 5650 }} />
      <Storyboard id="S13" name="S13 My listings" component={live("s13")} layout={{ x: 1410, y: 5650 }} />
      <Storyboard id="S14" name="S14 Transfers" component={live("s14")} layout={{ x: 1880, y: 5650 }} />
      <Storyboard id="S16" name="S16 Player profile" component={live("s16")} layout={{ x: 2350, y: 5650 }} />
      <Storyboard id="S17" name="S17 Train player" component={live("s17")} layout={{ x: 2820, y: 5650 }} />
      <Storyboard id="S18" name="S18 Lineup" component={live("s18")} layout={{ x: 0, y: 6800 }} />
      <Storyboard id="S19" name="S19 Batting order" component={live("s19")} layout={{ x: 470, y: 6800 }} />
      <Storyboard id="S20" name="S20 Match plan" component={live("s20")} layout={{ x: 940, y: 6800 }} />
      <Storyboard id="S54" name="S54 Captaincy" component={live("s54")} layout={{ x: 1410, y: 6800 }} />
      <Storyboard id="S22" name="S22 Discover leagues" component={live("s22")} layout={{ x: 1880, y: 6800 }} />
      <Storyboard id="S23" name="S23 Create league" component={live("s23")} layout={{ x: 2350, y: 6800 }} />
      <Storyboard id="S24" name="S24 Invite clubs" component={live("s24")} layout={{ x: 2820, y: 6800 }} />
      <Storyboard id="S25" name="S25 Season" component={live("s25")} layout={{ x: 0, y: 7950 }} />
      <Storyboard id="S26" name="S26 Calendar" component={live("s26")} layout={{ x: 470, y: 7950 }} />
      <Storyboard id="S27" name="S27 Table" component={live("s27")} layout={{ x: 940, y: 7950 }} />
      <Storyboard id="S28" name="S28 Bracket" component={live("s28")} layout={{ x: 1410, y: 7950 }} />
      <Storyboard id="S29" name="S29 Fixture lobby" component={live("s29")} layout={{ x: 1880, y: 7950 }} />
      <Storyboard id="S30" name="S30 Toss" component={live("s30")} layout={{ x: 2350, y: 7950 }} />
      <Storyboard id="S32" name="S32 Batting plan" component={live("s32")} layout={{ x: 2820, y: 7950 }} />
      <Storyboard id="S33" name="S33 Bowling plan" component={live("s33")} layout={{ x: 3290, y: 7950 }} />
      <Storyboard id="S43" name="S43 Buy credits" component={live("s43")} layout={{ x: 0, y: 10250 }} />
      <Storyboard id="S44" name="S44 Earn Coins" component={live("s44")} layout={{ x: 470, y: 10250 }} />
      <Storyboard id="S45" name="S45 Offers" component={live("s45")} layout={{ x: 940, y: 10250 }} />
      <Storyboard id="S46" name="S46 Claim voucher" component={live("s46")} layout={{ x: 1410, y: 10250 }} />
      <Storyboard id="S49" name="S49 Staff economy lab" component={S49EconomyLab} layout={{ x: 1880, y: 10250 }} />
      <Storyboard id="S50" name="S50 Staff operations" component={S50Operations} layout={{ x: 3240, y: 10250 }} />
      <Storyboard id="S34" name="S34 Impact substitution" component={live("s34")} layout={{ x: 0, y: 9100 }} />
      <Storyboard id="S35" name="S35 Innings break" component={live("s35")} layout={{ x: 470, y: 9100 }} />
      <Storyboard id="S36" name="S36 Scorecard" component={live("s36")} layout={{ x: 940, y: 9100 }} />
      <Storyboard id="S55" name="S55 Queue next over" component={live("s55")} layout={{ x: 1410, y: 9100 }} />
      <Storyboard id="S37" name="S37 Fixture result" component={live("s37")} layout={{ x: 1880, y: 9100 }} />
      <Storyboard id="S38" name="S38 Season result" component={live("s38")} layout={{ x: 2350, y: 9100 }} />
      <Storyboard id="S41" name="S41 Wallet" component={live("s41")} layout={{ x: 2820, y: 9100 }} />
      <Storyboard id="S42" name="S42 Shop" component={live("s42")} layout={{ x: 3290, y: 9100 }} />
      <Storyboard id="E01" name="E01 Auction last minute (design only)" component={E01AuctionLastMinute} layout={{ x: 0, y: 11400 }} />
      <Storyboard id="E02" name="E02 Auction outbid (design only)" component={E02AuctionOutbid} layout={{ x: 470, y: 11400 }} />
      <Storyboard id="E03" name="E03 Auction sold, read-only (design only)" component={E03AuctionSold} layout={{ x: 940, y: 11400 }} />
      <Storyboard id="E04" name="E04 Bid rejected, not enough CR (design only)" component={E04BidInsufficient} layout={{ x: 1410, y: 11400 }} />
      <Storyboard id="E05" name="E05 Bid rejected, squad full (design only)" component={E05BidRosterFull} layout={{ x: 1880, y: 11400 }} />
      <Storyboard id="E06" name="E06 Bid timed out, retry safe (design only)" component={E06BidTimeout} layout={{ x: 2350, y: 11400 }} />
      <Storyboard id="E07" name="E07 Lineup stale, newer saved (design only)" component={E07LineupStale} layout={{ x: 2820, y: 11400 }} />
      <Storyboard id="E08" name="E08 Lineup invalid (design only)" component={E08LineupInvalid} layout={{ x: 3290, y: 11400 }} />
      <Storyboard id="E09" name="E09 Home with no league (design only)" component={E09HomeNoLeague} layout={{ x: 3760, y: 11400 }} />
      <Storyboard id="E10" name="E10 Home with no fixture (design only)" component={E10HomeNoFixture} layout={{ x: 4230, y: 11400 }} />
      <Storyboard id="E11" name="E11 Offline read-only squad (design only)" component={E11OfflineSquad} layout={{ x: 0, y: 12550 }} />
      <Storyboard id="E12" name="E12 Match reconnecting with a gap (design only)" component={E12MatchReconnecting} layout={{ x: 470, y: 12550 }} />
      <Storyboard id="E13" name="E13 Missed decision, saved policy (design only)" component={E13MissedDecision} layout={{ x: 940, y: 12550 }} />
      <Storyboard id="E14" name="E14 Toss, not your turn (design only)" component={E14TossWaiting} layout={{ x: 1410, y: 12550 }} />
      <Storyboard id="E15" name="E15 Fixture no-contest (design only)" component={E15NoContest} layout={{ x: 1880, y: 12550 }} />
      <Storyboard id="E16" name="E16 Fixture tie, super over (design only)" component={E16TieSuperOver} layout={{ x: 2350, y: 12550 }} />
      <Storyboard id="E17" name="E17 Session expired (design only)" component={E17SessionExpired} layout={{ x: 2820, y: 12550 }} />
      <Storyboard id="E18" name="E18 Maintenance or update (design only)" component={E18Maintenance} layout={{ x: 3290, y: 12550 }} />
      <Storyboard id="E19" name="E19 Home at 200% text (design only)" component={E19LargeText} layout={{ x: 3760, y: 12550 }} />
      <Storyboard id="E20" name="E20 Delete account (design only)" component={E20DeleteAccount} layout={{ x: 4230, y: 12550 }} />
      <Storyboard
        id="LabelS01"
        component={LabelS01}
        layout={{ x: -736, y: 4500 }}
      />
      <Storyboard
        id="LabelS09"
        component={LabelS09}
        layout={{ x: -736, y: 5650 }}
      />
      <Storyboard
        id="LabelS18"
        component={LabelS18}
        layout={{ x: -736, y: 6800 }}
      />
      <Storyboard
        id="LabelS25"
        component={LabelS25}
        layout={{ x: -736, y: 7950 }}
      />
      <Storyboard
        id="LabelS34"
        component={LabelS34}
        layout={{ x: -736, y: 9100 }}
      />
      <Storyboard
        id="LabelS43"
        component={LabelS43}
        layout={{ x: -736, y: 10250 }}
      />
    </Canvas>
  );
}
