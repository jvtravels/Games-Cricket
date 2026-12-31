import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { shopApi, type ShopItem } from "../../api/shop";
import { useServer } from "../../api/server";

/** Cosmetic store, paid in Coins. Hidden while the server flag is off (the call 404s). */
export function ShopCard() {
  const [items, setItems] = useState<ShopItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const reload = async () => { try { setItems((await shopApi.items()).items); } catch { setItems(null); } };
  useEffect(() => { let on = true; shopApi.items().then((r) => { if (on) setItems(r.items); }, () => { if (on) setItems(null); }); return () => { on = false; }; }, []);
  if (!items) return null;

  const act = async (it: ShopItem) => {
    setBusy(it.sku); setNote(null);
    try {
      if (it.owned) await shopApi.equip(it.sku); else await shopApi.buy(it.sku);
      if (!it.owned) await useServer.getState().refreshHome();
      setNote(it.owned ? `${it.name} equipped.` : `${it.name} is yours.`);
    } catch (e) { setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again."); }
    finally { setBusy(null); await reload(); }
  };

  return (
    <section className="card" aria-label="Cosmetic store" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="lbl">Cosmetic store</div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>Paid in Coins. Looks only: no rating, no tactics, no advantage.</div>
      {items.map((it) => (
        <div key={it.sku} className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: 14 }}>{it.name}{it.equipped ? " (equipped)" : ""}</span>
          <button type="button" className="btn s" style={{ minHeight: 44 }} disabled={busy !== null || it.equipped} onClick={() => void act(it)}>
            {it.equipped ? "Equipped" : it.owned ? "Equip" : `${it.price_coins} Coins`}
          </button>
        </div>
      ))}
      {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
    </section>
  );
}
