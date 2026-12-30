import { mission } from '../missions/catalog';

/**
 * What people send up to the lodge after you bring them home: it goes on the wall by the door, where you
 * pass it every morning. Read from the jobs already in the save, so an old patrol finds its wall full.
 */
export type KeepsakeId = 'drawing' | 'glove' | 'mug' | 'paw' | 'van' | 'scarf';

export const KEEPSAKES: { id: KeepsakeId; mission: string; name: string; line: string }[] = [
  { id: 'drawing', mission: 'intro', name: 'From Mia', line: 'Koda is the size of a bus in it.' },
  { id: 'glove', mission: 'skier', name: 'From Nils', line: 'The other glove. "He has already smelled this one."' },
  { id: 'mug', mission: 'supplies', name: 'From Greta', line: 'A mug from the Kettle. It is not a loan.' },
  { id: 'paw', mission: 'pepper', name: 'From Pepper', line: 'Signed in ink. Not willingly, by the look of it.' },
  { id: 'van', mission: 'drift', name: 'From the van driver', line: 'A postcard of the van. The right way up.' },
  { id: 'scarf', mission: 'longnight', name: 'From Greta', line: 'Her yellow scarf. "So you can always find me."' },
];

/** how many postcards the wall has room for */
export const CARDS_MAX = 8;

export interface Wall {
  things: KeepsakeId[];
  /** a postcard for every call answered, until the wall is full */
  cards: number;
}

export function wallOf(completed: Record<string, number>): Wall {
  const calls = Object.entries(completed).reduce((n, [id, k]) => n + (id.startsWith('call:') || (mission(id)?.dynamic && !KEEPSAKES.some((q) => q.mission === id)) ? k : 0), 0);
  return { things: KEEPSAKES.filter((k) => (completed[k.mission] ?? 0) > 0).map((k) => k.id), cards: Math.min(CARDS_MAX, calls) };
}

/** The newest thing on the wall that was not there before, if any. */
export function newOnWall(before: Wall, now: Wall): KeepsakeId | null {
  return KEEPSAKES.filter((k) => now.things.includes(k.id) && !before.things.includes(k.id)).pop()?.id ?? null;
}
