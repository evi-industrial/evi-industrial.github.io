// Shared by both renderers; all overrides are explicit and plan-scoped.
export type Overrides = Record<number, string>;
export function parseISK(raw: string): bigint {
  const s = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw Error('Enter a nonnegative ISK price, up to 2 decimals.');
  const [whole, fraction = ''] = s.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}
export function exactISK(cents: bigint): string {
  const abs = cents < 0n ? -cents : cents;
  return (cents < 0n ? '-' : '') + abs / 100n + '.' + (abs % 100n).toString().padStart(2, '0');
}
export function resolvePrice(id: number, manual: Overrides, settings: Overrides, automatic: Overrides) {
  for (const [source, values] of [['manual', manual], ['settings', settings], ['automatic', automatic]] as const) {
    if (Object.hasOwn(values, id)) return { source, value: parseISK(values[id]) };
  }
  return { source: 'unknown' as const, value: null };
}
export function copyGesture(copy: () => void, edit?: () => void, delay = 320) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  return {
    click(detail: number) { if (!edit || detail === 0) { cancel(); copy(); } else if (detail === 1) { cancel(); timer = setTimeout(() => { timer = undefined; copy(); }, delay); } else cancel(); },
    doubleClick() { cancel(); edit?.(); },
    key(key: string) { if (key === 'F2' && edit) { cancel(); edit(); return true; } return false; },
    cancel,
  };
}
