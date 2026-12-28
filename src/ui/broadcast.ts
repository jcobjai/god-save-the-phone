import { STAGE } from '../map/stage';
import { HUD, STUNTS } from '../config';
import { titled } from './words';
import type { GameEvent } from '../sim/events';

/**
 * Civic One, an invented public broadcaster, covers the whole thing live and takes it entirely seriously.
 * Text only. Nothing here names, quotes or imitates a real channel; nobody on screen is given a gender, a face or a faith.
 */
export const CHANNEL = { name: 'CIVIC ONE', tag: 'Licence pending' } as const;

export interface Headline {
  head: string;
  sub: string;
}

/** What the gallery can see when something happens. */
export interface Scene {
  street: string;
  /** Hour of the day, 0..24. */
  hours: number;
  stars: number;
  /** Phones taken since going on air. */
  taken: number;
  bag: number;
  /** The fence paying well today. */
  buyer?: string | undefined;
  /** What the rider is on, as the commentator says it ("bicycle", "motorbike"; FB-1211-20). Unset: "bicycle". */
  ride?: string | undefined;
}

export const INTEREST = ['None', 'Mild', 'Some', 'Considerable', 'Grave', 'Constitutional'] as const;

const WORDS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'] as const;
export function ordinal(n: number): string {
  if (n > 0 && n < WORDS.length) return WORDS[n]!;
  const t = n % 100;
  return `${n}${t > 10 && t < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
}
export function daypart(hours: number): string {
  return hours < 5 ? 'night' : hours < 12 ? 'morning' : hours < 18 ? 'afternoon' : hours < 22 ? 'evening' : 'night';
}

type Line = readonly [head: string, sub: string];
/** `{street}`, `{nth}`, `{day}`, `{n}`, `{cash}`, `{name}` and `{ride}` are filled in. */
export const COMMENTARY = {
  open: [
    ['Good {day}, and welcome to {street}.', 'Nothing has been taken yet. One senses that it will be.'],
    ['We join the rider on {street}.', 'The crowd is looking down. It has been looking down since 2011.'],
    ...STAGE.local,
  ],
  snatch: [
    ['And there it is. The {nth} phone of the {day}.', 'One can only imagine what they were in the middle of typing.'],
    ['Beautifully done.', 'The hand goes out. The hand comes back. It is as old as the telephone itself.'],
    ['The {nth}. On {street}, of all places.', 'The owner is still holding the position. They may be there some time.'],
    ['A moment of great dignity.', 'For the {ride}.'],
    ['And so it passes from one hand to another.', 'Much as it did at the shop, though more quickly.'],
    ['Number {n}.', 'It was at four per cent. It is at peace now.'],
    ['The {nth} phone leaves us.', 'Its last known location is sharing its last known location.'],
    ['We pause.', 'The rider does not.'],
  ],
  double: [
    ['Both of them. Good heavens.', 'We have not seen that since the spring.'],
    ['Two at once.', 'They were, I am told, texting each other.'],
    ['The left hand, and then the right.', 'It is rather like bell-ringing.'],
  ],
  brik: [
    ['Ah. It is an Anadroid.', 'The messages are green. Nobody is coming for it.'],
    ['An Anadroid, I am afraid.', 'Five pounds, and the owner’s thanks.'],
    ['It is green.', 'The group chat will be relieved. They were never able to see the pictures.'],
  ],
  crash: [
    ['And that is a motor car.', 'It was there the whole time.'],
    ['The car, I believe, won that.', 'The {ride} is being very brave.'],
  ],
  stash: [
    ['{n} laid aside. {cash} in the account.', 'A small, private ceremony, behind some bins.'],
    ['The collection is received.', '{cash}. One hears nothing but the zip.'],
  ],
  wanted: [
    ['The Patrol has been informed.', 'A pen is being looked for.'],
    ['Interest is now {name}.', 'Hats are being put on.'],
    ['Interest: {name}.', 'Somebody has closed the biscuits.'],
    ['Interest: {name}.', 'This is the furthest we have ever seen them walk.'],
    ['Interest is {name}.', 'Tea is cancelled. I shall say that again for viewers just joining us.'],
  ],
  escaped: [
    ['And they have lost sight of the rider.', 'Polite applause from a hen party.'],
    ['Gone.', 'The Patrol will remember this {day} as a Tuesday.'],
  ],
  packed: [['The Patrol is withdrawing.', 'They have done what they could, and it is nearly three.']],
  hurt: [
    ['The rider is, I am told, a little less rider.', 'A word has been had with the pavement.'],
    ['That will be noted on the form.', 'There is a box for it, and the box is small.'],
    ['A moment of reflection, on {street}.', 'The bruise has been given a reference number.'],
    ['The rider is still upright, in the legal sense.', 'The rest is being discussed.'],
  ],
  ate: [
    ['The rider is eating.', 'The nation watches a chip be dealt with. It is handled professionally.'],
    ['A meal has been taken.', 'It was paid for. This is being treated as the surprise it is.'],
    ['Lunch, on {street}.', 'The rider asked for salt and was given the correct amount.'],
  ],
  hospital: [
    ['The rider has been taken to hospital.', 'The phones have been taken into care.'],
    ['The rider is at hospital.', 'A clipboard has been found, and a pen, and a very long form.'],
    ['The rider is being seen to.', 'The phones have been seen to as well, by a committee.'],
  ],
  knockdown: [
    ['A member of the public has sat down, quite suddenly.', 'The pavement was consulted and had no objection.'],
    ['Contact, and then a short lie-down.', 'They will be fine. They would like it noted that they will be fine.'],
    ['One person is now lower than they were.', 'The form for this has been found, and is being filled in by a committee.'],
  ],
  wheelie: [
    ['The front wheel is not, at present, in use.', 'It has been thanked for its service.'],
    ['One wheel. On {street}.', 'The other has been given the {day} off.'],
    ['We appear to be economising on wheels.', 'The {ride} has a second. It is being kept for best.'],
  ],
  turned: [
    ['The {ride} has been upside down.', 'It is now the right way up. We move on.'],
    ['All the way over, and back to where it began.', 'As with so much of public life.'],
    ['I have the rule book here.', 'It does not say that one cannot.'],
    ['A somersault, or something in that family.', 'Nobody asked. It was given freely.'],
  ],
  fell: [
    ['Ah.', 'The rider and the {ride} have gone their separate ways.'],
    ['That was going so well.', 'It was going, at any rate.'],
    ['The ground was exactly where it had been left.', 'One cannot fault the ground.'],
  ],
  slipped: [
    ['A banana skin. In this day and age.', 'I had been told they were being phased out.'],
    ['The Patrol has met with some fruit.', 'The fruit is unavailable for comment.'],
    ['Down, and with great dignity.', 'It is the hat that suffers.'],
  ],
  hands: [
    ['There appear to be more arms than there were.', 'All of them in livery. One is grateful for that.'],
    ['Many hands make light work.', 'The pockets of {street} are certainly lighter.'],
  ],
  queue: [
    ['A queue has formed on {street}.', 'Nobody in it knows what it is for. Nobody will ask.'],
    ['There is a sign, and so there is a queue.', 'It is all that holds us together.'],
  ],
  stand: [
    ['Please be upstanding.', 'The rider has not been. We shall say nothing.'],
    ['The street stands as one.', 'The {ride}, I am afraid, is still going.'],
  ],
  feed: [
    ['The pigeons have been given lunch.', 'They have brought everybody they know.'],
    ['We have lost our pictures behind a pigeon.', 'Several pigeons. We shall describe it to you.'],
  ],
  thrown: [['The rider is down.', 'So, sadly, is the collection.']],
  cut: [['Through {name}, by ancient right.', 'The motor car may not follow. It is looking at the sign.']],
  heli: [['A helicopter joins us overhead.', 'Somebody found the keys.']],
  golden: [['The form has been read.', 'In full. By a person. I am as surprised as you are.']],
  reference: [['A crime reference has been issued.', 'It is {name}. It will not be asked for again.']],
  reclaimed: [['They have taken it back.', 'One has to admire it. One does not have to say so.']],
  ned: [['Wash This has arrived, with a tank.', 'The contents are red. We do not know why. It is not our place.']],
  marked: [['The rider is now red.', 'A wash would be the traditional remedy.']],
  closed: [['The road ends here.', 'The works have been here longer than the road.']],
  bought: [['A new vehicle, and paid for.', 'The word “paid” is being checked.']],
  idle: [
    ['All quiet on {street}.', 'Somebody is photographing a coffee.'],
    ['We have pictures, I think, of a pigeon.', 'It has nothing worth taking.'],
    ['The choir is in good voice today.', 'They would like it back.'],
    ['{street}. Laid out in an age before the kerb.', 'Please mind the kerb.'],
    ['For viewers listening on the wireless: nothing is happening.', 'It is happening very nicely.'],
    ['The telephone was invented so that people might be somewhere else.', 'The rider merely helps the telephone along.'],
  ],
} as const satisfies Record<string, readonly Line[]>;
export type Moment = keyof typeof COMMENTARY;

/** What runs along the bottom when there is no news, which is mostly. */
export const STANDING = [
  'Patrol “aware of reports”, reports “aware of Patrol”',
  'Nation asked to check its pockets in alphabetical order',
  'Choir denies getting carried away',
  'Minister for Pockets: “We all have pockets”',
  'Weather: some',
  'Person who said five minutes found to have meant forty',
  'Form about forms delayed by form',
  'Owners urged to say goodbye to phones each morning, just in case',
  ...STAGE.ticker,
];

const WEIGHT: Partial<Record<Moment, number>> = { idle: 0, open: 2, snatch: 1, brik: 1, double: 2, wanted: 3, escaped: 3, thrown: 3, wheelie: 2, turned: 2, slipped: 3, hands: 3, queue: 3, stand: 3, feed: 3, fell: 3, hurt: 2, hospital: 3, ate: 1, knockdown: 2, golden: 3, heli: 3, ned: 2, marked: 2, bought: 3, closed: 2 };
const HOLD = 4.6;
const REST = 1.4;
const QUIET = 15;
const NEWS = 4;

/** Decides what the commentator says and what runs along the bottom. View only: it may use its own counters, never the sim's. */
export class Broadcast {
  /** On screen now, or null. */
  line: Headline | null = null;
  /** Goes up whenever the ticker's running order changes. */
  edition = 0;
  private left = 0;
  private rest = 0;
  private weight = 0;
  private quiet = QUIET * 0.4;
  private readonly turn: Partial<Record<Moment, number>> = {};
  private news: string[] = [];
  /** Seconds on air, and when each line (by its head) was last said. */
  private clock = 0;
  private readonly said = new Map<string, number>();
  private standing = 0;
  private taken = 0;

  /** The top of the running order has only just happened. */
  breaking = false;

  get phones(): number {
    return this.taken;
  }

  /** A new programme. */
  open(s: Scene): void {
    this.taken = 0;
    this.news = [];
    this.breaking = false;
    this.edition++;
    this.line = null;
    this.rest = 0;
    this.weight = 0;
    this.remark('open', s);
  }

  /** Off air. */
  clear(): void {
    this.line = null;
    this.left = 0;
  }

  /** `busy`: something else has the viewers' attention. A line keeps; nothing new is begun. */
  step(dt: number, s: Scene, busy = false): void {
    this.clock += dt;
    if (busy && (!this.line || this.left >= HOLD - 0.1)) return;
    if (this.line) {
      this.left -= dt;
      if (this.left <= 0) {
        this.line = null;
        this.weight = 0;
        this.rest = REST;
      }
      this.quiet = QUIET;
      return;
    }
    this.rest = Math.max(0, this.rest - dt);
    this.quiet -= dt;
    if (this.quiet <= 0 && s.stars === 0) this.remark('idle', s);
  }

  /** The running order: what has happened, newest first, then the wires. */
  headlines(): string[] {
    const out = [...this.news];
    for (let i = 0; i < 5; i++) out.push(STANDING[(this.standing + i) % STANDING.length]!);
    return out;
  }
  /** The ticker has been round once. */
  nextEdition(): void {
    this.standing = (this.standing + 5) % STANDING.length;
    this.news = this.news.slice(0, 2);
    this.breaking = false;
    this.edition++;
  }

  remark(m: Moment, s: Scene, more: { n?: number; cash?: number; name?: string } = {}): void {
    const w = WEIGHT[m] ?? 1;
    // The commentator finishes a sentence unless something rather more important happens.
    if (this.line ? w <= this.weight : this.rest > 0 && w < 2) return;
    const list: readonly Line[] = COMMENTARY[m];
    // Stars are told in order; the rest go round, skipping anything said in the last few minutes (FB-1211-13).
    let pick = -1;
    if (m === 'wanted') pick = Math.max(0, Math.min(list.length - 1, s.stars - 1));
    else if (m === 'open') {
      // The welcome is a welcome, however soon the next programme starts.
      const i = this.turn[m] ?? 0;
      this.turn[m] = i + 1;
      pick = i % list.length;
    } else {
      const i = this.turn[m] ?? 0;
      for (let k = 0; k < list.length && pick < 0; k++) {
        const j = (i + k) % list.length;
        const said = this.said.get(list[j]![0]);
        if (said === undefined || this.clock - said >= HUD.repeatGap) pick = j;
      }
      if (pick < 0) {
        this.quiet = QUIET;
        return;
      }
      this.turn[m] = pick + 1;
    }
    const [head, sub] = list[pick]!;
    this.said.set(head, this.clock);
    const fill = (t: string): string =>
      t
        .replaceAll('{street}', s.street)
        .replaceAll('{day}', daypart(s.hours))
        .replaceAll('{nth}', ordinal(this.taken))
        .replaceAll('{n}', String(more.n ?? this.taken))
        .replaceAll('{cash}', `£${more.cash ?? 0}`)
        .replaceAll('{name}', more.name ?? '')
        .replaceAll('{ride}', s.ride ?? 'bicycle');
    this.line = { head: fill(head), sub: fill(sub) };
    this.left = HOLD;
    this.weight = w;
  }

  private report(text: string): void {
    this.news = [text, ...this.news.filter((t) => t !== text)].slice(0, NEWS);
    this.breaking = true;
    this.edition++;
  }

  /** Something happened. */
  event(e: GameEvent, s: Scene): void {
    switch (e.type) {
      case 'snatch':
        this.taken++;
        if (e.also) break;
        if (this.taken % 5 === 1) this.report(`${this.taken === 1 ? 'Phone taken' : `${this.taken} phones now taken`} on ${s.street}`);
        this.remark(e.double ? 'double' : e.tier === 'battered' ? 'brik' : 'snatch', s);
        break;
      case 'ped_hit':
        this.remark('knockdown', s);
        break;
      case 'crash':
        this.remark('crash', s);
        break;
      case 'ate':
        this.remark('ate', s);
        break;
      case 'banked':
        this.report(`£${e.cash} received by a bin near ${s.street}`);
        this.remark('stash', s, { n: e.phones, cash: e.cash });
        break;
      case 'wanted_changed':
        if (e.stars > e.previous) {
          const name = INTEREST[e.stars]!.toLowerCase();
          this.report(`Patrol interest now ${name}`);
          this.remark('wanted', { ...s, stars: e.stars }, { name });
        }
        break;
      case 'escaped':
        this.report('Rider “no longer here”, says Patrol, pointing');
        this.remark('escaped', s);
        break;
      case 'packed_up':
        this.report('Kettle on across central London');
        this.remark('packed', s);
        break;
      case 'knocked_off':
        this.report(`Rider falls off on ${s.street}; street unharmed`);
        this.remark('thrown', s);
        break;
      case 'wheelie':
        if (e.seconds >= STUNTS.remark) this.remark('wheelie', s);
        break;
      case 'landed':
        if (e.trick !== 'spin') this.report(`Somersault on ${s.street}; permission not sought`);
        this.remark('turned', s);
        break;
      case 'fell':
        if (e.phones > 0) this.report(`Handsets available on ${s.street}, briefly`);
        this.remark('fell', s);
        break;
      case 'item_used':
        // (A match's own things are between the riders.)
        if (e.kind === 'banana' || e.kind === 'ball' || e.kind === 'horn' || e.kind === 'vest' || e.kind === 'bird') break;
        if (e.kind === 'hands') this.report(`Owners on ${s.street} describe “a number of arms”`);
        if (e.kind === 'queue') this.report(`Queue on ${s.street}; purpose to be announced`);
        if (e.kind === 'stand') this.report(`${s.street} stands; most of it`);
        if (e.kind === 'feed') this.report(`Pigeons gather on ${s.street}; minutes to be taken`);
        this.remark(e.kind, s);
        break;
      case 'slipped':
        this.report('Patrol reviews its position on bananas');
        this.remark('slipped', s);
        break;
      case 'buyer_changed':
        if (s.buyer) this.report(`Handsets fetch more at ${titled(s.buyer)} today; the other counters have been told`);
        break;
      case 'cut_found':
        this.remark('cut', s, { name: titled(e.name) });
        break;
      case 'heli_inbound':
        this.report('Helicopter found; keys found first');
        this.remark('heli', s);
        break;
      case 'escalated':
        this.report('Form read');
        this.remark('golden', s);
        break;
      case 'reference':
        this.remark('reference', s, { name: e.number });
        break;
      case 'reclaimed':
        this.remark('reclaimed', s);
        break;
      case 'creator':
        this.remark('ned', s);
        break;
      case 'sprayed':
        if (e.hit) this.remark('marked', s);
        break;
      case 'hurt':
        // Reaching 0 is told as the hospital, which comes with the bust.
        if (e.value > 0) this.remark('hurt', s);
        break;
      case 'busted':
        this.report(e.how === 'hospital' ? 'Rider taken to hospital; phones taken into care' : `Rider held; ${e.lostPhones} phone${e.lostPhones === 1 ? '' : 's'} going home`);
        this.clear();
        if (e.how === 'hospital') this.remark('hospital', s);
        break;
      default:
        break;
    }
  }
}

/** Whose subtitle it is. Colours by speaker are how public television has always done it. */
export function speakerClass(who: string): 'patrol' | 'street' | 'works' | 'advice' | 'online' {
  if (who === 'CITY PATROL' || who === 'PATROL HELPLINE') return 'patrol';
  if (who === 'CITY WORKS') return 'works';
  if (who === 'TIP') return 'advice';
  if (who === 'WASH THIS') return 'online';
  return 'street';
}
