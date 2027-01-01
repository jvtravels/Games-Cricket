import { useEffect, useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api, type Auction, type MarketCriteria, type SavedSearch } from "../../../api/client";
import { useServer } from "../../../api/server";
import { AuctionRow } from "./AuctionRow";
import { KV, State, errMsg, lakh, useFetched, useServerClock } from "./shared";
import { Filters, SORTS, STATUSES, clean, countActive, describe } from "./Filters";

// Market: every filter and sort runs on the server, so paging stays correct and nothing is hidden client-side.
export function ServerMarket() {
  const wallet = useServer((s) => s.wallet);
  // Opened straight from a link, the purse may not be loaded yet: fetch it rather than show "…" forever.
  useEffect(() => { const s = useServer.getState(); if (!s.wallet && s.status !== "loading") void s.load(); }, []);
  const clock = useServerClock();
  const [crit, setCrit] = useState<MarketCriteria>({});
  const [panel, setPanel] = useState(false);
  const [more, setMore] = useState<Auction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [moreErr, setMoreErr] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const key = JSON.stringify(clean(crit));
  const page = useFetched(() => api.auctions({ ...clean(crit), limit: 20 }), [key], 5000, true,
    (r) => { if (r.items[0]) clock.sync(r.items[0].server_time); setCursor((c) => (more.length ? c : r.next_cursor)); });
  const mine = useFetched(() => api.myBids(), [], 10000);
  const saved = useFetched(() => api.savedSearches(), [], 30000);

  const apply = (c: MarketCriteria) => { setCrit(clean(c)); setMore([]); setCursor(null); setMoreErr(null); };
  const items = [...(page.data?.items ?? []), ...more.filter((m) => !page.data?.items.some((i) => i.id === m.id))];
  const openBids = (mine.data ?? []).filter((a) => a.my_state === "leading" || a.my_state === "outbid").length;
  const active = countActive(crit);
  const loadMore = async () => {
    if (!cursor) return;
    setBusy(true); setMoreErr(null);
    try { const r = await api.auctions({ ...clean(crit), cursor, limit: 20 }); setMore((m) => [...m, ...r.items]); setCursor(r.next_cursor); }
    catch (e) { setMoreErr(errMsg(e)); }
    finally { setBusy(false); }
  };
  const openSaved = (s: SavedSearch) => {
    apply(s.criteria as MarketCriteria);
    if (s.new_count > 0) api.searchSeen(s.id).then(() => void saved.reload()).catch(() => undefined);
  };
  const save = async () => {
    const name = (saving ?? "").trim();
    if (!name) { setSaveMsg({ tone: "err", text: "Give this search a name." }); return; }
    setBusy(true); setSaveMsg(null);
    try { await api.saveSearch(name, clean(crit)); setSaving(null); setSaveMsg({ tone: "ok", text: `Saved "${name}". New matches show a count here.` }); await saved.reload(); }
    catch (e) { setSaveMsg({ tone: "err", text: errMsg(e) }); }
    finally { setBusy(false); }
  };
  const remove = async (s: SavedSearch) => {
    try { await api.deleteSearch(s.id); await saved.reload(); } catch (e) { setSaveMsg({ tone: "err", text: errMsg(e) }); }
  };
  const now = clock.now();
  const status = crit.status ?? "all";
  const sort = crit.sort ?? "ending";
  const needs = page.data?.needs ?? null;
  const needLine = needs == null ? null : needs.length ? `Your squad is short of: ${needs.join(", ")}.` : "Your squad already covers every role.";

  return (
    <Phone active="Market" title="Market" sub={page.data ? `${items.length}${cursor ? "+" : ""} auction${items.length === 1 ? "" : "s"}${active ? " match your filters" : " live"}` : ""}>
      <div className="card" style={{ padding: "6px 14px" }}><KV k="Available purse" v={wallet ? lakh(wallet.purse_available) : "…"} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button type="button" className="btn s" onClick={() => navigate("s11")}>My bids{openBids ? ` (${openBids} open)` : ""}</button>
        <button type="button" className="btn s" onClick={() => navigate("watch")}>Watchlist</button>
        <button type="button" className="btn s" onClick={() => navigate("s13")}>My listings</button>
        <button type="button" className="btn s" onClick={() => navigate("s12")}>Sell a player</button>
        <button type="button" className="btn s" onClick={() => navigate("trends")}>Market trends</button>
        <button type="button" className="btn s" onClick={() => navigate("review")}>Transfer review</button>
      </div>

      {(saved.data?.length ?? 0) > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <div className="lbl">Saved searches</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {saved.data!.map((s) => (
              <span key={s.id} className="row" style={{ gap: 0 }}>
                <button type="button" className="btn s" style={{ minHeight: 44, padding: "0 12px", fontSize: 13, borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
                  aria-label={`${s.name}, ${s.match_count} live${s.new_count ? `, ${s.new_count} new since you last looked` : ""}`} onClick={() => openSaved(s)}>
                  {s.name}{s.new_count > 0 && <span className="chip num" style={{ height: 20, fontSize: 11, marginLeft: 6, background: "var(--pitch)", borderColor: "var(--pitch)", color: "#fff" }}>{s.new_count} new</span>}
                </button>
                <button type="button" className="btn s" aria-label={`Delete saved search ${s.name}`} style={{ minHeight: 44, width: 40, padding: 0, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderLeft: "1px dashed var(--line)", color: "var(--muted)" }} onClick={() => void remove(s)}>×</button>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="row" style={{ gap: 6, flexWrap: "wrap" }} role="group" aria-label="Show">
        {STATUSES.map(([v, l]) => <button type="button" key={v} className={status === v ? "btn p" : "btn s"} aria-pressed={status === v} style={{ minHeight: 44, padding: "0 12px", fontSize: 13 }} onClick={() => apply({ ...crit, status: v })}>{l}</button>)}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={active ? "btn p" : "btn s"} style={{ flex: 1, minHeight: 44 }} aria-expanded={panel} aria-controls="mkt-filters" onClick={() => setPanel((x) => !x)}>
          Filters{active ? ` (${active})` : ""}
        </button>
        <label className="row" style={{ flex: 1.3, gap: 6 }}>
          <span className="lbl">Sort</span>
          <select value={sort} onChange={(e) => apply({ ...crit, sort: e.target.value as MarketCriteria["sort"] })}
            style={{ flex: 1, minWidth: 0, minHeight: 44, background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 6, padding: "0 8px", font: "inherit", fontSize: 14 }}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      {panel && <Filters id="mkt-filters" value={crit} onApply={(c) => { apply({ ...c, status: crit.status, sort: crit.sort }); setPanel(false); }} onClose={() => setPanel(false)} />}

      {active > 0 && !panel && (
        <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>{describe(crit)}{needLine && ` ${needLine}`}</div>
          {saving === null ? (
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn s" style={{ flex: 1, minHeight: 44 }} onClick={() => { setSaving(""); setSaveMsg(null); }}>Save this search</button>
              <button type="button" className="btn g" style={{ minHeight: 44 }} onClick={() => apply({})}>Clear all</button>
            </div>
          ) : (
            <div className="row" style={{ gap: 8 }}>
              <input aria-label="Name for this search" maxLength={40} autoFocus value={saving} placeholder="For example: young spinners" onChange={(e) => setSaving(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !busy) void save(); if (e.key === "Escape") setSaving(null); }}
                style={{ flex: 1, minWidth: 0, minHeight: 44, background: "var(--paper)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 6, padding: "0 10px", font: "inherit", fontSize: 15 }} />
              <button type="button" className="btn p" style={{ minHeight: 44 }} disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button>
              <button type="button" className="btn g" style={{ minHeight: 44 }} onClick={() => setSaving(null)}>Cancel</button>
            </div>
          )}
        </div>
      )}
      {saveMsg && <div role={saveMsg.tone === "err" ? "alert" : "status"} style={{ fontSize: 13, color: saveMsg.tone === "err" ? "var(--ball-t)" : "var(--pitch-t)" }}>{saveMsg.text}</div>}

      {page.loading && !page.data && <div style={{ color: "var(--muted)" }}>Loading the market…</div>}
      {page.error && !page.data && <State tone="err" icon="clock" label="Couldn't load" title="The market didn't load">{page.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void page.reload()}>Try again</button></div></State>}
      {page.data && (
        <div role="list" aria-label="Auctions" style={{ display: "grid", gap: 12 }}>
          {items.map((a) => <div role="listitem" key={a.id}><AuctionRow a={a} now={now} onWatch={() => { if (status === "watched") void page.reload(); }} /></div>)}
          {items.length === 0 && (
            <div className="card" style={{ padding: 14, color: "var(--muted)", display: "grid", gap: 8 }}>
              {crit.fit && needs?.length === 0 ? "Your squad already covers every role, so \u201cFits my squad\u201d has nothing to show. Switch it off to see every player."
                : active || status !== "all" ? "No live auctions match this search. Widen a range or clear the filters." : "No live auctions right now. New players are listed regularly, check back soon."}
              {(active > 0 || status !== "all") && <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                {crit.fit && <button type="button" className="btn p" onClick={() => apply({ ...crit, fit: false })}>Switch off &ldquo;Fits my squad&rdquo;</button>}
                <button type="button" className="btn s" onClick={() => apply({})}>Clear filters</button>
              </div>}
            </div>
          )}
        </div>
      )}
      {page.error && page.data && <div role="alert" style={{ fontSize: 13, color: "var(--ball-t)" }}>{page.error} Showing the last loaded list.</div>}
      {cursor && <button type="button" className="btn s" style={{ width: "100%" }} disabled={busy} onClick={() => void loadMore()}>{busy ? "Loading…" : "Show more"}</button>}
      {moreErr && <div role="alert" style={{ fontSize: 13, color: "var(--ball-t)" }}>{moreErr}</div>}
    </Phone>
  );
}
