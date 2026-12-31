// Boundary virtual rupee purse. Integer lakh (1 lakh = 100,000 in-game rupees; 100 lakh = 1 crore).
// VIRTUAL ONLY: earned in game, never purchased, no cash value, never convertible to or from real money.
export function formatInr(lakh: number): string {
  if (lakh >= 100) {
    const cr = lakh / 100;
    const txt = Number.isInteger(cr) ? String(cr) : cr.toFixed(2).replace(/0$/, '');
    return `₹${txt} Cr`;
  }
  return `₹${lakh} L`;
}

export function formatInrSpoken(lakh: number): string {
  if (lakh >= 100) {
    const cr = lakh / 100;
    return `${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/0$/, '')} crore rupees`;
  }
  return `${lakh} lakh rupees`;
}

// Minimum bid step in lakh, by current price (ADR 0003). Proposal, enforced server-side once built.
export function minIncrementLakh(priceLakh: number): number {
  if (priceLakh < 100) return 5;
  if (priceLakh < 500) return 10;
  return 25;
}

// Marketplace fee: 5% of the final price, whole lakh, at least 1 lakh. Burned from the game economy.
export function feeLakh(priceLakh: number): number {
  return Math.max(1, Math.round(priceLakh * 0.05));
}
