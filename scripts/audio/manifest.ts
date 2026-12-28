/**
 * Writes public/assets/audio/audio-manifest.json and AUDIO_SOURCES.md from src/audio/files.ts: one entry per sound, with where it came
 * from. The game reads files.ts (so a missing file still falls back to the synthesiser); the manifest is for people and for audio:check.
 */
import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
import { AUDIO_FILES } from '../../src/audio/files';

const SUNG = ['m_title', 'm_cruise', 'm_chase', 'm_frantic', 'busted', 'win', 'escaped'];
const CUES: Record<string, string> = {
  stg_pause: 'Motif on a music box, with a teacup', stg_packed: 'Motif tag on a spoon-tapped teacup', stg_stash: 'Motif in change-ringing', stg_clock: 'Motif on tower bells (the invented Soho clock)',
  stg_shop: 'Motif tag on a cheap door chime, out of tune', stg_ring: 'Motif as a ringtone', stg_ring_cheap: 'Motif as a knock-off ringtone, one note wrong', stg_start: 'Ringtone and a bicycle bell',
  stg_poor: 'Disapproving bassoon', stg_combo3: 'Ironic ta-da', stg_combo5: 'London Bridge Is Falling Down (traditional) on a music box',
};
const probe = (f: string): { seconds: number; rate: number; channels: number } => {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate,channels:format=duration', '-of', 'json', f], { encoding: 'utf8' })) as { streams: { sample_rate: string; channels: number }[]; format: { duration: string } };
  return { seconds: Number(j.format.duration), rate: Number(j.streams[0]!.sample_rate), channels: j.streams[0]!.channels };
};
const entries = Object.entries(AUDIO_FILES).map(([id, spec]) => {
  const notes = id.startsWith('stg_');
  const crash = id.startsWith('x_') || id === 'scrape';
  const source = notes ? 'midi' : SUNG.includes(id) ? 'higgsfield-elevenlabs-music' : crash ? 'higgsfield-mirelo' : 'higgsfield-seed';
  const p = probe(`public/assets/audio/${id}.webm`);
  return {
    id,
    files: [`${id}.webm`, `${id}.mp3`],
    bus: id.startsWith('m_') || SUNG.includes(id) ? 'music' : notes ? 'stings' : spec.kind === 'voice' ? 'voice' : 'world',
    kind: spec.kind,
    seconds: Math.round(p.seconds * 1000) / 1000,
    channels: p.channels,
    bytes: statSync(`public/assets/audio/${id}.webm`).size,
    ...(spec.kind === 'music' || spec.kind === 'loop' || spec.kind === 'ambience' ? { loop: true, loopStart: 0, loopEnd: Math.round(p.seconds * 1000) / 1000 } : {}),
    source,
    prompt: notes ? `${CUES[id] ?? (id.startsWith('stg_star') ? 'Motif tag, pizzicato, up with each star' : 'Motif in a new key for a new ride')}; notes in scripts/audio/compose.ts` : 'See git history and ATTRIBUTION.md',
    generatedAt: notes || crash ? '2026-12-01' : '2026-11-30',
    licenceNote: notes
      ? 'Written for this game; rendered with MuseScore_General (MIT soundfont). London Bridge is traditional.'
      : source === 'higgsfield-elevenlabs-music'
        ? 'Made with ElevenLabs Music through Higgsfield. Terms read 26 December 2026: a free or small indie game is not excluded, but how they apply through Higgsfield is not said (docs/RELEASE.md). CHECK BEFORE THE GAME EARNS MONEY.'
        : 'Made through Higgsfield; its terms do not restrict commercial use of outputs (AUDIO_DIRECTION.md section 5.1). Not exclusive. Check before release.',
  };
});
writeFileSync('public/assets/audio/audio-manifest.json', `{"version":1,"entries":[\n${entries.map((e) => JSON.stringify(e)).join(',\n')}\n]}\n`);
const by = (s: string): typeof entries => entries.filter((e) => e.source === s);
writeFileSync(
  'AUDIO_SOURCES.md',
  `# Audio sources\n\nWritten by \`npm run audio:manifest\`; do not edit by hand. ${entries.length} sounds, ${(entries.reduce((n, e) => n + e.bytes, 0) / 1e6).toFixed(1)} MB in the format browsers fetch. Nothing is a recording of a real person, station or existing performance.\n\n` +
    (['midi', 'higgsfield-mirelo', 'higgsfield-elevenlabs-music', 'higgsfield-seed'] as const)
      .map((s) => `## ${s} (${by(s).length})\n\n${by(s)[0]!.licenceNote}\n\n| Sound | Seconds | What |\n| --- | --- | --- |\n${by(s).map((e) => `| \`${e.id}\` | ${e.seconds.toFixed(2)} | ${e.source === 'midi' ? e.prompt : e.kind} |`).join('\n')}\n`)
      .join('\n') +
    `\n## Not shipped\n\n\`playtest/music/pomp/\`: the motif five ways, the four wanted layers, and the opening strain of the trio of Elgar's *Pomp and Circumstance* No. 1 (1901), all rendered from notes in \`scripts/audio/compose.ts\`. The Elgar was written out from memory of the tune and **has not been checked against a public-domain score**; the Zadok build was not made, for want of one.\n\n\`playtest/music/ours/\`: the spare choir, our own tunes to the same words, kept in case the ElevenLabs one cannot be released. Notes in \`scripts/audio/songs.ts\`; band MuseScore_General (MIT); voices resynthesised by \`scripts/audio/sing.py\` from syllables made with Seed Audio through Higgsfield. The ElevenLabs originals are also in \`playtest/music/elevenlabs/\`.\n\nSoundfont: MuseScore_General.sf3 (MIT; Frank Wen, Michael Cowgill, S. Christian Collins and others), kept in \`audio-src/\`, not shipped or committed.\n`,
);
console.log(`manifest: ${entries.length} entries`);
