# data/

Cached OpenStreetMap extracts for the Soho / Oxford Street bbox live here. `soho-overpass.json` is the raw Overpass
response written by `npm run fetch-map` (the playable bbox plus a ~80 m margin). `dials-overpass.json` is the same for the
Seven Dials and Covent Garden stage (`STAGE=dials npm run fetch-map`, see `src/map/stage.ts`).

Everything in this folder derived from OpenStreetMap is © OpenStreetMap contributors and licensed under the
[Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/). See https://www.openstreetmap.org/copyright
and `../ATTRIBUTION.md`. The game code elsewhere in the repo is not covered by ODbL.
