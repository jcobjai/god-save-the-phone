"""
Bakes a sculpted vehicle for the game at three levels: `fine` (a mesh per material, src/slice/fleet.ts), and `near` and `far`
(one mesh each, src/render/Fleet.ts), all from the same body, so an outline never changes as one gives way to the next.
`-- <name>` writes a part to $WORK; `-- join` packs them into public/assets/vehicles/fleet.{json,bin}.
"""
import sys, os, json, gzip, importlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

WORK = os.environ['WORK']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/vehicles')
FOUND = ['car', 'saloon', 'suv', 'estate', 'patrol', 'truck']
NAMES = ['cab', 'van', 'bus', *FOUND, 'moto', 'sprayer']
what = sys.argv[sys.argv.index('--') + 1]

# The game's materials (src/slice/slice.ts); the plain models have only paint, glass, lamps that glow and the rest.
MAT = {'cloth': 'trim', 'lens': 'glassware', 'glow': 'hire'}
NEAR = {'cab': (1100, 480), 'van': (1240, 450), 'bus': (2020, 830)}
FAR = {'cab': (430, 40), 'van': (430, 40), 'bus': (480, 40)}


class Blob:
    def __init__(self):
        self.b, self.parts = bytearray(), []

    def mesh(self, V, N, C, T, F=None):
        """Positions to 1/8192 of the span, normals and colours a byte each."""
        # A corner with no direction is a spark on the screen.
        bad = ~(np.linalg.norm(N, axis=1) > .5)
        assert np.isfinite(V).all() and not bad.any(), f'{bad.sum()} corners with no normal'
        lo, hi = V.min(0), V.max(0)
        q = np.round((V - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype('<u2')
        n = np.round(np.clip(N, -1, 1) * 127).astype('i1')
        assert (C >= 0).all()
        c = np.stack([(C >> s) & 255 for s in (16, 8, 0)], 1).astype('u1')
        big = len(V) > 65535
        at = len(self.b)
        for a in (q, n, c) + ((F.astype('u1'),) if F is not None else ()) + (T.astype('<u4' if big else '<u2'),):
            self.b += a.tobytes()
            self.b += b'\0' * (-len(self.b) % 4)
        return {'at': at, 'verts': len(V), 'tris': len(T), 'min': [round(float(x), 5) for x in lo], 'max': [round(float(x), 5) for x in hi], 'big': big}


def merge(ps):
    V = np.vstack([p[0] for p in ps]); N = np.vstack([p[1] for p in ps]); C = np.concatenate([p[2] for p in ps])
    T = np.vstack([p[3] + o for p, o in zip(ps, np.cumsum([0] + [len(p[0]) for p in ps[:-1]]))])
    F = np.concatenate([p[4] for p in ps]) if len(ps[0]) > 4 else None
    return V, N, C, T, F


def mul(a, b):
    f = lambda s: round(((a >> s) & 255) * ((b >> s) & 255) / 255)
    return f(16) << 16 | f(8) << 8 | f(0)


if what == 'join':
    os.makedirs(OUT, exist_ok=True)
    head, blob = {}, bytearray()
    for n in NAMES:
        h = json.load(open(f'{WORK}/{n}.json')); b = open(f'{WORK}/{n}.bin', 'rb').read()
        for m in [*h['fine'].values(), *h.get('wheel', {}).values(), *(h[k] for k in ('near', 'far') if k in h)]:
            m['at'] += len(blob)
        blob += b
        head[n] = h
    json.dump(head, open(f'{OUT}/fleet.json', 'w'), separators=(',', ':'))
    open(f'{OUT}/fleet.bin', 'wb').write(gzip.compress(bytes(blob), 9, mtime=0))
    print('## joined', len(blob), 'bytes,', os.path.getsize(f'{OUT}/fleet.bin'), 'packed')
    sys.exit()

t0 = time.time()
if what in FOUND:
    import found
    m = found.Found(what)
    blob = Blob()
    head = {'fine': {k: blob.mesh(*g) for k, g in m.fine().items()}, 'track': round(m.track, 4), 'seat': [round(x, 3) for x in m.seat], 'axles': [round(z, 4) for z in m.axles],
            'radius': round(m.R, 3), 'plates': [[k, [round(float(x), 4) for x in at], w, h, round(tilt, 4)] for k, at, w, h, tilt in m.plates], 'riders': []}
    for k in ('near', 'far'):
        head[k] = blob.mesh(*m.level(k == 'far'))
    json.dump(head, open(f'{WORK}/{what}.json', 'w'))
    open(f'{WORK}/{what}.bin', 'wb').write(blob.b)
    print('##', what, 'fine', sum(x['tris'] for x in head['fine'].values()), 'near', head['near']['tris'], 'far', head['far']['tris'], round(time.time() - t0), 's')
    sys.exit()

if what == 'moto':
    import bike
    m = bike.Bike()
    blob = Blob()
    head = {'fine': {k: blob.mesh(*g) for k, g in m.fine().items()}, 'wheel': {k: blob.mesh(*g) for k, g in m.rim().items()}, 'axles': [round(z, 4) for z in m.axles], 'radius': round(m.R, 3)}
    for k in ('near', 'far'):
        head[k] = blob.mesh(*m.level(k == 'far'))
    json.dump(head, open(f'{WORK}/{what}.json', 'w'))
    open(f'{WORK}/{what}.bin', 'wb').write(blob.b)
    print('##', what, 'fine', sum(x['tris'] for x in head['fine'].values()), 'wheel', sum(x['tris'] for x in head['wheel'].values()), 'near', head['near']['tris'], 'far', head['far']['tris'], round(time.time() - t0), 's')
    sys.exit()

if what == 'sprayer':
    import sprayer
    blob = Blob()
    head = {'fine': {'all': blob.mesh(*sprayer.make())}}
    json.dump(head, open(f'{WORK}/{what}.json', 'w'))
    open(f'{WORK}/{what}.bin', 'wb').write(blob.b)
    print('##', what, head['fine']['all']['tris'], head['fine']['all']['min'], head['fine']['all']['max'])
    sys.exit()

import shape
from shape import thin, orient
m = importlib.import_module(what)
c = m.make()
blob = Blob()
tint = 0xffffff if what == 'van' else m.TINT
paint = lambda mat, col: mul(col, tint) if mat == 'fleetPaint' else col

by = {}
for p in c.parts:
    by.setdefault(MAT.get(p.mat, p.mat), []).append((p.v, p.n, np.full(len(p.v), paint(p.mat, p.col)), p.t))
head = {'fine': {k: blob.mesh(*merge(ps)[:4]) for k, ps in sorted(by.items())}, 'track': c.track, 'seat': [round(float(x), 3) for x in c.seat],
        'plates': [[k, [round(float(x), 4) for x in at], w, h, round(tilt, 4)] for k, at, w, h, tilt in c.plates],
        'riders': [[round(float(x), 3) for x in s] for s in getattr(c, 'riders', [])]}


def weld(v, t):
    q, inv = np.unique(np.round(v, 4), axis=0, return_inverse=True)
    t = inv.ravel()[t]
    return q, t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]


def flat(v, t, n):
    """Its own corners per face."""
    a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-12
    return v[t].reshape(-1, 3), np.repeat(a, 3, 0), np.arange(len(t) * 3).reshape(-1, 3)


# aTile.y: 1 paint, 2 glass, 0 the rest; 3 is ours, a lamp that glows at night (the loader gives it a lit tile).
KIND = {'fleetPaint': 1, 'carGlass': 2, 'lens': 3, 'glow': 3, 'headlamp': 3, 'taillamp': 3, 'amber': 3}
PLAIN = {'carGlass': 0x12181c, 'lens': 0xe4eaee, 'headlamp': 0xf2f4f6, 'taillamp': 0xb0161e, 'chrome': None}


def level(body, extra, far):
    ps = []
    panels = [p for p in c.panels if not (p[0] == 'lamp' and p[1] == 'trim')]
    if far:
        panels = [p for p in panels if p[0] not in ('vent', 'low', 'skirt') or p[0] == 'skirt']
    area = [np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1).sum() for _, _, _, v, t in panels]
    # Paint keeps the shape: it has most of the budget, the rest by the root of its size.
    share = np.array([(a ** .5) * (3.2 if p[0] == 'body' else 1) for a, p in zip(area, panels)])
    share = share / share.sum() * body
    for (name, mat, col, v, t), k in zip(panels, share):
        v, t = thin(v, t, max(4, int(k)))
        ps.append((v, c.normal(v), np.full(len(v), PLAIN.get(mat) or paint(mat, col)), t, np.full(len(v), KIND.get(mat, 0))))
    # Loose parts big enough to see from there, on the outside.
    loose = []
    for p in c.parts:
        if p.how == 'skin' or (p.how == 'strip' and p.mat != 'chrome') or p.mat in ('cloth', 'cabinLight', 'lens', 'mirror'):
            continue
        size = np.linalg.norm(p.v.max(0) - p.v.min(0))
        lit = p.mat in ('headlamp', 'glow', 'taillamp', 'amber')
        if size < (.05 if lit else .12) or (far and not (p.mat in ('headlamp', 'glow') and size > .06)):
            continue
        if not lit and c.at(p.v.astype(float)).mean() < -.012:
            continue
        loose.append((size, p))
    total = sum(s ** .7 for s, _ in loose) or 1
    for s, p in loose:
        v, t = weld(p.v.astype(float), p.t)
        if not len(t):
            continue
        v, t = thin(v, t, max(4 if far else 8, int(extra * s ** .7 / total)))
        # Which way a thinned part faces: as the whole one did.
        near = ((v[t].mean(1)[:, None] - p.v[None, ::max(1, len(p.v) // 200)]) ** 2).sum(2).argmin(1)
        want = p.n[::max(1, len(p.v) // 200)][near]
        a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        t = t.copy(); bad = (a * want).sum(1) < 0; t[bad] = t[bad][:, ::-1]
        v, n, t = flat(v, t, None)
        ps.append((v, n, np.full(len(v), PLAIN.get(p.mat) or paint(p.mat, p.col)), t, np.full(len(v), KIND.get(p.mat, 0))))
    # Dark inside, so nothing shows through under the arches; from afar the wheels too.
    L, R = m.L, m.R
    w = c.track - .13
    V, N, T = shape.box(0, R + .22, 0, w * 2, .62, L - .75)
    ps.append((V, N, np.full(len(V), 0x070708), T, np.zeros(len(V))))
    if far:
        for a in m.AXLES:
            for s in (-1, 1):
                at = (s * c.track, R, a - L / 2)
                for prof, col in (([(-.1, R), (.1, R), (.1, R * .62)], 0x1c1d1f), ([(.1, R * .62), (.1, .001)], 0x8d9094)):
                    V, N, T = shape.place(shape.lathe(prof, 7), at, x=(s, 0, 0))
                    ps.append((V, N, np.full(len(V), col), T, np.zeros(len(V))))
    V, N, C, T, F = merge(ps)
    a = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    return V, N, C, T[a > 1e-9], F


for k, far, b in (('near', False, NEAR[what]), ('far', True, FAR[what])):
    g = level(*b, far)
    head[k] = blob.mesh(*g)
    print('##', what, k, len(g[3]))
json.dump(head, open(f'{WORK}/{what}.json', 'w'))
open(f'{WORK}/{what}.bin', 'wb').write(blob.b)
print('##', what, 'fine', sum(x['tris'] for x in head['fine'].values()), 'in', len(head['fine']), 'meshes,', round(time.time() - t0), 's')
