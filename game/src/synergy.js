// Tools, tags and synergies — the draftable upgrades. Every tool carries a tag
// (HEAT / CHAIN / HARMONY / GUARD); holding both halves of a synergy pair
// changes a real number in the model — the draft card prints the pair and
// the exact effect before you pick.

export const TOOLS = [
  { id: 'longerChain', name: 'LONGER CHAIN', tag: 'CHAIN', desc: 'Chain +18px. Higher peak speed, harder control — bigger strikes.' },
  { id: 'feltBrake', name: 'FELT BRAKE', tag: 'HARMONY', desc: 'Brake bites harder and the perfect-phase window widens 20%.' },
  { id: 'brassHeart', name: 'BRASS HEART', tag: 'GUARD', desc: '+1 bell life, up to 5. Forgives one more crack.' },
  { id: 'wideBell', name: 'WIDE BELL', tag: 'HARMONY', desc: 'Bell strike radius +8px. Base score −10%.' },
  { id: 'hotHands', name: 'HOT HANDS', tag: 'HEAT', desc: 'Hard hits score ×1.9 — but heat climbs 20% faster.' },
  { id: 'coolant', name: 'COOLANT BELLOWS', tag: 'HEAT', desc: 'Cooling +2/s. Heat stops being the boss.' },
];

export const SYNERGIES = [
  { a: 'feltBrake', b: 'hotHands', name: 'STEADY FURNACE', effect: 'Perfect window +40% (phase ≥0.75)' },
  { a: 'longerChain', b: 'feltBrake', name: 'LONG RESONANCE', effect: 'Chain window +0.6s' },
  { a: 'hotHands', b: 'coolant', name: 'WIDE GOLD', effect: 'Gold vent zone 50% wider' },
  { a: 'wideBell', b: 'longerChain', name: 'NEAR MISS', effect: 'Graze radius +10px' },
  { a: 'brassHeart', b: 'coolant', name: 'COOL HEART', effect: 'Crack resets heat to 40, not 55' },
];

export function activeSynergies(tools) {
  return SYNERGIES.filter((s) => tools[s.a] && tools[s.b]);
}

/** The synergy a draft candidate would complete with the held tools, if any. */
export function synergyFor(tool, tools) {
  const syn = SYNERGIES.find((s) =>
    (s.a === tool.id && tools[s.b]) || (s.b === tool.id && tools[s.a]));
  if (!syn) return null;
  const partner = TOOLS.find((t) => t.id === (syn.a === tool.id ? syn.b : syn.a));
  return { ...syn, partnerName: partner ? partner.name : '' };
}

/** Effective model numbers after tools + synergies. Recomputed on every pick. */
export function computeMods(tools) {
  const syn = activeSynergies(tools).map((s) => s.name);
  return {
    synergies: syn,
    perfectNeed: syn.includes('STEADY FURNACE') ? 0.75 : 0.85,
    chainWindow: 2.2 + (syn.includes('LONG RESONANCE') ? 0.6 : 0),
    ventGoldHalf: syn.includes('WIDE GOLD') ? 0.12 : 0.08,
    grazeRadius: 18 + (syn.includes('NEAR MISS') ? 10 : 0),
    crackResetHeat: syn.includes('COOL HEART') ? 40 : 55,
  };
}
