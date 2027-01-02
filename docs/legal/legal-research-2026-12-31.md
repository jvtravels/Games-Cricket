# Legal research for India launch (research and drafts, NOT legal advice)

Prepared 2026-12-31 from public sources. It is not a legal opinion, not a compliance certification, and does not replace sign-off by an Indian lawyer. Nothing here changes code or flags.

## Sources actually read
- PIB explainer on the Promotion and Regulation of Online Gaming Act, 2025 (passed 21 Aug 2025): https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/aug/doc2025821618101.pdf
- PIB explainer on the Digital Personal Data Protection Rules, 2025: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf
- Law-firm summaries found by search (secondary, not read in full): SCC Online key highlights (https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/), Legal500 and Bar and Bench commentary on the Gaming Act.

NOT read: the statutes and rules themselves. The India Code link redirected to a homepage, and the Rules PDF text is a government explainer, not the Gazette text. A lawyer must check the exact wording and commencement dates.

## 1. Online Gaming Act 2025: what it says about us
From the PIB explainer: the Act bans "online money games" completely, whether chance, skill or both, defined by financial stakes. Offering or facilitating one carries up to 3 years and a fine up to Rs 1 crore; advertising up to 2 years and Rs 50 lakh; banks and payment systems may not process such transactions. An Online Gaming Authority will register and categorise games and decide whether a game is a money game. The government will recognise and register "safe and age-appropriate" social games.

Fit with Boundary:
- No real money in, none out, no cash-outs, no prizes, no credit-to-coin conversion (CLAUDE.md). This is the main protection.
- RISK 1, virtual league joining fees. Amendment (a) allows them behind a default-off flag. A fee, even virtual, paid "in expectation of winning" is the shape the Act targets, and the Authority, not us, decides classification. Recommendation: keep this flag off for India until counsel gives a written view.
- RISK 2, purse and Coins must stay non-purchasable and non-redeemable. Paid credits, paid competitive advantage and cash-outs are already banned in CLAUDE.md; keep it that way. Cosmetic-only monetization (ADR 0005) needs a separate check before any payment exists.
- RISK 3, ads with rewards (rewarded ads grant Coins). Probably fine, but include in the counsel question list.
- Open: whether and when the Act is in force and what the registration rules for social games require. Not confirmed from a primary source.

## 2. DPDP Act and Rules 2025: what it says about us
From the PIB explainer: for a child, verifiable consent from a parent or guardian is required; penalties for children's obligations can reach Rs 200 crore. Secondary sources (SCC Online summary, not the Gazette) say Rules 1, 2 and 17 to 21 apply on publication, Rules 3, 5 to 16, 22 and 23 (including the children's consent rule) apply 18 months after publication, which points to about May 2027. The Act's definition of child is under 18 (from my knowledge of the Act, not confirmed in a source I read).

Fit with Boundary:
- BIG CONFLICT: the product currently sets MIN_AGE 13 ("Terms/13+" at sign-up). In India a 13 to 17 year old is a "child" under DPDP. Once the children's rules are in force, we would need verifiable parental consent for them, plus the Act's ban on tracking, behavioural monitoring and targeted advertising aimed at children (section 9, from the Act, not re-read).
- Options, founder and counsel to choose: (A) 18+ only in India at launch (simplest, lowest risk, shrinks the audience); (B) 13+ with a verifiable parental-consent flow (needs a design, a vendor or DigiLocker-style check, cost); (C) launch outside India first. Until decided, do not market to under 18s and keep rewarded ads off for minors.
- What we already do well: data export (/v1/me/export) and account deletion with a 14-day grace then anonymisation; no tokens, seeds or private maxima in logs; public profiles hide email and balances.
- Gaps to close before launch: a published privacy notice and a consent record at sign-up (drafts in this folder), a named grievance contact, a breach-response procedure, a retention schedule, processor list (Supabase, Render, any ad network), and cross-border transfer disclosure (data is in Singapore and Mumbai).

## 3. Other items to ask counsel (not researched)
- IT Rules intermediary duties for user-generated names and chat (we have a name blocklist; any reporting and takedown flow, grievance officer).
- Company entity, GST and TDS if any money ever flows (none today).
- Trademark check on "Boundary" and on team and player names (names are fictional by rule).
- Consumer Protection (E-Commerce) Rules once any purchase exists.
- App store policies (Play families and gambling policies) before a Play release; the web build is not a store release.

## 4. Decisions for the founder
1. Minimum age for India: 18+, 13+ with parental consent, or non-India first. Recommendation: 18+ for launch.
2. Keep league joining fees and any purchases off until counsel opines. Recommendation: yes.
3. Appoint a grievance contact and a company name for the drafts.
4. Instruct an Indian counsel (gaming and data protection) to review these drafts and answer section 3.
