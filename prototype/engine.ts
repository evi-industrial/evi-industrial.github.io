// Isolated vertical slice. No DOM, network, React or persistent state.
export type Material = { id: number; name: string; quantity: number };
export type Recipe = { id: number; blueprintId: number; output: number; materials: readonly Material[] };
export type Inventory = { status: 'confirmed' | 'stale' | 'unknown'; stationId: string; quantities: Readonly<Record<number, number>> };
export type Requirement = Material & { available: number | null; remaining: number | null };
const integer = (n: number) => { if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Invalid quantity'); return n; };
const nonnegative = (n: bigint) => { if (n < 0n) throw new RangeError('Negative money'); return n; };
const safeNumber = (n: bigint) => integer(Number(n));
export function requirements(recipe: Recipe, runs: number, me: number): Material[] {
  integer(runs); integer(me); if (!runs || me > 10) throw new RangeError('Invalid runs or ME');
  // ME-only slice: no facility/rig bonuses. Round per job, minimum one per run.
  return recipe.materials.map(m => ({...m, quantity: Math.max(runs, safeNumber((BigInt(integer(m.quantity)) * BigInt(runs) * BigInt(100 - me) + 99n) / 100n))}));
}
export function allocate(rows: readonly Material[], inventory: Inventory, selectedStation: string): Requirement[] {
  const grouped = new Map<number, Material>();
  for (const row of rows) {
    integer(row.quantity); integer(row.id); const previous = grouped.get(row.id);
    if (previous && previous.name !== row.name) throw new Error('Conflicting type name');
    grouped.set(row.id, {...row, quantity: integer((previous?.quantity ?? 0) + row.quantity)});
  }
  const known = inventory.status === 'confirmed' && !!selectedStation && inventory.stationId === selectedStation;
  return [...grouped.values()].map(row => {
    const available = known ? Math.min(row.quantity, integer(inventory.quantities[row.id] ?? 0)) : null;
    return {...row, available, remaining: available === null ? null : row.quantity - available};
  });
}
export function shoppingCopy(rows: readonly Requirement[]): string | null {
  if (rows.some(r => r.remaining === null)) return null;
  return rows.filter(r => r.remaining! > 0).map(r => r.name + ' ' + r.remaining).join('\n');
}
export type SaleChannel = 'instant-market' | 'market-order' | 'private-contract' | 'direct';
// All monetary inputs/outputs are integer hundredths of ISK (bigint).
export function saleLedger(gross: bigint, channel: SaleChannel, taxBps: number, brokerBps: number, contractFee: bigint) {
  nonnegative(gross); nonnegative(contractFee); integer(taxBps); integer(brokerBps);
  if (taxBps > 10000 || brokerBps > 10000) throw new RangeError('Invalid rate');
  const rate = (bps: number) => (gross * BigInt(bps) + 5000n) / 10000n;
  const market = channel === 'instant-market' || channel === 'market-order';
  const tax = market ? rate(taxBps) : 0n;
  const rawBroker = channel === 'market-order' ? rate(brokerBps) : 0n;
  const broker = channel === 'market-order' && gross > 0n && brokerBps > 0 ? (rawBroker < 10000n ? 10000n : rawBroker) : 0n;
  const contract = channel === 'private-contract' ? contractFee : 0n;
  return {gross, tax, broker, contract, net: gross - tax - broker - contract};
}
export function projectLedger(rows: readonly Requirement[], unitBuy: Readonly<Record<number, bigint>>, installation: bigint, netRevenue: bigint) {
  nonnegative(installation);
  let pending = 0n, owned = 0n;
  for (const r of rows) {
    if (r.available === null || r.remaining === null) return null;
    const quote = unitBuy[r.id]; if (r.quantity > 0 && quote === undefined) return null;
    const price = nonnegative(quote ?? 0n);
    pending += BigInt(r.remaining) * price; owned += BigInt(r.available) * price;
  }
  const cashNeeded = pending + installation, economicCost = cashNeeded + owned;
  const economicProfit = netRevenue - economicCost;
  return {pending, owned, installation, cashNeeded, economicCost, economicProfit, futureNetCash: netRevenue - cashNeeded,
    roiBps: economicCost === 0n ? null : economicProfit * 10000n / economicCost};
}
