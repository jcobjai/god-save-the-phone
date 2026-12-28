# Shopfront plates

One folder per hero. Put `fascia.png` (4:1) and `window.png` (2:1) in it and run `npm run bake-map`: each is cropped from the middle, graded to the game's palette (`scripts/lib/plates.ts`) and takes the place of the painted board or window. `awning.png` and `interior.png` are kept here as sources but not wired in yet. **No file, no change. None has been supplied yet.**

Style prefix for every job:

```
Overcast London shopfront, slightly dirty, PS2-era game texture, photographic but desaturated, straight-on orthographic, even flat light, no harsh sun, no people, no cars, 4k still
```

Negative prompt for every job:

```
no real logos, no real brand names, no trademarks, no copyrighted logos, no Nike swoosh, no Adidas stripes, no Apple logo, no bitten apple, no mermaid logo, no Starbucks, no McDonald's, no Coca-Cola script, no recognizable real-world brand wordmarks, no readable trademark text, no street-view photo, no famous shopfront photograph, no celebrity, no watermarks, no typography copied from a known chain
```

Add "invented typography, original logo only" to each. Throw away anything with a real mark or readable real name. List every file added here, with its prompt, in ATTRIBUTION.md; only images Leo generated and checked, and confirm Higgsfield's commercial terms before a public build.

| Folder | Name | Kind | Prompt |
| --- | --- | --- | --- |
| `hart-and-crown/` | HART & CROWN | department | Portland stone department-store facade, dark green serif fascia 'HART & CROWN', tall display windows, flagpoles, cream awnings. |
| `percy-and-mabel/` | PERCY & MABEL | foodhall | Polite British food-and-clothing hall front, cream and muted forest fascia 'PERCY & MABEL', neatly stacked knitwear and a grocery window, no green-and-gold high-street lockup. |
| `the-great-pile/` | THE GREAT PILE | value | Huge cheap fashion shop, crowded window rails, handmade yellow sale cards, fascia 'THE GREAT PILE', slightly chaotic, three storeys of glass. |
| `plain-cloth/` | PLAIN CLOTH | basics | Minimalist fast-fashion glass box, white facade, black sans 'PLAIN CLOTH', mannequins in simple clothes, almost no decor. |
| `fleet-sport/` | FLEET SPORT | sport | Dark sports flagship, large trainer plinths, a single invented chevron mark, fascia 'FLEET SPORT', neon-coral trim, no swoosh, no three stripes. |
| `clearroom/` | CLEARROOM | tech | Pale stone and glass gadget hall, oak tables, dim lamps, white geometric sans 'CLEARROOM', no fruit icon, no logo wall of a real company. |
| `pixel-and-plug/` | PIXEL & PLUG | phones | Bright phone shop, accessory wall, invented ORCHID handsets on plinths, fascia 'PIXEL & PLUG'. |
| `tin-soldier/` | TIN SOLDIER | toys | Red and gold toy-shop palace, tall windows of wooden toys and a teddy, fascia 'TIN SOLDIER' in original display type. |
| `crown-chemist/` | CROWN CHEMIST | chemist | Teal pharmacy band, bottle-green window grid, medicine bottles, fascia 'CROWN CHEMIST' in a plain humanist sans, no lozenge wordmark. |
| `lantern-books/` | LANTERN BOOKS | books | Dark green bookshop, warm stacked spines in the window, cream serif 'LANTERN BOOKS'. |
| `hall-and-filter/` | HALL & FILTER | coffee | Coffee-chain front, brown and cream, a plain circular invented sign (no figure inside), takeaway cups, fascia 'HALL & FILTER'. |
| `desk-lunch/` | DESK LUNCH | lunch | Sandwich-chain interior visible through glass, mint tiles, wraps in a fridge, cardboard bowls, fascia 'DESK LUNCH' in an original rounded sans, not aquamarine corporate. |
| `wun-ton-palace/` | WUN TON PALACE | chinese | Chinatown restaurant, red and gold, hanging roast ducks, lanterns, fascia 'WUN TON PALACE'. |
| `flour-moon/` | FLOUR MOON | moon | Chinatown bakery, steam, trays of buns, gold letters on burgundy 'FLOUR MOON'. |
| `blue-door-records/` | BLUE DOOR RECORDS | records | Narrow Soho record shop, an actual blue door, sleeves in the window, handmade signs, fascia 'BLUE DOOR RECORDS'. |
| `kingly-cut/` | KINGLY CUT | boutique | Carnaby boutique, loud colour, hanging sign, one hero sneaker (invented), fascia as named. |
| `soho-sole/` | SOHO SOLE | boutique | Carnaby boutique, loud colour, hanging sign, one hero sneaker (invented), fascia as named. |
| `lantern-beauty/` | LANTERN BEAUTY | beauty | Black gloss cosmetics, gold bottle caps, lit shelves, fascia 'LANTERN BEAUTY'. |
| `bright-and-sons/` | BRIGHT & SONS | jeweller | Quiet Regent Street jeweller, dark stone, small lit trays, gold leaf 'BRIGHT & SONS'. |
| `the-crooked-crown/` | THE CROOKED CROWN | pub | Soho pub, oxblood board, painted hanging sign of a lopsided crown (not official royal arms), cream serif. |
| `the-curtain/` | THE CURTAIN | adult | Discreet Soho adult shop, drawn velvet curtain in the window, burgundy board, gold type 'THE CURTAIN', tasteful, not lurid. |
| `cloud-and-crown/` | CLOUD & CROWN | vape | Vape shop, black gloss, acid-lime letters 'CLOUD & CROWN', invented bottles only. |
| `sugar-splinters/` | SUGAR SPLINTERS | sweets | Pastel candy shop, jars, a slightly grim mascot (original), fascia 'SUGAR SPLINTERS'. |
| `cracked-glass-and-co/` | CRACKED GLASS & CO. | repair | Phone-repair shop, grey, tray of screens, handwritten 'WHILE YOU WAIT', fascia 'CRACKED GLASS & CO.' |
| `oxley-market/` | OXLEY MARKET | corner | Mini-market, fruit colours, busy invented paper posters, awning 'OXLEY MARKET'. |
| `first-fairly/` | FIRST FAIRLY | bank | Stone bank front, brass door, quiet lobby, fascia 'FIRST FAIRLY'. |
