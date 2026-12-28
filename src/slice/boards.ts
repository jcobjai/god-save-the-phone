type Line = readonly [what: string, cost: string];

/**
 * GFX-MAP, step 482: what the boards over the counters and on a pub's wall say, line by line with what it costs: one list to a
 * picture of `PICTURES` (`prints.ts`), in its order, to go with the drawing on it.
 */
export const BOARDS: { readonly [K in 'slate' | 'dishes' | 'bowls' | 'chalk']: readonly (readonly Line[])[] } = {
  // A cup, a slice of cake, a pot, a bun.
  slate: [
    [['coffee', '3.80'], ['coffee, again', '3.80'], ['milk, warmed', '2.95'], ['the cup', '0.50']],
    [['cake', '4.50'], ['cake, thinner', '4.50'], ['crumbs', '2.00'], ['a second fork', '0.80']],
    [['tea', '3.00'], ['tea, for two', '6.00'], ['more water', '0.50'], ['the biscuit', '1.95']],
    [['bun', '2.80'], ['bun, buttered', '3.50'], ["yesterday's", '2.50'], ['one raisin', '0.95']],
  ],
  // Legs, a bun with what is in it, chips, a bucket.
  dishes: [
    [['two legs', '4.50'], ['a wing', '2.95'], ['two wings', '5.95'], ['a napkin', '0.50']],
    [['the bun', '6.80'], ['taller bun', '8.80'], ['no lettuce', '6.80'], ['the lettuce', '2.00']],
    [['chips', '3.50'], ['more chips', '4.50'], ['one chip', '2.95'], ['salt', '0.50']],
    [['the bucket', '9.95'], ['half a bucket', '8.95'], ['lid', '2.00'], ['empty bucket', '3.00']],
  ],
  // Noodles, dumplings, a roast bird on rice, tea.
  bowls: [
    [['noodles', '8.50'], ['wider noodles', '9.50'], ['one, very long', '7.95'], ['more broth', '2.00']],
    [['six dumplings', '7.50'], ['five, sharing', '7.50'], ['the last one', '4.95'], ['the basket', '9.00']],
    [['duck, on rice', '9.80'], ['rice, no duck', '3.50'], ['duck, no rice', '9.80'], ['crisp corner', '4.00']],
    [['tea', '2.50'], ['more tea', '2.50'], ['still tea', '2.50'], ['the small cup', '3.00']],
  ],
  // In the pubs: a pint, a roast, a fish.
  chalk: [
    [['the usual', '6.95'], ['a half', '4.50'], ['the other half', '4.50'], ['nuts', '3.00'], ['fewer nuts', '2.95'], ['a seat', '0.00']],
    [['roast', '17.50'], ['gravy', '2.00'], ['one potato', '3.00'], ['a pudding', '7.95'], ['second go', '9.00'], ['a lie down', '0.00']],
    [['fish', '15.50'], ['chips', '5.00'], ['fish, small', '14.95'], ['peas', '3.50'], ['peas, ruined', '3.95'], ['vinegar', '0.50']],
  ],
};
