import { useRef, type KeyboardEvent } from "react";

export type TabItem<K extends string = string> = { key: K; label: string; count?: number };

/* Equal-width text tabs: thin separators, a hairline baseline and one sliding cyan underline.
   No per-tab boxes, radius or italics. Counts are inline text, so tab widths never change. */
const CSS = `
.tabnav{position:relative;display:grid;border-bottom:1px solid #64899F;background:transparent}
.tabnav .tn{all:unset;box-sizing:border-box;position:relative;display:flex;align-items:center;justify-content:center;min-height:50px;padding:0 6px;cursor:pointer;text-align:center;
 font-family:"Inter","Inter Ext",ui-sans-serif,system-ui,sans-serif;font-weight:700;font-size:16px;line-height:1.2;letter-spacing:.1px;color:#E5EDF5;text-shadow:0 1px 2px rgba(0,0,0,.35);white-space:nowrap}
.tabnav .tn+.tn::before{content:"";position:absolute;left:0;top:50%;width:1px;height:20px;transform:translateY(-50%);background:#809EAF;opacity:.85}
.tabnav .tn[aria-selected="true"]{color:#08D5EC}
.tabnav .tn:hover:not([aria-selected="true"]){color:#fff}
.bp .tabnav .tn:focus-visible{outline:2px solid #08D5EC!important;outline-offset:-3px}
.tabnav .tnbar{position:absolute;left:0;bottom:-1px;height:4px;border-radius:0;pointer-events:none;transition:transform .2s ease;
 background:linear-gradient(180deg,#48E8F5 0%,#08D4EC 35%,#00C4DE 100%);
 box-shadow:inset 0 1px 0 rgba(190,255,255,.45),inset 0 -1px 0 rgba(0,112,146,.30),0 0 4px rgba(0,207,235,.12)}
@media (prefers-reduced-motion:reduce){.tabnav .tnbar{transition:none}}
html[data-rm] .tabnav .tnbar{transition:none}
`;

export function TabNav<K extends string>({ tabs, value, onChange, label }: { tabs: TabItem<K>[]; value: K; onChange: (k: K) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(0, tabs.findIndex((t) => t.key === value));
  const move = (e: KeyboardEvent, to: number) => { e.preventDefault(); const i = (to + tabs.length) % tabs.length; onChange(tabs[i].key); refs.current[i]?.focus(); };
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") move(e, at + 1);
    else if (e.key === "ArrowLeft") move(e, at - 1);
    else if (e.key === "Home") move(e, 0);
    else if (e.key === "End") move(e, tabs.length - 1);
  };
  return (
    <div role="tablist" aria-label={label} className="tabnav" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }} onKeyDown={key}>
      <style>{CSS}</style>
      {tabs.map((t, i) => (
        <button key={t.key} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" className="tn" aria-selected={t.key === value} tabIndex={t.key === value ? 0 : -1} onClick={() => onChange(t.key)}>
          {t.label}{t.count ? ` (${t.count})` : ""}
        </button>
      ))}
      <span aria-hidden className="tnbar" style={{ width: `${100 / tabs.length}%`, transform: `translateX(${at * 100}%)` }} />
    </div>
  );
}
