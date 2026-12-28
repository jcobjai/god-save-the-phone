import type { Rng } from '../core/rng';

/** Short invented lines. Pools are picked by situation; the same line never comes up twice in quick succession. */
export const BARKS = {
  low: [
    "We've logged it. Here's your crime reference number: that's… wait, anyone got a pen?",
    "Can you stay in the area? We'll be with you in forty to sixty working minutes.",
    'Is the tea still going? Lovely. Put a digestive over the report.',
    "Visual on a cyclist, possibly suspicious, possibly late for a meeting. I'll have a look after this bite.",
    "Ma'am, I am going to have to ask you to fill in this form about the form.",
    "Chippy first. Pursuit second. That's in the handbook, probably.",
    'Do a turn for the camera, Darren. Community engagement.',
    "Nothing to see, folks, just a crime. Move along, I'm on hold.",
  ],
  online: ['Please report this online.', 'Your call matters. Please hold, then report it online.', 'Thank you for choosing crime. Have you tried the website?', 'For theft, press one. For a form about theft, press two.', 'You are number four hundred and six in the queue.', 'A form has been sent to your account.'],
  officer: ["Here's your reference number. Right, where was my tea?", 'Logged. Filed. Forgotten. Next.', 'I saw everything. I have written it on my cup.'],
  escalated: ['This has been escalated. Somebody has opened the attachment.', 'Right. It has gone to a spreadsheet. He is in trouble now.', 'Your reference has been escalated.', 'Sharon has found a pen.'],
  shout: ['Phone snatcher! Phone snatcher!', 'Thief! Thief! Thief!', 'Stop that bike!', 'Somebody do something! Not me, obviously.', 'Did anyone see that? Did anyone film that?', 'He nicked it!', 'Someone stop him!', "Oi! That's a phone!", 'Call the Patrol!', "I'm filming this!"],
  victim: ["They've got my phone!", 'My whole life is on there!', 'Not again! That is the third one!', "That's my phone!", "I've already filled in the form!", 'Not another one.'],
  mouth: ["That's an alley. This is a car. We have reached an understanding.", 'Suspect has gone somewhere without a kerb. Standing by. Permanently.', 'I am not scratching this. I signed for it.'],
  packed: ['That will do. Kettle on, clipboards down.', 'All units, we have done what we could, which was some.'],
  tube: ['Suspect has gone down the Deep Line. I have not got a ticket.'],
  mid: [
    'Unit 2, in pursuit… hang on, is that a cafe?',
    'Suspect is very fast. We are also fast, in principle.',
    "Tannoy: excuse me sir, you dropped something expensive. Also, here's a crime reference number.",
    'Requesting backup. Backup is requesting a break.',
    'Control, confirming we tried. Trying is in the log.',
  ],
  serious: ['We are taking this seriously now.', 'Serious faces on, everyone. Not the biscuits, just the faces.'],
  high: ["All units, this is no longer a 'log it' situation.", 'Cancel the selfie. Keep the biscuit for later.'],
  cancelled: ['Tea is cancelled. I say again, tea is cancelled.'],
  heli: ['Helicopter is up. Someone actually found the keys.'],
  spotlight: ["Spotlight on the park. If he's hugging a bush, I want that bush in the report.", 'Spotlight has him. Everyone wave.'],
  dog: ["Dog unit on the pavement, please mind your ankles, that's a city asset."],
  tea: ['Packing up. The kettle will not watch itself.', 'Unit 2, stopping for tea. This is operational tea.', 'Biscuit break, all units. Suspect can have a head start.'],
  lost: ["Lost him. I'll just… circle. In the proverbial sense.", 'No eyes on. Opening the notebook, closing the case.'],
  offroad: ["He went down a pavement. That's not a road, Sharon. We don't do pavements until 5.", 'Off the carriageway. Not our department until somebody signs something.'],
  stall: ['Moped has stalled again. Tell the garage it is sulking.'],
  busted: ["Right. Phones in the bag. You'll get a receipt, eventually.", 'That\'s going in the log. The log is very long.', "You're nicked, in a civic and proportionate way."],
  decoy: ['Noise round the corner. Sounded expensive, then cheap. Checking it.', 'Something smashed up ahead. All units, go and look at it.'],
  brik: ['Honestly? Keep it.', 'You have done me a favour there, mate.', 'Take the charger as well.'],
  chaser: ["That's my phone!", 'Give it back!', 'I just paid that off!'],
  hero: ['Oi! Not on my street.', 'Have a go, then.', 'Get off that bike!'],
  filmer: ["I'm putting this up.", 'Everyone look.', 'Got him.'],
  ned: ['Hold still — this is going to be a very educational thumbnail.', "Red looks good on you. That's going up tonight.", 'Car wash is that way, hero.'],
} as const;

export type BarkPool = keyof typeof BARKS;

/** Who a line comes from, as the HUD prints it. */
export const SPEAKER: Partial<Record<BarkPool, string>> = { online: 'PATROL HELPLINE', shout: 'STREET', victim: 'VICTIM', ned: 'WASH THIS', chaser: 'VICTIM', brik: 'VICTIM', hero: 'BYSTANDER', filmer: 'BYSTANDER' };

/** Seconds before a line may be repeated, and between ordinary lines. */
const REPEAT = 10;
const GAP = 4.5;

export class BarkBox {
  private time = 0;
  private lastAny = -Infinity;
  private readonly lastSaid = new Map<string, number>();

  constructor(private readonly rng: Rng) {}

  step(dt: number): void {
    this.time += dt;
  }

  /** A number from the chatter's own stream. */
  roll(): number {
    return this.rng.next();
  }

  /** A fresh line for the street: it does not wait its turn on the radio. */
  line(pool: BarkPool): string | null {
    const fresh = BARKS[pool].filter((l) => this.time - (this.lastSaid.get(l) ?? -Infinity) >= REPEAT);
    if (fresh.length === 0) return null;
    const line = fresh[this.rng.int(fresh.length)]!;
    this.lastSaid.set(line, this.time);
    return line;
  }

  reset(): void {
    this.lastSaid.clear();
    this.lastAny = -Infinity;
  }

  /** A line, or null if it is too soon to speak. `urgent` lines talk over the gap. */
  pick(pool: BarkPool, urgent = false): string | null {
    if (!urgent && this.time - this.lastAny < GAP) return null;
    const fresh = BARKS[pool].filter((l) => this.time - (this.lastSaid.get(l) ?? -Infinity) >= REPEAT);
    if (fresh.length === 0) return null;
    const line = fresh[this.rng.int(fresh.length)]!;
    this.lastSaid.set(line, this.time);
    this.lastAny = this.time;
    return line;
  }
}
