// Asset manifest + loader. Every sprite is AI-generated gouache art from one
// style target (foundry diorama), chroma-matted and QA'd; text stays code-native.

export const assetManifest = [
  { key: 'bg', src: './assets/bg-foundry.png', role: 'foundry backdrop' },
  { key: 'bellmother', src: './assets/bellmother.png', role: 'boss bell' },
  { key: 'bell', src: './assets/bell.png', role: 'casting bells (3 sizes)' },
  { key: 'clapper', src: './assets/clapper.png', role: 'player pendulum weight' },
  { key: 'sump', src: './assets/soot-sump.png', role: 'soot: dampens resonance' },
  { key: 'skitter', src: './assets/soot-skitter.png', role: 'soot: steals chain time' },
  { key: 'moth', src: './assets/soot-moth.png', role: 'soot: hides target notes' },
  { key: 'wisp', src: './assets/soot-wisp.png', role: 'soot: heats the vent' },
  { key: 'bellows', src: './assets/bellows.png', role: 'cooling pickup' },
];

export async function loadAssets() {
  const images = {};
  await Promise.all(assetManifest.map(async (entry) => {
    const img = new Image();
    img.src = entry.src;
    await img.decode();
    images[entry.key] = img;
  }));
  return images;
}
