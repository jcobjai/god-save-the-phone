import type { Placing } from '../sim/versus';

/** VERSUS: the order as it stands, one line each, and the names over the others' heads. */
export class MatchBoard {
  private readonly board = document.getElementById('board') as HTMLElement;
  private readonly names = document.getElementById('names') as HTMLElement;
  private last = '';
  private readonly tags: HTMLElement[] = [];

  update(order: readonly Placing[] | null): void {
    this.board.hidden = this.names.hidden = order === null;
    if (order === null) return;
    const key = order.map((p) => `${p.name}${p.phones}${p.out}`).join();
    if (key === this.last) return;
    this.last = key;
    this.board.style.setProperty('--riders', String(order.length));
    this.board.replaceChildren(...order.map((p) => {
      const row = document.createElement('div');
      row.className = `row${p.you ? ' you' : ''}${p.out ? ' out' : ''}`;
      const cell = (cls: string, text: string): void => {
        const s = document.createElement('span');
        s.className = cls;
        s.textContent = text;
        row.append(s);
      };
      const dot = document.createElement('i');
      dot.style.background = p.color;
      row.append(dot);
      cell('who', p.name);
      // (Everybody is as wanted as everybody else: that is up with the player's own stars.)
      cell('fate', p.out === 'patrol' ? 'Caught' : p.out === 'hospital' ? 'Hospital' : '');
      cell('phones', String(p.phones));
      return row;
    }));
  }

  /** `list`: name, colour and where on the screen (0..1), for each that is in view; `takes`: what hitting them now would take; `safe`: they cannot be hit just now. */
  name(list: readonly { name: string; color: string; x: number; y: number; takes: number; safe: boolean }[]): void {
    list.forEach((n, i) => {
      let t = this.tags[i];
      if (!t) this.names.append((t = this.tags[i] = document.createElement('span')));
      const text = n.takes > 0 && !n.safe ? `${n.name} +${n.takes}` : n.name;
      if (t.textContent !== text) t.textContent = text;
      t.className = n.safe ? 'safe' : n.takes > 0 ? 'stake' : '';
      t.style.color = n.color;
      t.style.transform = `translate(${(n.x * 100).toFixed(2)}vw, ${(n.y * 100).toFixed(2)}vh) translate(-50%, -100%)`;
      t.hidden = false;
    });
    for (let i = list.length; i < this.tags.length; i++) this.tags[i]!.hidden = true;
  }
}
