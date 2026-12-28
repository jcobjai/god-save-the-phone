"""
VEHICLES-REAL: free models (CC BY, see ATTRIBUTION.md) made over into the game's own fleet. Only the bodywork is kept: badges,
number plates, wheels, tyres' words and engines go. Pictures become corner colours, cut finer where the picture changes, so
the game loads none. Space is shape.py's: x right, y up, nose at -z, metres.
"""
import math, os
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector

RAW = os.environ.get('FOUND', '')


class Soup:
    """Triangles, each with its own corners: places, normals, colours, and a material name."""

    def __init__(self, p, n, c, mat, tag=None):
        self.p, self.n, self.c, self.mat = p, n, c, mat
        self.tag = tag if tag is not None else np.full(len(p), '', dtype=object)

    def __len__(self):
        return len(self.p)

    def pick(self, k):
        return Soup(self.p[k], self.n[k], self.c[k], self.mat[k], self.tag[k])

    @staticmethod
    def join(ss):
        ss = [s for s in ss if len(s)]
        return Soup(*(np.concatenate([getattr(s, k) for s in ss]) for k in ('p', 'n', 'c', 'mat', 'tag')))

    def split(self, dist, where=None):
        """Cut along dist = 0 (of corner places, n x 3): (inside, outside)."""
        d = dist(self.p.reshape(-1, 3)).reshape(-1, 3)
        d = np.where(np.abs(d) < 1e-5, 1e-5, d)
        if where is not None:
            d[~where] = 1
        s = d < 0
        k = s.sum(1)
        inside, outside = [self.pick(k == 3)], [self.pick(k == 0)]
        for one, lone in ((True, k == 1), (False, k == 2)):
            i = np.where(lone)[0]
            if not len(i):
                continue
            q = s[i] if one else ~s[i]
            j = q.argmax(1)
            o = np.stack([j, (j + 1) % 3, (j + 2) % 3], 1)
            g = lambda a: np.take_along_axis(a[i], o[:, :, None], 1)
            D = np.take_along_axis(d[i], o, 1)
            t1, t2 = D[:, 0] / (D[:, 0] - D[:, 1]), D[:, 0] / (D[:, 0] - D[:, 2])
            A = [g(a) for a in (self.p, self.n, self.c)]
            m1 = [a[:, 0] + t1[:, None] * (a[:, 1] - a[:, 0]) for a in A]
            m2 = [a[:, 0] + t2[:, None] * (a[:, 2] - a[:, 0]) for a in A]
            tip = Soup(*[np.stack([a[:, 0], x, y], 1) for a, x, y in zip(A, m1, m2)], self.mat[i], self.tag[i])
            rest = [Soup(*[np.stack([x, a[:, 1], a[:, 2]], 1) for a, x in zip(A, m1)], self.mat[i], self.tag[i]),
                    Soup(*[np.stack([x, a[:, 2], y], 1) for a, x, y in zip(A, m1, m2)], self.mat[i], self.tag[i])]
            (inside if one else outside).append(tip)
            (outside if one else inside).extend(rest)
        return Soup.join(inside) if any(map(len, inside)) else self.pick(k < 0), Soup.join(outside) if any(map(len, outside)) else self.pick(k < 0)

    def area(self):
        return np.linalg.norm(np.cross(self.p[:, 1] - self.p[:, 0], self.p[:, 2] - self.p[:, 0]), axis=1) / 2


class Picture:
    def __init__(self, img):
        w, h = img.size
        a = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(a)
        self.a, self.w, self.h = a.reshape(h, w, 4), w, h

    def at(self, uv, r=1):
        x, y = np.floor(uv[..., 0] % 1 * self.w).astype(int), np.floor(uv[..., 1] % 1 * self.h).astype(int)
        s = 0
        for i in range(-r, r + 1):
            for j in range(-r, r + 1):
                s = s + self.a[(y + j) % self.h, (x + i) % self.w]
        return s / (2 * r + 1) ** 2


_pics = {}


def pic(node_input):
    """The picture feeding an input, if any, through whatever multiplies or splits it."""
    if not node_input.is_linked:
        return None
    todo = [node_input.links[0].from_node]
    while todo:
        n = todo.pop()
        if n.type == 'TEX_IMAGE':
            if n.image.name not in _pics:
                _pics[n.image.name] = Picture(n.image)
            return _pics[n.image.name]
        todo += [l.from_node for i in n.inputs for l in i.links]
    return None


def read(path):
    """Every mesh: (object name, material name, places, normals, uv, base picture or colour, metal picture)."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=path)
    out = []
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        me = o.data
        me.calc_loop_triangles()
        W = np.array(o.matrix_world)
        V = np.array([v.co[:] for v in me.vertices]) @ W[:3, :3].T + W[:3, 3]
        T = np.array([t.vertices[:] for t in me.loop_triangles])
        Lp = np.array([t.loops[:] for t in me.loop_triangles])
        N = np.empty(len(me.loops) * 3, np.float32)
        me.corner_normals.foreach_get('vector', N)
        N = N.reshape(-1, 3) @ np.linalg.inv(W[:3, :3])
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        uv = None
        if me.uv_layers:
            uv = np.empty(len(me.loops) * 2, np.float32)
            me.uv_layers.active.data.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2)[Lp]
        p, n = V[T], N[Lp]
        # Blender's up is z: turned to the game's, y up.
        yup = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)
        p, n = yup(p), yup(n)
        if np.linalg.det(W[:3, :3]) < 0:
            p, n, uv = p[:, ::-1], n[:, ::-1], None if uv is None else uv[:, ::-1]
        m = me.materials[0]
        b = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None) if m else None
        base = pic(b.inputs['Base Color']) if b else None
        flat = tuple(b.inputs['Base Color'].default_value[:3]) if b else (1, 1, 1)
        out.append((o.name, m.name if m else '', p, n, uv, base, flat, pic(b.inputs['Metallic']) if b else None))
    return out


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def paint(p, n, uv, base, flat, metal, fine, tol=0.07):
    """Corner colours (as seen, 0 to 1) off a picture; a triangle is halved, down to `fine` m, while its picture changes."""
    if base is None or uv is None or not len(p):
        c = np.broadcast_to(srgb(np.array(flat)), p.shape).copy()
        return p, n, c, np.zeros(len(p))
    done = []
    W = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3, 1 / 3, 1 / 3]])
    todo = (p, n, uv)
    for _ in range(40):
        p, n, uv = todo
        if not len(p):
            break
        s = base.at(np.einsum('kc,tcd->tkd', W, uv))[..., :3]
        e = np.stack([np.linalg.norm(p[:, (i + 1) % 3] - p[:, i], axis=1) for i in range(3)], 1)
        go = ((s.max(1) - s.min(1)).max(1) > tol) & (e.max(1) > fine)
        k = ~go
        # The colour of a corner is taken a little inside its own triangle, so a hard edge stays hard.
        inner = uv[k] * .8 + uv[k].mean(1, keepdims=True) * .2
        done.append((p[k], n[k], base.at(inner)[..., :3], metal.at(uv[k].mean(1))[..., 2] if metal else np.zeros(k.sum())))
        p, n, uv, e = p[go], n[go], uv[go], e[go]
        j = e.argmax(1)
        o = np.stack([j, (j + 1) % 3, (j + 2) % 3], 1)[:, :, None]
        A = [np.take_along_axis(a, o, 1) for a in (p, n, uv)]
        M = [(a[:, 0] + a[:, 1]) / 2 for a in A]
        todo = tuple(np.concatenate([np.stack([a[:, 0], m, a[:, 2]], 1), np.stack([m, a[:, 1], a[:, 2]], 1)]) for a, m in zip(A, M))
    return tuple(np.concatenate([d[i] for d in done]) for i in range(4))


def seen(s, blocks, rays=48, low=-.02):
    """Which triangles anybody standing about could see, from the side they face; glass hides nothing."""
    P = s.p[blocks]
    tree = BVHTree.FromPolygons(P.reshape(-1, 3).tolist(), np.arange(len(P) * 3).reshape(-1, 3).tolist())
    k = np.arange(rays) + .5
    y = low + (1 - low) * k / rays
    a = np.pi * (1 + 5 ** .5) * k
    r = np.sqrt(np.maximum(0, 1 - y * y))
    D = np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
    out = np.zeros(len(s), bool)
    face = np.cross(s.p[:, 1] - s.p[:, 0], s.p[:, 2] - s.p[:, 0])
    face /= np.linalg.norm(face, axis=1, keepdims=True) + 1e-12
    for i in range(len(s)):
        mid = s.p[i].mean(0)
        for at in (mid, *(s.p[i] * .8 + mid * .2)):
            o = at + face[i] * .003
            for d in D[D @ face[i] > .02]:
                if tree.ray_cast(Vector(o), Vector(d))[0] is None:
                    out[i] = True
                    break
            if out[i]:
                break
    return out


def weld(p, n, c):
    """Corners shared again: (places, normals, colours 0xRRGGBB, triangles)."""
    C = np.round(np.clip(c, 0, 1) * 255).astype(np.int64)
    C = (C[..., 0] << 16 | C[..., 1] << 8 | C[..., 2]).reshape(-1, 1)
    key = np.hstack([np.round(p.reshape(-1, 3) * 1e4), np.round(n.reshape(-1, 3) * 60), C]).astype(np.int64)
    _, at, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    t = inv.reshape(-1, 3)
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return p.reshape(-1, 3)[at], n.reshape(-1, 3)[at], C[at, 0], t


# How each is made over. `size`: overall scale, then along. Everything else is read off the model. `drop`: a box, in the model's own space, whose
# small loose pieces go (a name on a grille).
SPECS = {
    'car': dict(file='ace', size=(1.04, 1.052), near=1500, far=325, drop=((1.84, .6, -.29), (1.88, .64, -.17))),
    'saloon': dict(file='kiri', size=(.975, 1), near=1500, far=360),
    'suv': dict(file='urban', size=(.975, 1), near=1470, far=310),
    'estate': dict(file='sigil', size=(.975, 1), near=1430, far=255),
    'patrol': dict(file='sigil', size=(.975, 1), near=1100, far=150, livery='patrol'),
    'truck': dict(file='lct', size=(.887, 1), near=1500, far=300, height=.02),
}
SPOTS = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, .2], [.2, 2, 2], [2, .2, 2]], float)
SPOTS /= SPOTS.sum(1, keepdims=True)
# From a sitting hip to over the crown (m).
HEAD = .9
NAVY, YELLOW, WHITE = 0x1f3c94, 0xf2d21a, 0xf4f5f6
rgb = lambda h: np.array([(h >> s) & 255 for s in (16, 8, 0)]) / 255


def flat_soup(g, mat, col, tag=''):
    v, n, t = g
    return Soup(v[t], n[t], np.broadcast_to(rgb(col), (len(t), 3, 3)).copy(), np.full(len(t), mat, dtype=object), np.full(len(t), tag, dtype=object))


def tree_of(s):
    return BVHTree.FromPolygons(s.p.reshape(-1, 3).tolist(), np.arange(len(s) * 3).reshape(-1, 3).tolist())


def kind_of(name, mat):
    """Which of the game's materials a piece is, or None to leave it off."""
    n, m = name.lower(), mat.lower()
    if any(k in n for k in ('wheelstock', 'caliper', 'badge', 'suspension')) or any(k in m for k in ('plate', 'badge', 'tire')):
        return None
    if 'transp' in m:
        return 'lamps' if 'headlight' in n or 'taillight' in n else 'carGlass'
    if 'lights_and_glass' in m:
        return 'back' if ('brake' in n or 'reverse' in n) else 'amber' if 'blinker' in n else 'bowl'
    if 'interior' in m:
        return 'inside'
    return 'fleetPaint' if 'bodymat' in m else 'trim'


class Found:
    def __init__(self, build):
        S = self.spec = SPECS[build]
        folder = os.path.join(RAW, S['file'])
        got = read(os.path.join(folder, next(f for f in os.listdir(folder) if f.endswith('.glb'))))
        k, long = S['size']
        mid = [np.concatenate([a[2].reshape(-1, 3) for a in got if kind_of(a[0], a[1]) == 'fleetPaint'])]
        x0 = (mid[0][:, 0].min() + mid[0][:, 0].max()) / 2

        def turn(p, n):
            # Nose to -z, and left-hand drive turned over to right.
            q = np.stack([-p[..., 2] * k, p[..., 1] * k, -(p[..., 0] - x0) * k * long], -1)
            m = np.stack([-n[..., 2], n[..., 1], -n[..., 0] / long], -1)
            m /= np.linalg.norm(m, axis=-1, keepdims=True) + 1e-12
            return q[:, ::-1], m[:, ::-1]

        fine, plain = [], []
        wheels, self.marks = [], {}
        for name, mat, p, n, uv, base, flat, metal in got:
            if 'drop' in S:
                a, b = np.array(S['drop'])
                keep = ~((p > a) & (p < b)).all((1, 2))
                p, n, uv = p[keep], n[keep], uv[keep]
            p, n = turn(p, n)
            uv = None if uv is None else uv[:, ::-1]
            low = name.lower()
            if 'wheelstock' in low:
                wheels.append((p.reshape(-1, 3).min(0), p.reshape(-1, 3).max(0)))
            if 'plate' in mat.lower():
                q = p.reshape(-1, 3)
                self.marks['front' if q[:, 2].mean() < 0 else 'back'] = (q.min(0) + q.max(0)) / 2, n.reshape(-1, 3).mean(0)
            if 'steering' in low:
                q = p.reshape(-1, 3); self.wheel = q.min(0), q.max(0)
            what = kind_of(name, mat)
            if what is None:
                continue
            if what == 'fleetPaint':
                P, N, C, M = p, n, np.ones_like(p), np.zeros(len(p))
            elif what == 'carGlass' or (what == 'lamps' and p[..., 2].mean() < 0):
                P, N, C, M = p, n, np.ones_like(p), np.zeros(len(p))
            else:
                P, N, C, M = paint(p, n, uv, base, flat, metal, .03 if what == 'inside' else .007 if what in ('lamps', 'back') else .013, .2 if what == 'inside' else .13)
            m = np.full(len(P), what, dtype=object)
            tone = C.mean(1)
            if what == 'trim':
                m[(M > .5) & (tone.mean(1) > .3)] = 'chrome'
            if what == 'inside':
                m[:] = 'trim'
                C = np.clip(C * 1.25 + .02, 0, 1)
            if what in ('lamps', 'back', 'amber', 'bowl'):
                r, g, b = tone.T
                red, orange = (r > g * 1.6) & (r > .05), (r > b * 1.7) & (g > b * 1.15) & (r > .2)
                if what == 'lamps':
                    behind = p.reshape(-1, 3)[:, 2].mean() > 0
                    m[:] = 'chrome' if behind else 'glassware'
                    if behind:
                        m[orange] = 'amber'; m[red & ~orange] = 'taillamp'
                    else:
                        C[:] = 1
                elif what == 'amber':
                    m[:] = 'amber'
                elif what == 'back':
                    m[:] = 'chrome'; m[orange] = 'amber'; m[red & ~orange] = 'taillamp'
                    m[(~red) & (~orange) & (tone.mean(1) > .45)] = 'headlamp'
                else:
                    m[:] = 'trim'; m[tone.mean(1) > .28] = 'chrome'
                    m[orange & (tone.mean(1) > .2)] = 'amber'
            fine.append(Soup(P, N, C, m, np.full(len(P), 'in' if what == 'inside' else what, dtype=object)))
        s = Soup.join(fine)
        # A lens at the front is never red, and a signal is amber here whatever the picture has.
        s.mat[(s.mat == 'taillamp') & (s.p[..., 2].mean(1) < 0)] = 'amber'
        k = s.mat == 'amber'
        s.c[k] = rgb(0xd07818) * np.clip(.4 + 1.6 * s.c[k].max(2, keepdims=True), .4, 1.2)
        # What is behind an opaque lens stays behind it.
        inner = (s.tag == 'back') & (s.p[..., 2].mean(1) > 0)
        s.p[inner] -= np.stack([np.sign(s.p[inner][..., 0]) * .008, np.zeros_like(s.p[inner][..., 0]), np.full_like(s.p[inner][..., 0], .014)], -1)
        face = np.cross(s.p[:, 1] - s.p[:, 0], s.p[:, 2] - s.p[:, 0])
        face /= np.linalg.norm(face, axis=1, keepdims=True) + 1e-12
        none = np.linalg.norm(s.n, axis=2) < .5
        s.n[none] = np.repeat(face[:, None], 3, 1)[none]
        s = s.pick(s.area() > 1e-8)
        lo = min(a[1] for a, _ in wheels)
        s.p[..., 1] -= lo
        self.L = float(s.p[..., 2].max() - s.p[..., 2].min())
        off = (s.p[..., 2].max() + s.p[..., 2].min()) / 2
        s.p[..., 2] -= off
        for a, b in wheels: a -= (0, lo, off); b -= (0, lo, off)
        self.marks = {k: (a - (0, lo, off), n / np.linalg.norm(n)) for k, (a, n) in self.marks.items()}
        self.wheel = [a - (0, lo, off) for a in self.wheel]
        zs = sorted((a[2] + b[2]) / 2 for a, b in wheels)
        self.axles = [float(np.mean(zs[:2])), float(np.mean(zs[2:]))]
        self.R = float(np.mean([(b[1] - a[1]) / 2 for a, b in wheels]))
        self.track = float(np.mean([max(abs(a[0]), abs(b[0])) for a, b in wheels])) - .111
        self.whole = s.pick(s.tag != 'in')
        glass = np.isin(s.mat, ('carGlass', 'glassware'))
        s = s.pick(seen(s, ~glass) | glass)
        self.shell = s.pick(seen(s, np.ones(len(s), bool), 32) & (s.tag != 'in'))
        self.s = s
        body = s.pick(s.mat == 'fleetPaint')
        self.skin = tree_of(body)
        self.bulbs()
        self.extra = []
        self.words = []
        if S.get('livery') == 'patrol':
            self.patrol()
        self.plates = []
        for k, (at, n) in self.marks.items():
            d = np.sign(at[2])
            tilt = math.asin(max(-.6, min(.6, n[1] if n[2] * d > 0 else -n[1])))
            self.plates.append([k, at + np.array([0, 0, d * .012]), .5, .108, tilt])
        self.sit()

    def bulbs(self):
        """A round lamp in the middle of each headlight's bowl, which is what is lit by night."""
        from shape import lathe, place
        b = self.s.pick((self.s.tag == 'bowl') & (self.s.p[..., 2].mean(1) < -self.L / 4) & (self.s.p[..., 1].mean(1) > .5))
        tree = tree_of(b)
        for x in (-1, 1):
            q = b.p.reshape(-1, 3); q = q[q[:, 0] * x > .3]
            mid = (q.min(0) + q.max(0)) / 2
            hit = tree.ray_cast(Vector((mid[0], mid[1], -self.L)), Vector((0, 0, 1)))[0]
            z = hit.z if hit else mid[2]
            r = min(.05, (q[:, 1].max() - q[:, 1].min()) * .36)
            g = lathe([(0, r), (.008, r * .85), (.013, r * .5), (.015, .0001)], 20)
            self.s = Soup.join([self.s, flat_soup(place(g, (mid[0], mid[1], z - .004), x=(0, 0, -1)), 'headlamp', 0xffffff, 'bulb')])

    def sit(self):
        """The driver's place, behind the wheel, on the seat found under it."""
        a, b = self.wheel
        x, z = (a[0] + b[0]) / 2, b[2] + .4
        inside = self.s.pick(self.s.tag == 'in')
        hit = tree_of(inside).ray_cast(Vector((x, (a[1] + b[1]) / 2, z)), Vector((0, -1, 0)))[0]
        top = hit.y if hit else a[1] - .2
        # Low enough for a head under the roof, whatever the cushion says.
        roof = float(self.on((x, 4, z + .05), (0, -1, 0))[0][1])
        self.seat = [float(x), float(z), min(float(top + .11), roof - HEAD)]
        print('## seat', [round(v, 2) for v in self.seat], 'wheel', a.round(2), b.round(2), 'axles', self.axles, 'r', round(self.R, 3), 'track', round(self.track, 3), 'long', round(self.L, 2))

    # City Patrol, invented: two rows of squares along the flanks, the word on the doors and the bonnet, a bar on the roof.
    def patrol(self):
        shape = __import__('shape')
        self.band = (.56, .73)
        a = self.on((-2.5, .7, 0), (1, 0, 0))
        y = float(self.on((0, 3, -.25), (0, -1, 0))[0][1])
        for mat, x, w, h, up, col in (('trim', 0, 1.2, .045, 0, 0x18191b), ('beaconBlue', -.33, .5, .09, .045, 0xffffff), ('beaconRed', .33, .5, .09, .045, 0xffffff), ('chrome', 0, .14, .08, .045, 0xdfe3e6)):
            self.extra.append(flat_soup(shape.box(x, y + up + h / 2 - .005, -.25, w, h, .27, .03 if up else .015), mat, col))
        for side in (-1, 1):
            self.word('CITY PATROL', .2, (side * 2.5, .455, .12), (0, 0, -side), (0, 1, 0), (-side, 0, 0))
        # Backwards, for the mirror ahead.
        self.word('PATROL', .24, (0, 3, -1.45), (1, 0, 0), (0, 0, -1), (0, -1, 0), True)

    def on(self, o, d):
        p, n, *_ = self.skin.ray_cast(Vector(o), Vector(d))
        assert p is not None, (o, d)
        return np.array(p), np.array(n)

    def word(self, text, size, at, right, up, d, flip=False):
        import fit
        V, _, T = fit.words(text, size, (0, 0, 0), right, up)
        if flip:
            V = V * (1 - 2 * np.abs(np.array(right)))
        # Long strokes are cut so they lie along the bodywork.
        s = Soup(V[T], np.zeros((len(T), 3, 3)), np.broadcast_to(rgb(NAVY), (len(T), 3, 3)).copy(), np.full(len(T), 'trim', dtype=object))
        axis = int(np.argmax(np.abs(right)))
        for k in (axis, int(np.argmax(np.abs(up)))):
            for c in np.arange(-1, 1, .05):
                a, b = s.split(lambda p: p[:, k] - c)
                s = Soup.join([a, b])
        P, N = s.p.reshape(-1, 3).copy(), np.zeros((len(s) * 3, 3))
        for i in range(len(P)):
            p, n = self.on(P[i] + np.array(at), d)
            n = n if n @ np.array(d) < 0 else -n
            P[i], N[i] = p + n * .005, n
        s.p, s.n = P.reshape(-1, 3, 3), N.reshape(-1, 3, 3)
        f = np.cross(s.p[:, 1] - s.p[:, 0], s.p[:, 2] - s.p[:, 0])
        bad = (f * s.n.mean(1)).sum(1) < 0
        s.p[bad] = s.p[bad][:, ::-1]; s.n[bad] = s.n[bad][:, ::-1]
        self.words.append(s)

    def dress(self, s, far=False):
        """The livery, cut into painted bodywork at any level."""
        if self.spec.get('livery') != 'patrol':
            return s
        skin = s.mat == 'fleetPaint'
        rest, p = s.pick(~skin), s.pick(skin)
        p.c[:] = rgb(WHITE)
        y0, y1 = self.band
        half = (y0 + y1) / 2
        out = []
        f = np.cross(p.p[:, 1] - p.p[:, 0], p.p[:, 2] - p.p[:, 0])
        side = (np.abs(f[:, 0]) > .35 * np.linalg.norm(f, axis=1)) & (np.abs(p.p[..., 0]).max(1) > .6)
        end = self.L / 2 - .5
        a, no = p.pick(side), p.pick(~side)
        out = [no]
        for cut in (lambda v: y0 - v[:, 1], lambda v: v[:, 1] - y1, lambda v: -end - v[:, 2], lambda v: v[:, 2] - end):
            a, no = a.split(cut)
            out.append(no)
        for row, (l, h) in enumerate(((y0, half), (half, y1))):
            b, a = a.split(lambda v: v[:, 1] - h) if row == 0 else (a, a)
            step = .38 if far else .19
            for i, z in enumerate(np.arange(-self.L / 2 - .1, self.L / 2 + .1, step)):
                q, b = b.split(lambda v: v[:, 2] - (z + step))
                q.c[:] = rgb(NAVY if (i + row) % 2 else YELLOW)
                out.append(q)
                if not len(b):
                    break
        return Soup.join([rest, *out])

    def fine(self):
        s = Soup.join([self.dress(self.s), *self.extra, *self.words])
        out = {}
        for m in sorted(set(s.mat)):
            q = s.pick(s.mat == m)
            out[m] = weld(q.p, q.n, q.c)
        return out

    def wrap(self, h=.02):
        """A closed, even skin over the outside, laid on the bodywork: (places, triangles)."""
        if hasattr(self, 'wrapped'):
            return self.wrapped
        import openvdb
        q = self.whole
        lo = q.p.reshape(-1, 3).min(0) - 4 * h
        n = np.ceil((q.p.reshape(-1, 3).max(0) + 4 * h - lo) / h).astype(int) + 1
        wall = np.zeros(n, bool)
        # Every triangle dotted finely enough to leave no gap.
        long = np.max([np.linalg.norm(q.p[:, (i + 1) % 3] - q.p[:, i], axis=1) for i in range(3)], 0)
        for k in range(1, int(long.max() / (h * .6)) + 2):
            who = q.p[np.ceil(long / (h * .6)).astype(int) == k]
            if len(who):
                for i in range(k + 1):
                    for j in range(k + 1 - i):
                        at = who[:, 0] + (who[:, 1] - who[:, 0]) * i / k + (who[:, 2] - who[:, 0]) * j / k
                        wall[tuple(np.round((at - lo) / h).astype(int).T)] = True
        # A floor, so the outside stays out.
        X, Z = (lo[0] + h * np.arange(n[0])), (lo[2] + h * np.arange(n[2]))
        y0, y1 = (int((self.R + a - lo[1]) / h) for a in (.04, .5 if self.L > 5 else .16))
        clear = np.min([np.abs(Z - a) for a in self.axles], 0) > self.R + .1
        wall[:, y0:y1 + 1] |= ((np.abs(X) < self.track + .06)[:, None] & (np.abs(Z) < self.L / 2 - .2)[None] & (clear[None] | (np.abs(X) < self.track - .15)[:, None]))[:, None]

        def grow(a):
            b = a.copy()
            for x in range(3):
                i, j = [slice(None)] * 3, [slice(None)] * 3
                i[x], j[x] = slice(1, None), slice(None, -1)
                b[tuple(i)] |= a[tuple(j)]; b[tuple(j)] |= a[tuple(i)]
            return b
        thick = grow(grow(wall))
        out = np.zeros(n, bool); out[0] = out[-1] = True; out[:, -1] = True; out[:, 0] = True; out[:, :, 0] = out[:, :, -1] = True
        while True:
            more = grow(out) & ~thick
            if (more == out).all():
                break
            out = more
        out = grow(out)
        f = np.where(grow(out), 1.0, -1.0).astype(np.float32)
        for x in range(3):
            f = (np.roll(f, 1, x) + 2 * f + np.roll(f, -1, x)) / 4
        g = openvdb.FloatGrid(1.0); g.copyFromArray(f)
        v, quads = g.convertToQuads(0.0)
        v = v * h + lo
        t = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]).astype(np.int64)
        # Facing out.
        m, e = v[t].mean(1), np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        c = np.clip(np.round((m + e / (np.linalg.norm(e, axis=1, keepdims=True) + 1e-12) * 1.6 * h - lo) / h).astype(int), 0, n - 1)
        if (~grow(out)[tuple(c.T)]).mean() > .5:
            t = t[:, ::-1]
        # The one body; not whatever is shut up inside it.
        used, inv = np.unique(t, return_inverse=True)
        v, t = v[used], inv.reshape(-1, 3)
        lab = np.arange(len(v))
        while True:
            m = lab[t].min(1)
            new = lab.copy()
            for i in range(3):
                np.minimum.at(new, t[:, i], m)
            new = new[new]
            if (new == lab).all():
                break
            lab = new
        most = np.bincount(lab[t[:, 0]]).argmax()
        used, inv = np.unique(t[lab[t[:, 0]] == most], return_inverse=True)
        v, t = v[used], inv.reshape(-1, 3)
        # Laid on the bodywork while it is still fine, then eased, so thinning has clean ground to work on.
        tree = tree_of(self.shell)
        for _ in range(2):
            for i in range(len(v)):
                p, _, _, d = tree.find_nearest(Vector(v[i]))
                if p is not None and d < .07:
                    v[i] = p
            for k in (.5, -.52, .5, -.52):
                total, count = np.zeros_like(v), np.zeros(len(v))
                for a, b in ((0, 1), (1, 2), (2, 0)):
                    np.add.at(total, t[:, a], v[t[:, b]]); np.add.at(count, t[:, a], 1)
                v = v + k * (total / count[:, None] - v)
        self.wrapped = v, t
        return self.wrapped

    @staticmethod
    def shade(P, tree, of):
        """Normals for thinned triangles, off the model they came from."""
        N = np.empty_like(P)
        face = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        face /= np.linalg.norm(face, axis=1, keepdims=True) + 1e-12
        for i in range(len(P)):
            for j in range(3):
                k = tree.find_nearest(Vector(P[i, j] * .8 + P[i].mean(0) * .2))[2]
                N[i, j] = of.n[k, np.linalg.norm(of.p[k] - P[i, j], axis=1).argmin()]
        away = np.abs((N * face[:, None]).sum(2)) < .55
        N[away] = np.repeat(face[:, None], 3, 1)[away]
        return N

    @staticmethod
    def whole_bits(v, t, least):
        """Without the pieces smaller than `least` m across."""
        par = np.arange(len(v))

        def root(a):
            while par[a] != a:
                par[a] = par[par[a]]; a = par[a]
            return a
        for a, b, c in t:
            par[root(a)] = root(b); par[root(b)] = root(c)
        g = np.array([root(a) for a in t[:, 0]])
        keep = np.zeros(len(t), bool)
        for i in np.unique(g):
            keep[g == i] = np.linalg.norm(np.ptp(v[t[g == i]].reshape(-1, 3), axis=0)) > least
        used, inv = np.unique(t[keep], return_inverse=True)
        return v[used], inv.reshape(-1, 3)

    def level(self, far):
        """One mesh for the plain fleet: outside only, thinned, colours a corner each and what each is made of."""
        from shape import box, lathe, place, thin
        S = self.spec
        shell = self.shell
        like = {'chrome': 'trim', 'glassware': 'headlamp'}
        mats = np.array([like.get(m, m) for m in shell.mat], dtype=object)
        z = shell.p[..., 2].mean(1)
        mats[np.isin(shell.tag, ('bowl', 'lamps')) & (z < 0) & (mats != 'amber')] = 'headlamp'
        mats[np.isin(shell.tag, ('back', 'lamps')) & (z > 0) & (far | (mats != 'amber'))] = 'taillamp'
        # The hull: closed, so it never parts.
        v, t = thin(*self.wrap(), S['far' if far else 'near'])
        tree = tree_of(shell)
        P = v[t]
        f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        P = P[(np.linalg.norm(f, axis=1) > 1e-8) & ~((P[..., 1].max(1) < self.R) & (f[:, 1] < 0))]
        m, C = np.full(len(P), 'fleetPaint', dtype=object), np.ones_like(P)
        for i in range(len(P)):
            near = [tree.find_nearest(Vector(a @ P[i]))[2] for a in SPOTS]
            dark = [k for k in near if mats[k] == 'trim']
            if len(dark) >= 5:
                m[i], C[i] = 'trim', shell.c[dark].mean((0, 1))
        out = [Soup(P, self.shade(P, tree, shell), C, m)]
        # Glass and lamps are the model's own, laid over it.
        for m, col, most, lift in (('carGlass', 0x12181c, 80 if far else 260, .016), ('headlamp', 0xdfe3e6, 20 if far else 70, .02), ('taillamp', 0xa8141c, 24 if far else 80, .02), ('amber', 0xd07818, 0 if far else 30, .024)):
            q = shell.pick((mats == m) & (np.abs(z) > (self.L * .3 if m != 'carGlass' else 0)))
            if not len(q) or not most:
                continue
            V, inv = np.unique(np.round(q.p.reshape(-1, 3), 3), axis=0, return_inverse=True)
            T = inv.reshape(-1, 3)
            T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
            V, T = self.whole_bits(V, T, .16)
            V, T = thin(V, T, most)
            P = V[T]
            N = self.shade(P, tree_of(q), q)
            f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
            bad = (f * N.mean(1)).sum(1) < 0
            P[bad], N[bad] = P[bad][:, ::-1], N[bad][:, ::-1]
            out.append(Soup(P + N * lift, N, np.broadcast_to(rgb(col), P.shape).copy(), np.full(len(P), m, dtype=object)))
        s = Soup.join(out)
        s = self.dress(s, far)
        more = [s]
        if self.extra:
            more += self.bar()
        if far:
            for a in self.axles:
                for x in (-1, 1):
                    for prof, col in (([(-.1, self.R), (.1, self.R), (.1, self.R * .62)], 0x1c1d1f), ([(.1, self.R * .62), (.1, .001)], 0x8d9094)):
                        more.append(flat_soup(place(lathe(prof, 7), (x * self.track, self.R, a), x=(x, 0, 0)), 'dark', col))
        s = Soup.join(more)
        s = s.pick(s.area() > 1e-8)
        kind = {'fleetPaint': 1, 'carGlass': 2, 'headlamp': 3, 'taillamp': 3, 'amber': 3, 'beacon': 3}
        V, N, C, T, F = [], [], [], [], []
        at = 0
        for m in sorted(set(s.mat)):
            q = s.pick(s.mat == m)
            v, n, c, t = weld(q.p, q.n, q.c)
            V.append(v); N.append(n); C.append(c); T.append(t + at); F.append(np.full(len(v), kind.get(m, 0))); at += len(v)
        return np.vstack(V), np.vstack(N), np.concatenate(C), np.vstack(T), np.concatenate(F)

    def bar(self):
        from shape import box
        y = float(self.on((0, 3, -.25), (0, -1, 0))[0][1])
        return [flat_soup(box(x, y + .06, -.25, w, .13, .26), 'beacon', c) for x, w, c in ((-.33, .5, 0x1c5cff), (.33, .5, 0xe0202c))]
