import type { ComponentType } from "react";
import { ServerMarket } from "./Market";
import { ServerBid } from "./Bid";
import { ServerMyBids } from "./MyBids";
import { ServerSell } from "./Sell";
import { ServerListings } from "./Listings";
import { ServerWatchlist } from "./Watchlist";
import { ServerCompare } from "./Compare";
import { ServerTrends } from "./Trends";
import { ServerTransferReview } from "./Review";

export const SERVER_MARKET: Record<string, ComponentType> = { market: ServerMarket, bid: ServerBid, s09: ServerBid, s11: ServerMyBids, s12: ServerSell, s13: ServerListings, watch: ServerWatchlist, compare: ServerCompare, trends: ServerTrends, review: ServerTransferReview };
