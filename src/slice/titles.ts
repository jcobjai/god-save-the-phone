/**
 * GFX-MAP, step 483: what the books, records, bar posters and old pictures of the prints' sheet are called, each to go with the
 * picture it has there (`paintPrints.ts`), in the order of `PICTURES`. All invented.
 */
/** Two lines of title, and what sort of book it is. */
export const BOOKS: readonly (readonly [string, string, string])[] = [
  ['Higher', 'Ground', 'with lunch'],
  ['It Never', 'Rang', 'a tragedy'],
  ['The Door', 'Was Open', 'a mystery'],
  ['Pigeon', 'A Life', 'unauthorised'],
  ['Rent', '& Ruin', 'a romance'],
  ['The Long', 'Way Back', 'no maps'],
  ['Mostly', 'Crown', 'a history'],
  ['Someone', 'In a Hat', 'abridged'],
  ['Seen By', 'Nobody', 'a memoir'],
  ['Roses', 'Regretted', 'poems'],
  ['Cutlery', 'At Dawn', 'a thriller'],
  ['Damp', 'Again', 'the sequel'],
];

/** (The second twelve have the pictures of the first in other colours.) */
export const RECORDS: readonly string[] = [
  'Round & Round', 'Early Start', 'No Signal', 'Coo', 'Up a Bit', 'Heavy Head', 'Last Bus', 'Tiles', 'The B Side', 'Uphill', 'Blink', 'Damp',
  'Going Round', 'Late Start', 'Please Hold', 'Coo, Again', 'Down a Bit', 'Light Head', 'Missed Bus', 'More Tiles', 'The Other Side', 'Downhill', 'Did Not Blink', 'Still Damp',
];

/** Who plays, and the small print. */
export const GIGS_BILLED: readonly (readonly string[])[] = [
  ['THE SCRATCHES', 'and The Other Side', 'doors 8, band 11', 'bring a chair'],
  ['ONE MORE', 'and Definitely Home', 'every last Thursday', 'and the one after'],
  ['LATE ROOFS', 'quietly, by request', 'until asked to stop'],
  ['IS THIS ON', 'one night only', 'two, if it goes well'],
  ['THE PIGEONS', 'back by no demand', 'crumbs accepted'],
  ['MISSED CALLS', 'with Voicemail', 'phones at the door', 'they will be returned'],
];

/** Under the brown pictures in a pub. */
export const OLD_CAPTIONS: readonly string[] = ['the ship', 'the rain', 'the barrel', 'the founder', 'the landlord'];
