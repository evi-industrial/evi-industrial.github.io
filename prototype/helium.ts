import type { Recipe } from './engine.ts';
// Extracted from baseline catalog; cross-checked 2026-12-24 against EVE Ref type 4315.
export const helium: Recipe = {id: 4247, blueprintId: 4315, output: 40, materials: [
  {id: 9848, name: 'Robotics', quantity: 1},
  {id: 44, name: 'Enriched Uranium', quantity: 4},
  {id: 3689, name: 'Mechanical Parts', quantity: 4},
  {id: 9832, name: 'Coolant', quantity: 9},
  {id: 16275, name: 'Strontium Clathrates', quantity: 20},
  {id: 3683, name: 'Oxygen', quantity: 22},
  {id: 16272, name: 'Heavy Water', quantity: 170},
  {id: 16273, name: 'Liquid Ozone', quantity: 350},
  {id: 16274, name: 'Helium Isotopes', quantity: 450},
]};
