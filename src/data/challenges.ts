import { seededRandom } from '../engines/utils';
import { getToy } from './toys';

export interface DailyChallenge {
  id: string;
  emoji: string;
  title: string;
  detail: string;
  toyId: string;
}

const TEMPLATES: Omit<DailyChallenge, 'id'>[] = [
  { emoji: '🫧', title: 'Pop 100 bubbles', detail: 'Clear a whole sheet of bubble wrap.', toyId: 'bubble-wrap' },
  { emoji: '🌈', title: 'Sort the gradient', detail: 'Restore a perfect color gradient.', toyId: 'gradient-sort' },
  { emoji: '🔮', title: 'Build a marble run', detail: 'Draw at least five ramps and release the marbles.', toyId: 'marble-run' },
  { emoji: '🗿', title: 'Balance seven stones', detail: 'Stack a pebble tower seven stones tall.', toyId: 'pebble-stacking' },
  { emoji: '🧼', title: 'Clean an entire rug', detail: 'Soap, scrub and rinse until the pattern shines.', toyId: 'rug-cleaning' },
  { emoji: '🁢', title: 'Build a 50-domino chain', detail: 'Place 50 dominoes and topple them all.', toyId: 'domino-builder' },
  { emoji: '🎨', title: 'Make a three-color swirl', detail: 'Drop three ink colors and stir them together.', toyId: 'ink-water' },
  { emoji: '🚿', title: 'Pressure-wash the wall', detail: 'Blast away every patch of grime.', toyId: 'pressure-wash' },
  { emoji: '🍫', title: 'Snap every square', detail: 'Break a chocolate bar into all its pieces.', toyId: 'chocolate-snap' },
  { emoji: '🌸', title: 'Bloom three flowers', detail: 'Bring three flowers into full bloom.', toyId: 'flower-bloom' },
  { emoji: '🪙', title: 'Stack ten coins', detail: 'Build a coin tower ten high without toppling.', toyId: 'coin-stacker' },
  { emoji: '🔐', title: 'Crack the safe', detail: 'Feel out the combination and open the safe.', toyId: 'combo-safe' },
  { emoji: '🌱', title: 'Mow the whole lawn', detail: 'Cut every blade of overgrown grass.', toyId: 'grass-mowing' },
  { emoji: '🪨', title: 'Skip a stone five times', detail: 'Get five or more skips in one throw.', toyId: 'rock-skipping' },
];

export function dailyChallenge(date = new Date()): DailyChallenge {
  const day = date.getFullYear() * 1000 + date.getMonth() * 50 + date.getDate();
  const rnd = seededRandom(day * 7919);
  const tpl = TEMPLATES[Math.floor(rnd() * TEMPLATES.length)];
  const id = `challenge-${date.toISOString().slice(0, 10)}`;
  // Guard against registry drift.
  const toyId = getToy(tpl.toyId) ? tpl.toyId : 'bubble-wrap';
  return { ...tpl, id, toyId };
}
