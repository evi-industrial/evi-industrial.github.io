import { allocate } from './engine.ts';
import type { Inventory, Material, Requirement } from './engine.ts';
export type ProjectDemand = { id: string; materials: readonly Material[] };
export type ProjectAllocation = { id: string; rows: Requirement[] };
// Projects are supplied in explicit priority order. One station snapshot, one stock budget.
export function reserveProjects(projects: readonly ProjectDemand[], inventory: Inventory, stationId: string): ProjectAllocation[] {
  const ids = new Set<string>();
  const stock = {...inventory.quantities};
  return projects.map(p => {
    if (!p.id || ids.has(p.id)) throw new Error('Project IDs must be unique');
    ids.add(p.id);
    const rows = allocate(p.materials, {...inventory, quantities: stock}, stationId);
    for (const r of rows) if (r.available !== null) stock[r.id] = (stock[r.id] ?? 0) - r.available;
    return {id:p.id, rows};
  });
}
export type Snapshot = Inventory & { observedAt: number; scope: string };
export type InventoryDelta = { id: number; change: number };
// No inferred purchases: only comparable, complete, chronological observations.
export function observedChanges(before: Snapshot, after: Snapshot): InventoryDelta[] | null {
  if (before.status !== 'confirmed' || after.status !== 'confirmed' || !before.stationId || before.stationId !== after.stationId || !before.scope || before.scope !== after.scope || !Number.isFinite(before.observedAt) || !Number.isFinite(after.observedAt) || after.observedAt <= before.observedAt) return null;
  const ids = new Set([...Object.keys(before.quantities), ...Object.keys(after.quantities)].map(Number));
  return [...ids].sort((a,b)=>a-b).flatMap(id=>{
    const a=before.quantities[id]??0, b=after.quantities[id]??0;
    if (!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(a)||a<0||!Number.isSafeInteger(b)||b<0) throw new RangeError('Invalid inventory observation');
    return a===b?[]:[{id,change:b-a}];
  });
}
