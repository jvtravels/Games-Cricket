// @ts-nocheck (run by Node's built-in runner, not part of the app type-check)
// Pure-logic checks for prototype rules. Run: node --experimental-strip-types --test tests/logic.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { feeLakh, formatInr, formatInrSpoken, minIncrementLakh } from '../src/lib/money.ts';
import { blockReason, DRAFT, evaluate, kindOf, STARTER_POOL, SUGGESTED } from '../src/lib/starterDraft.ts';

test('formatInr', () => {
  assert.equal(formatInr(875), '₹8.75 Cr');
  assert.equal(formatInr(850), '₹8.5 Cr');
  assert.equal(formatInr(100), '₹1 Cr');
  assert.equal(formatInr(99), '₹99 L');
  assert.equal(formatInr(1005), '₹10.05 Cr');
  assert.equal(formatInr(4000), '₹40 Cr');
});
test('formatInr rejects nothing: fractional and negative lakh', () => {
  assert.equal(formatInr(-5), '₹-5 L'); // documents current behaviour
  assert.match(formatInr(99.5), /^₹99\.5 L$/);
});
test('formatInrSpoken', () => assert.equal(formatInrSpoken(875), '8.75 crore rupees'));
test('minIncrement tiers and boundaries', () => {
  assert.deepEqual([99, 100, 499, 500].map(minIncrementLakh), [5, 10, 10, 25]);
});
test('fee: 5%, min 1 lakh, whole lakh', () => {
  assert.equal(feeLakh(1000), 50);
  assert.equal(feeLakh(10), 1);
  assert.equal(feeLakh(1), 1); // fee equals 100% of price
  assert.equal(feeLakh(30), 2); // 1.5 rounds up
  assert.equal(feeLakh(10), Math.round(10 * 0.05) || 1);
});
test('fee never exceeds price', () => { for (const p of [1, 2, 5, 10, 20, 50]) assert.ok(feeLakh(p) <= p, `price ${p}`); });
test('pool: unique ids and names, sane prices', () => {
  assert.equal(new Set(STARTER_POOL.map((p) => p.id)).size, STARTER_POOL.length);
  assert.equal(new Set(STARTER_POOL.map((p) => p.name)).size, STARTER_POOL.length);
  for (const p of STARTER_POOL) assert.ok(Number.isInteger(p.price) && p.price > 0);
});
test('kindOf', () => {
  assert.equal(kindOf('Opening bat'), 'bat');
  assert.equal(kindOf('Keeper-bat'), 'keep');
  assert.equal(kindOf('All-rounder'), 'all');
  assert.equal(kindOf('Pace bowler'), 'bowl');
  assert.equal(kindOf('Spinner'), 'bowl');
});
test('SUGGESTED squad is valid', () => {
  const e = evaluate(SUGGESTED);
  assert.deepEqual(e.checks.filter((c) => !c.ok), []);
  assert.ok(e.left >= 0);
});
test('duplicate ids are not double counted', () => {
  const e1 = evaluate(['s01']);
  const e2 = evaluate(['s01', 's01']);
  assert.equal(e2.spent, e1.spent, 'duplicate id should not be charged twice');
});
test('blockReason: elite cap, purse, full', () => {
  assert.match(blockReason(['s01', 's02'], STARTER_POOL.find((p) => p.id === 's03')!) ?? '', /Elite/);
  assert.equal(blockReason([], STARTER_POOL[0]), undefined);
  const full = STARTER_POOL.slice(12, 12 + DRAFT.max).map((p) => p.id);
  assert.match(blockReason(full, STARTER_POOL[0]) ?? '', /full/);
});
test('cheapest legal squad fits purse (draft is solvable)', () => {
  const cheap = [...STARTER_POOL].sort((a, b) => a.price - b.price).slice(0, DRAFT.min).reduce((s, p) => s + p.price, 0);
  assert.ok(cheap <= DRAFT.purse);
});
test('every pool player can be signed alone without a block', () => {
  for (const p of STARTER_POOL) assert.equal(blockReason([], p), undefined, p.id);
});
import { canAfford, nextMax } from '../src/lib/bids.ts';
test('bids: repeat bid never lowers your maximum', () => {
  assert.equal(nextMax(875), 875);
  assert.equal(nextMax(875, 900), 900);
  assert.equal(nextMax(875, 800), 875);
});
test('bids: earlier reservation counts towards affordability', () => {
  assert.equal(canAfford(1000, 900, 950, 900), true); // free 100 + own 900 >= 950
  assert.equal(canAfford(1000, 900, 950), false);
  assert.equal(canAfford(1000, 0, 1001), false);
  assert.equal(canAfford(1000, 0, 1000), true);
});
