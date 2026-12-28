"""
VEHICLES-REAL: the Patrol's motorbike, made over from a free model (CC BY, see ATTRIBUTION.md). Its marks, number plate and the
ribbed lamp that says whose it was go; the paint is City Patrol's. Space is shape.py's: x right, y up, nose at -z, metres.
"""
import os
import numpy as np
from mathutils import Vector
import found
from found import Found, Soup, flat_soup, rgb, tree_of, srgb, NAVY, YELLOW, WHITE
from shape import box, lathe, place, thin

SCALE = .131
# By the model's own numbers: what goes, and how many triangles of the rest (thousandths of the lot) each may keep.
LOGOS, PLATE, RIBS, BULBS, GLASS, PAINT = 17, 15, 19, 20, 9, (4, 8)
TRIS = 35000
# Squares: from and to along it, from and to in height, how long each is (m).
BANDS = ((.48, 1.02, .54, .64, .09), (-.8, -.2, .74, .84, .1))


def merged(p):
    """Corners shared by place: (places, triangles)."""
    v, inv = np.unique(np.round(p.reshape(-1, 3) / 2e-4).astype(np.int64), axis=0, return_inverse=True)
    t = inv.reshape(-1, 3)
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return v * 2e-4, t


def draped(v, t, tree, n, c):
    """Corners' normals and colours for thinned triangles off those they came from."""
    P = v[t]
    N, C = np.empty_like(P), np.empty_like(P)
    face = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    face /= np.linalg.norm(face, axis=1, keepdims=True) + 1e-12
    src = tree[1]
    for i in range(len(P)):
        for j in range(3):
            at = Vector(P[i, j] * .9 + P[i].mean(0) * .1)
            best = None
            for _, _, k, d in tree[0].find_nearest_range(at, .004)[:8] or [tree[0].find_nearest(at)]:
                w = float(n[k].mean(0) @ face[i]) - d * 40
                if best is None or w > best[0]:
                    best = (w, k)
            k = best[1]
            N[i, j] = n[k, np.linalg.norm(src[k] - P[i, j], axis=1).argmin()]
            C[i, j] = c[k].mean(0)
    away = (N * face[:, None]).sum(2) < .35
    N[away] = np.repeat(face[:, None], 3, 1)[away]
    return P, N, C


class Bike:
    def __init__(self):
        raw = [f for f in sorted(os.listdir(os.path.join(found.RAW, 'moto'))) if f.endswith('.glb')][0]
        got = found.read(os.path.join(found.RAW, 'moto', raw))
        got.sort(key=lambda g: int(g[0].split('_')[1]))
        turn = lambda a: a * np.array([-1, 1, -1])
        front = turn(got[2][2] * SCALE)
        rear = turn(got[0][2] * SCALE)
        hub = lambda p: (p.reshape(-1, 3).min(0) + p.reshape(-1, 3).max(0)) / 2
        f, r = hub(front), hub(rear)
        self.R = float(np.ptp(front[..., 1]) / 2)
        shift = np.array([-f[0], -front[..., 1].min(), -(f[2] + r[2]) / 2])
        self.axles = [float(f[2] + shift[2]), float(r[2] + shift[2])]
        total = sum(len(g[2]) ** .5 for i, g in enumerate(got) if i not in (0, 2, LOGOS, PLATE, RIBS))
        parts = []
        for i, (_, mat, p, n, uv, base, flat, _) in enumerate(got):
            if i in (0, LOGOS, PLATE, RIBS):
                continue
            P, N = turn(p * SCALE) + shift, turn(n)
            c = base.at(uv, 0)[..., :3] if base is not None and uv is not None else np.broadcast_to(srgb(np.array(flat)), p.shape).copy()
            v, t = merged(P)
            want = 3600 if i == 2 else TRIS * len(p) ** .5 / total * (1.5 if i in PAINT else 1)
            v, t = thin(v, t, max(40, int(want)))
            P, N, C = draped(v, t, (tree_of(Soup(P, N, c, np.full(len(P), 'x', dtype=object))), P), N, c)
            parts.append((i, P, N, C))
        out = []
        for i, P, N, C in parts:
            tone = C.mean(1)
            lum, sat = tone.mean(1), tone.max(1) - tone.min(1)
            red, orange = (tone[:, 0] > 1.7 * tone[:, 1]) & (tone[:, 0] > .3), (tone[:, 0] > 1.6 * tone[:, 2]) & (tone[:, 1] > .35 * tone[:, 0]) & (sat > .3)
            m = np.full(len(P), 'trim', dtype=object)
            m[lum > .42] = 'chrome'
            mid = P.mean(1)
            if i in PAINT:
                m[:] = 'fleetPaint'
                C[:] = rgb(WHITE)
            elif i == GLASS:
                m[:] = 'glassware'
                m[(mid[:, 1] > .98) & (mid[:, 2] < -.2)] = 'carGlass'
                m[mid[:, 2] > .5] = 'taillamp'
                C[:] = 1
            elif i == BULBS:
                m[:] = 'headlamp'
                C[:] = 1
            else:
                m[orange & ~red] = 'amber'
                m[red & (mid[:, 2] > .4)] = 'taillamp'
                m[red & (mid[:, 2] < .4) & (sat > .3)] = 'amber'
            k = m == 'amber'
            C[k] = rgb(0xd07818)
            out.append(Soup(P, N, C, m, np.full(len(P), str(i), dtype=object)))
        self.wheel = next(s for s in out if s.tag[0] == '2')
        s = Soup.join([s for s in out if s.tag[0] != '2'])
        s = s.pick(found.seen(s, ~np.isin(s.mat, ('carGlass', 'glassware')), low=-.35))
        self.s, self.whole_parts = None, [q for q in out if q.tag[0] != '2']
        self.L = float(np.ptp(s.p[..., 2]))
        self.spec, self.track, self.words = {}, .1, []
        self.skin = tree_of(s.pick(s.mat == 'fleetPaint'))
        for x in (-1, 1):
            self.word('CITY PATROL', .066, (x * 2, .675, .74), (0, 0, -x), (0, 1, 0), (-x, 0, 0))
        self.s = self.dress(s)
        self.s = Soup.join([self.s, *self.words, *self.lamps()])
        self.L = float(np.ptp(s.p[..., 2]))
        print('## bike', len(self.s), 'wheel', len(self.wheel), 'R', round(self.R, 3), 'axles', [round(a, 3) for a in self.axles], 'long', round(self.L, 2))

    word = Found.word

    def on(self, o, d):
        """Where a ray meets the paint; past a hair's breadth between two panels, the panel beside it."""
        for k in range(12):
            p, n, *_ = self.skin.ray_cast(Vector(o + k * .002 * np.array([0, np.cos(k * 2.4), np.sin(k * 2.4)])), Vector(d))
            if p is not None:
                return np.array([p[0], o[1], o[2]]), np.array(n)
        raise ValueError((o, d))

    def dress(self, s):
        """Two rows of squares along the boxes and the fairing; the words on the boxes."""
        for z0, z1, y0, y1, step in BANDS:
            f = np.cross(s.p[:, 1] - s.p[:, 0], s.p[:, 2] - s.p[:, 0])
            side = (s.mat == 'fleetPaint') & (np.abs(f[:, 0]) > .4 * np.linalg.norm(f, axis=1)) & (np.abs(s.p[..., 0]).max(1) > .17)
            a, no = s.pick(side), s.pick(~side)
            out = [no]
            for cut in (lambda v: y0 - v[:, 1], lambda v: v[:, 1] - y1, lambda v: z0 - v[:, 2], lambda v: v[:, 2] - z1):
                a, no = a.split(cut)
                out.append(no)
            for row in (0, 1):
                a, b = a.split(lambda v: v[:, 1] - (y0 + y1) / 2) if row == 0 else (b, None)
                for i in range(int(np.ceil((z1 - z0) / step))):
                    q, a = a.split(lambda v: v[:, 2] - (z0 + (i + 1) * step))
                    q.c[:] = rgb(NAVY if (i + row) % 2 else YELLOW)
                    out.append(q)
                    if not len(a):
                        break
            s = Soup.join(out)
        return s

    def lamps(self):
        """A dark board behind the lamps, blue lights either side of the screen, and one on a stalk at the back."""
        out = [flat_soup(box(0, .87, -.765, .44, .2, .02), 'trim', 0x101216)]
        for x in (-1, 1):
            out.append(flat_soup(box(x * .335, .985, -.62, .075, .045, .05), 'beaconBlue', 0xffffff))
        out.append(flat_soup(box(0, .96, 1.06, .024, .16, .024), 'trim', 0x2b2d30))
        g = lathe([(-.045, .001), (-.045, .04), (.03, .038), (.05, .022), (.055, .001)], 20)
        # A lathe turns about x: stood on end.
        up = lambda a: np.stack([-a[:, 1], a[:, 0], a[:, 2]], 1)
        out.append(flat_soup((up(g[0]) + (0, 1.075, 1.06), up(g[1]), g[2]), 'beaconBlue', 0xffffff))
        return out

    def fine(self):
        return self.meshes(self.s)

    def rim(self):
        """A wheel about its own middle; both ends of it have the same."""
        q = self.wheel.pick(np.ones(len(self.wheel), bool))
        q.p = q.p - np.array([0, self.R, self.axles[0]])
        return self.meshes(q)

    @staticmethod
    def meshes(s):
        out = {}
        for m in sorted(set(s.mat)):
            q = s.pick(s.mat == m)
            out[m] = found.weld(q.p, q.n, q.c)
        return out

    def level(self, far):
        """One mesh for the plain fleet, near without its wheels, far with them."""
        # Each panel thinned by itself, the big ones first: a skin over open machinery comes out crumpled.
        least, total, out = (.3, 420, []) if far else (.09, 2300, [])
        kinds = {'fleetPaint': 1, 'carGlass': 2, 'glassware': 3, 'headlamp': 3, 'taillamp': 3, 'amber': 3}
        jobs = []
        for q in self.whole_parts:
            for m in sorted(set(q.mat)):
                a = q.pick(q.mat == m)
                if m == 'amber' or (far and m in ('chrome', 'taillamp', 'headlamp')):
                    continue
                v, t = Found.whole_bits(*merged(a.p), least)
                if len(t):
                    size = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1).sum()
                    jobs.append((a, m, v, t, size ** .7 * (2.5 if m == 'fleetPaint' else 1)))
        share = sum(j[-1] for j in jobs)
        for a, m, v, t, w in jobs:
            v, t = thin(v, t, max(8, int(total * w / share)))
            P, N, C = draped(v, t, (tree_of(a), a.p), a.n, a.c)
            if m == 'carGlass':
                C[:] = rgb(0x3a4650)
            elif kinds.get(m) == 3:
                C[:] = rgb(0xa8141c if m == 'taillamp' else 0xdfe3e6)
            elif m == 'chrome':
                C[:] = C * .8
            out.append(Soup(P, N, C, np.full(len(P), 'fleetPaint' if m == 'fleetPaint' else str(kinds.get(m, 0)), dtype=object), np.full(len(P), '', dtype=object)))
        q = Soup.join(out)
        q = q.pick(found.seen(q, q.mat != '2', low=-.35))
        if not far:
            q = self.dress(q)
        lamps = Soup.join(self.lamps()[1:])
        blue = lamps.mat == 'beaconBlue'
        lamps.c[blue] = rgb(0x1c5cff)
        lamps.mat[blue], lamps.mat[~blue] = '3', '0'
        if not far:
            q = Soup.join([q, lamps])
        q.mat[q.mat == 'fleetPaint'] = '1'
        parts = [q]
        if far:
            for a in self.axles:
                for x in (-1, 1):
                    for prof, col in (([(-.001, self.R), (.06, self.R), (.06, self.R * .66)], 0x1c1d1f), ([(.055, self.R * .66), (.055, .001)], 0x4a4c50)):
                        parts.append(flat_soup(place(lathe(prof, 9), (0, self.R, a), x=(x, 0, 0)), '0', col))
        s = Soup.join(parts)
        V, N, C, T, F, at = [], [], [], [], [], 0
        for m in sorted(set(s.mat)):
            q = s.pick(s.mat == m)
            v, n, c, t = found.weld(q.p, q.n, q.c)
            V.append(v); N.append(n); C.append(c); T.append(t + at); F.append(np.full(len(v), int(m))); at += len(v)
        return np.vstack(V), np.vstack(N), np.concatenate(C), np.vstack(T), np.concatenate(F)
