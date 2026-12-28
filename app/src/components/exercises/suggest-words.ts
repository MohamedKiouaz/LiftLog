/** Makers of gym machines and the names of their ranges, which people put in the names of exercises. */
const equipmentNames = [
  'Technogym',
  'Hammer Strength',
  'Life Fitness',
  'Matrix',
  'Panatta',
  'Gym80',
  'Pure Kraft',
  'Precor',
  'Cybex',
  'Nautilus',
  'Hoist',
  'Atlantis',
  'Arsenal Strength',
  'Prime',
  'Newtech',
  'Eleiko',
  'Rogue',
  'Watson',
  'Star Trac',
  'Booty Builder',
  'BH Fitness',
  'Body-Solid',
  'Gymleco',
  'Keiser',
  'Concept2',
  'Pure Strength',
  'Biostrength',
  'Iso-Lateral',
  'Plate Loaded',
];

const nameStart = '';
const smallWord = /^(a|an|and|for|from|in|of|off|on|the|to|with)$/i;

export interface Vocabulary {
  /** How each word is written and how much it is used, by its normalized form. */
  words: Map<string, { text: string; weight: number }>;
  /** How often each word comes after another, by their normalized forms. */
  followers: Map<string, Map<string, number>>;
}

const normalize = (word: string) =>
  word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const wordsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((x) => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((x) => x.length > 1 && !smallWord.test(x));

/** Words of the exercises that were performed count for more than any word of the others. */
export function buildVocabulary(names: string[], performed: { name: string; count: number }[]): Vocabulary {
  const vocabulary: Vocabulary = { words: new Map(), followers: new Map() };
  const add = (name: string, weight: number) => {
    let previous = nameStart;
    for (const text of wordsOf(name)) {
      const key = normalize(text);
      const word = vocabulary.words.get(key);
      vocabulary.words.set(key, { text: word?.text ?? text, weight: (word?.weight ?? 0) + weight });
      const followers = vocabulary.followers.get(previous) ?? new Map<string, number>();
      vocabulary.followers.set(previous, followers.set(key, (followers.get(key) ?? 0) + weight));
      previous = key;
    }
  };
  [...names, ...equipmentNames].forEach((name) => add(name, 1));
  performed.forEach(({ name, count }) => add(name, 1000 * count));
  return vocabulary;
}

/** The words that could end the one being typed, or come next when the text ends with a space. Best first. */
export function suggestWords(text: string, { words, followers }: Vocabulary, limit = 3): string[] {
  const typed = text.split(/\s+/).map(normalize);
  const prefix = typed.pop()!;
  const following = followers.get(typed.at(-1) ?? nameStart) ?? followers.get(nameStart);
  const candidates = prefix
    ? [...words.keys()].filter((x) => x.startsWith(prefix) && x !== prefix)
    : [...(following?.keys() ?? [])];
  const rank = (key: string) => following?.get(key) ?? 0;
  const weight = (key: string) => words.get(key)!.weight;
  return candidates
    .filter((x) => !typed.includes(x))
    .sort((a, b) => rank(b) - rank(a) || weight(b) - weight(a))
    .slice(0, limit)
    .map((x) => words.get(x)!.text);
}

export function completeWord(text: string, word: string): string {
  return `${text.replace(/\S+$/, '')}${word} `;
}
