import { router } from "expo-router";
import { Phone } from "../../ui/kit";
import { BackBtn } from "../server/market/shared";
import { DRAFT_NOTE, LEGAL_DATE, LEGAL_PAGES, LEGAL_VERSION, type LegalPage } from "../../legal/content";

const NAMES = { privacy: "Privacy Notice", terms: "Terms of Play", cookies: "Cookies and ads" } as const;

/** /privacy, /terms and /cookies. Public: readable before sign-in (the sign-up tick links here) and offline once
 *  the app is cached. Plain text from legal/content.ts. */
export function LegalScreen({ page }: { page: LegalPage }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace("/" as never));
  return (
    // No title prop: a public page must not show the club header or wallet, so the heading is drawn here.
    <Phone active="" noTabs wideMax={720}>
      <BackBtn label="Boundary" onClick={back} />
      <div>
        <h1 className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, margin: 0 }}>{page.title}</h1>
        <div className="num" style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>Version {LEGAL_VERSION} · {LEGAL_DATE}</div>
      </div>
      <div role="note" className="card" style={{ padding: 12, fontSize: 13, lineHeight: 1.5, borderStyle: "dashed" }}>{DRAFT_NOTE}</div>
      <p style={{ fontSize: 15, margin: 0, color: "var(--muted)" }}>{page.intro}</p>
      {page.sections.map((s) => (
        <section key={s.h} aria-label={s.h} style={{ display: "grid", gap: 6 }}>
          <h2 className="serif" style={{ fontSize: 20, margin: "6px 0 0" }}>{s.h}</h2>
          {s.p?.map((t) => <p key={t} style={{ fontSize: 15, lineHeight: 1.55, margin: 0 }}>{t}</p>)}
          {s.list && <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, fontSize: 15, lineHeight: 1.5 }}>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
        </section>
      ))}
      <nav aria-label="Other legal pages" className="row" style={{ gap: 16, flexWrap: "wrap", borderTop: "1px dashed var(--seam)", paddingTop: 12 }}>
        {(Object.keys(LEGAL_PAGES) as (keyof typeof LEGAL_PAGES)[]).filter((k) => k !== page.slug).map((k) => (
          <a key={k} href={`/${k}`} onClick={(e) => { e.preventDefault(); router.push(`/${k}` as never); }} style={{ color: "var(--pitch-t)", fontWeight: 700, fontSize: 15, minHeight: 44, display: "inline-flex", alignItems: "center" }}>{NAMES[k]}</a>
        ))}
      </nav>
    </Phone>
  );
}
