// Client-side bid arithmetic (display and sample mode only; the server decides every bid). Integer lakh.
// A repeat bid never lowers the private maximum you already set.
export const nextMax = (minNextBid: number, prevMax?: number) => Math.max(minNextBid, prevMax ?? 0);

// Your earlier reservation on this lot counts towards what you can afford; only the difference is newly reserved.
export const canAfford = (purse: number, reserved: number, max: number, prevMax?: number) => purse - reserved + (prevMax ?? 0) >= max;
