import type { FoodKind } from '../sim/food';

/**
 * FB-1211-9: what each kitchen serves, as a small drawing beside "Eat at …" (no photographs, no real packaging).
 * Chips in paper with a piece of fish; tea and a bun; a steak on a plate.
 */
const svg = (body: string): string => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80">${body}</svg>`)}`;

const ART: Record<FoodKind, string> = {
  chippy: svg(
    '<ellipse cx="60" cy="72" rx="46" ry="6" fill="#000" opacity=".25"/>' +
      '<path d="M22 30 L98 30 L88 70 L32 70 Z" fill="#f4f1e6" stroke="#b9b29c" stroke-width="2"/>' +
      '<g fill="#f2c14e" stroke="#c9932b" stroke-width="1.5">' +
      '<rect x="34" y="14" width="7" height="26" rx="2" transform="rotate(-12 37 27)"/><rect x="44" y="10" width="7" height="30" rx="2"/>' +
      '<rect x="54" y="13" width="7" height="27" rx="2" transform="rotate(8 57 26)"/><rect x="40" y="18" width="7" height="22" rx="2" transform="rotate(20 43 29)"/></g>' +
      '<path d="M62 36 C64 20 92 16 100 28 C94 32 92 38 98 44 C86 48 66 46 62 36 Z" fill="#d9913f" stroke="#a8652a" stroke-width="2"/>' +
      '<path d="M72 30 L76 38 M80 28 L84 37 M88 28 L90 36" stroke="#a8652a" stroke-width="2"/>',
  ),
  cafe: svg(
    '<ellipse cx="60" cy="72" rx="48" ry="6" fill="#000" opacity=".25"/>' +
      '<ellipse cx="42" cy="66" rx="28" ry="6" fill="#e9e6dc" stroke="#b9b29c" stroke-width="2"/>' +
      '<path d="M24 34 L60 34 L56 64 L28 64 Z" fill="#ffffff" stroke="#b9b29c" stroke-width="2"/>' +
      '<path d="M60 40 C72 40 72 56 58 56" fill="none" stroke="#b9b29c" stroke-width="4"/>' +
      '<ellipse cx="42" cy="35" rx="17" ry="3" fill="#9b6a43"/>' +
      '<path d="M36 24 C32 18 40 14 36 8 M46 24 C42 18 50 14 46 8" fill="none" stroke="#cfd6e0" stroke-width="2"/>' +
      '<ellipse cx="90" cy="60" rx="20" ry="11" fill="#d9a35c" stroke="#a8652a" stroke-width="2"/>' +
      '<ellipse cx="90" cy="55" rx="15" ry="6" fill="#f3e9d2"/>',
  ),
  steak: svg(
    '<ellipse cx="60" cy="72" rx="52" ry="6" fill="#000" opacity=".25"/>' +
      '<ellipse cx="60" cy="56" rx="52" ry="16" fill="#f4f1e6" stroke="#b9b29c" stroke-width="2"/>' +
      '<path d="M30 48 C30 32 70 28 82 38 C92 46 84 62 62 62 C42 62 30 58 30 48 Z" fill="#7a3a24" stroke="#4f2416" stroke-width="2"/>' +
      '<path d="M40 44 L72 38 M42 52 L76 46" stroke="#4f2416" stroke-width="3"/>' +
      '<g fill="#3f8f3a"><circle cx="90" cy="54" r="5"/><circle cx="96" cy="58" r="4"/><circle cx="86" cy="60" r="4"/></g>',
  ),
};

export function foodArt(kind: string | undefined): string | null {
  return kind && kind in ART ? ART[kind as FoodKind] : null;
}
