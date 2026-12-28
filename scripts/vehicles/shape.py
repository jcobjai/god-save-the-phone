"""
VEHICLES-REAL: our own bodywork, sculpted. A body is a field (negative inside) made of curves for its top, plan and ends; it is
meshed finely, cut into panels, glass and openings along outlines drawn from the side, front or back, and thinned.
Space is the game's: x to the vehicle's right, y up, z back (nose at -L/2), metres. `u` is metres from the nose.
"""
import math
import bpy, bmesh
import numpy as np
import openvdb


def table(pts):
    """A smooth curve through points, monotone between them."""
    p = np.array(pts, float)
    x, y = p[:, 0], p[:, 1]
    h = np.diff(x)
    s = np.diff(y) / h
    m = np.zeros(len(x))
    m[0], m[-1] = s[0], s[-1]
    for i in range(1, len(x) - 1):
        if s[i - 1] * s[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / s[i - 1] + b / s[i])
    X = np.linspace(x[0], x[-1], 1200)
    i = np.clip(np.searchsorted(x, X) - 1, 0, len(h) - 1)
    t = (X - x[i]) / h[i]
    Y = (2 * t**3 - 3 * t**2 + 1) * y[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (3 * t**2 - 2 * t**3) * y[i + 1] + (t**3 - t**2) * h[i] * m[i + 1]
    return lambda v: np.interp(v, X, Y)


def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * 0.25


def smin(a, b, k):
    return -smax(-a, -b, k)


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(v, at, wide):
    return np.exp(-(((v - at) / wide) ** 2))


class Mesh:
    """Triangles with a label each."""

    def __init__(self, v, t, lab=None):
        self.v, self.t = v, t
        self.lab = np.full(len(t), 'body', dtype=object) if lab is None else lab

    def part(self, name):
        t = self.t[self.lab == name]
        used, inv = np.unique(t, return_inverse=True)
        return self.v[used], inv.reshape(-1, 3)

    def cut(self, name, dist, where, on=('body',)):
        """Everything with dist < 0 becomes `name`, split exactly along dist = 0, for faces `where(centre, normal)` says."""
        v, t = self.v, self.t
        c = v[t].mean(1)
        n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        ok = where(c, n) & np.isin(self.lab, on)
        d = np.full(len(v), 9.0)
        ids = np.unique(t[ok])
        d[ids] = dist(v[ids])
        d[np.abs(d) < 5e-4] = -5e-4
        s = d[t] < 0
        k = s.sum(1)
        keep = ~ok | (k == 0)
        full = ok & (k == 3)
        cross = np.where(ok & (k > 0) & (k < 3))[0]
        out_t, out_l = [t[keep], t[full]], [self.lab[keep], np.full(full.sum(), name, dtype=object)]
        verts = [v]
        made = {}
        new = []
        base = len(v)

        def mid(a, b):
            key = (a, b) if a < b else (b, a)
            if key not in made:
                f = d[key[0]] / (d[key[0]] - d[key[1]])
                made[key] = base + len(new)
                new.append(v[key[0]] + f * (v[key[1]] - v[key[0]]))
            return made[key]

        tt, ll = [], []
        for i in cross:
            a, b, c3 = t[i]
            q = s[i]
            lone = q if k[i] == 1 else ~q
            j = int(np.argmax(lone))
            a, b, c3 = t[i][j], t[i][(j + 1) % 3], t[i][(j + 2) % 3]
            ab, ac = mid(a, b), mid(a, c3)
            one, two = (name, self.lab[i]) if k[i] == 1 else (self.lab[i], name)
            tt += [(a, ab, ac), (ab, b, c3), (ab, c3, ac)]
            ll += [one, two, two]
        if tt:
            out_t.append(np.array(tt)); out_l.append(np.array(ll, dtype=object)); verts.append(np.array(new))
        self.v = np.concatenate(verts)
        self.t = np.concatenate(out_t)
        self.lab = np.concatenate(out_l)

    def drop(self, name):
        k = self.lab != name
        self.t, self.lab = self.t[k], self.lab[k]

    def edge(self, name, pitch=0.03):
        """The outlines round a label, as loops of points, inside kept on the left."""
        t = self.t[self.lab == name]
        e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
        have = {tuple(x) for x in e.tolist()}
        nxt = {}
        for a, b in have:
            if (b, a) not in have:
                nxt.setdefault(a, []).append(b)
        loops = []
        while nxt:
            a = next(iter(nxt))
            loop = [a]
            while nxt.get(loop[-1]):
                b = nxt[loop[-1]].pop()
                if not nxt[loop[-1]]:
                    del nxt[loop[-1]]
                if b == loop[0]:
                    break
                loop.append(b)
            p = self.v[loop]
            if len(p) > 8 and np.linalg.norm(np.diff(p, axis=0), axis=1).sum() > 0.2:
                loops.append(even(p, pitch, True))
        return [l for l in loops if len(l) > 6]


def even(p, pitch, closed, soft=2):
    p = np.asarray(p, float)
    if closed:
        p = np.vstack([p, p[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    n = max(4, int(round(s[-1] / pitch)))
    at = np.linspace(0, s[-1], n + (0 if closed else 1), endpoint=not closed)
    q = np.stack([np.interp(at, s, p[:, i]) for i in range(3)], 1)
    for _ in range(soft):
        if closed:
            q = 0.5 * q + 0.25 * (np.roll(q, 1, 0) + np.roll(q, -1, 0))
        else:
            q[1:-1] = 0.5 * q[1:-1] + 0.25 * (q[2:] + q[:-2])
    return q


def outline(pts, arc=7):
    """Corners [a, b, radius] to a dense rounded polygon."""
    P = [np.array(p[:2], float) for p in pts]
    R = [p[2] if len(p) > 2 else 0 for p in pts]
    out = []
    n = len(P)
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        if R[i] <= 0:
            out.append(b)
            continue
        u, w = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        half = math.acos(max(-1, min(1, float(u @ w)))) / 2
        cut = min(R[i] / math.tan(half), 0.48 * np.linalg.norm(a - b), 0.48 * np.linalg.norm(c - b))
        p, q = b + u * cut, b + w * cut
        for j in range(arc + 1):
            t = j / arc
            out.append((1 - t) ** 2 * p + 2 * t * (1 - t) * (b * 0.94 + (p + q) * 0.03) + t * t * q)
    return np.array(out)


def poly(pts):
    """Signed distance to a closed polygon (negative inside), for (n, 2) points."""
    P = outline(pts)
    A, B = P, np.roll(P, -1, 0)

    def f(q):
        best = np.full(len(q), 1e9)
        inside = np.zeros(len(q), bool)
        for a, b in zip(A, B):
            e = b - a
            w = q - a
            t = np.clip((w @ e) / (e @ e + 1e-12), 0, 1)
            best = np.minimum(best, ((w - t[:, None] * e) ** 2).sum(1))
            c = ((a[1] > q[:, 1]) != (b[1] > q[:, 1]))
            inside ^= c & (q[:, 0] < (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1] + 1e-15) + a[0])
        d = np.sqrt(best)
        return np.where(inside, -d, d)
    return f


class Part:
    def __init__(self, mat, v, n, t, col, smooth=None):
        self.mat, self.v, self.n, self.t, self.col = mat, np.asarray(v, np.float32), np.asarray(n, np.float32), np.asarray(t, np.int64), col


class Car:
    def __init__(self, name, length, field, box, voxel=0.012):
        self.name, self.L, self.f, self.parts, self.panels, self.plates, self.todo = name, length, field, [], [], [], []
        lo, hi = np.array(box[0]), np.array(box[1])
        n = np.ceil((hi - lo) / voxel).astype(int) + 1
        ax = [lo[i] + voxel * np.arange(n[i]) for i in range(3)]
        g = np.empty(n, np.float32)
        for i in range(0, n[0], 16):
            X, Y, Z = np.meshgrid(ax[0][i:i + 16], ax[1], ax[2], indexing='ij')
            g[i:i + 16] = field(X, Y, Z)
        grid = openvdb.FloatGrid(1.0)
        grid.copyFromArray(np.clip(g, -0.2, 0.2))
        v, q = grid.convertToQuads(0.0)
        v = v * voxel + lo
        t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int64)
        m = Mesh(v.astype(float), t)
        m.v = self.snap(m.v)
        a = v[t]
        nn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
        if (nn * self.normal(a.mean(1))).sum() < 0:
            m.t = t[:, ::-1]
        self.m = m
        print('##', name, 'mesh', len(m.t), flush=True)

    def at(self, p):
        return self.f(p[:, 0], p[:, 1], p[:, 2])

    def normal(self, p, e=0.004):
        g = np.stack([self.at(p + e * d) - self.at(p - e * d) for d in np.eye(3)], 1)
        return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-12)

    def snap(self, p, times=3):
        for _ in range(times):
            e = 0.003
            g = np.stack([self.at(p + e * d) - self.at(p - e * d) for d in np.eye(3)], 1) / (2 * e)
            p = p - (self.at(p) / np.maximum((g * g).sum(1), 0.2))[:, None] * g
        return p

    def z(self, u):
        return u - self.L / 2

    # Cuts, drawn in (u, y) from the side or (x, y) from the front or back.
    def side(self, name, pts, sides=(-1, 1), on=('body',), face=0.35):
        f = pts if callable(pts) else poly(pts)
        for s in sides:
            self.m.cut(name, lambda v: f(np.stack([v[:, 2] + self.L / 2, v[:, 1]], 1)), lambda c, n: (c[:, 0] * s > 0) & (n[:, 0] * s > face), on)

    def end(self, name, pts, front=True, on=('body',), face=0.2, near=1.6):
        f = pts if callable(pts) else poly(pts)
        s = -1 if front else 1
        self.m.cut(name, lambda v: f(v[:, :2]), lambda c, n: (n[:, 2] * s > face) & (c[:, 2] * s > self.L / 2 - near), on)

    how = ''

    def add(self, mat, v, n, t, col=0xffffff):
        self.parts.append(Part(mat, v, n, t, col))
        self.parts[-1].how = self.how

    def skin(self, name, mat, tris, col=0xffffff, lift=0.0, thick=0.0):
        """A labelled panel, thinned to about `tris`, with the body's own normals."""
        v, t = self.m.part(name)
        if not len(t):
            print('## nothing in', name); return
        self.panels.append((name, mat, col, v, t))
        v, t = thin(v, t, tris)
        n = self.normal(v)
        # Thinning may leave a corner whose normal faces away from its face: harmless, but keep the winding true.
        self.how = 'skin'
        self.add(mat, v + n * lift, n, t, col)
        self.how = ''

    def rim(self, name, mat, profile, col=0x0c0c0d, pitch=0.03, keep=None):
        """A strip along a label's outline: `profile` is (out from the panel, off the skin) points, across the strip."""
        for loop in self.m.edge(name, pitch):
            if keep and not keep(loop):
                continue
            self.sweep(mat, loop, profile, col, True)

    def sweep(self, mat, p, profile, col=0x0c0c0d, closed=False, onskin=True, up=None):
        p = np.asarray(p, float)
        if onskin:
            p = self.snap(p)
            n = self.normal(p)
        else:
            n = np.tile(np.asarray(up if up is not None else (0, 1, 0), float), (len(p), 1))
        d = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12
        b = np.cross(d, n)
        b /= np.linalg.norm(b, axis=1, keepdims=True) + 1e-12
        if not onskin:
            n = np.cross(b, d)
        prof = np.asarray(profile, float)
        self.how = 'strip'
        # Flat facets across, smooth along.
        for i in range(len(prof) - 1):
            (a0, c0), (a1, c1) = prof[i], prof[i + 1]
            v0, v1 = p + b * a0 + n * c0, p + b * a1 + n * c1
            nn = -b * (c1 - c0) + n * (a1 - a0)
            nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
            k = len(p)
            v = np.vstack([v0, v1])
            j = np.arange(k if closed else k - 1)
            j2 = (j + 1) % k
            t = np.vstack([np.stack([j, j + k, j2], 1), np.stack([j2, j + k, j2 + k], 1)])
            self.add(mat, v, np.vstack([nn, nn]), orient(v, t, np.vstack([nn, nn])), col)
        self.how = ''

    def seam(self, pts, view='side', s=1, pitch=0.05, w=0.004, col=0x050506):
        """A shut line: a dark gap with its two rolled edges, along (u, y) or (x, y) points laid on the skin."""
        P = np.asarray(pts, float)
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        at = np.linspace(0, d[-1], max(3, int(d[-1] / pitch)))
        a, b = np.interp(at, d, P[:, 0]), np.interp(at, d, P[:, 1])
        if view == 'side':
            p = self.cast(np.stack([np.full_like(a, 2.0 * s), b, a - self.L / 2], 1), (-s, 0, 0))
        elif view == 'top':
            p = self.cast(np.stack([a, np.full_like(a, 5.0), b - self.L / 2], 1), (0, -1, 0))
        else:
            f = -1 if view == 'front' else 1
            p = self.cast(np.stack([a, b, np.full_like(a, f * (self.L / 2 + 0.6))], 1), (0, 0, -f))
        p = p[~np.isnan(p[:, 0])]
        if len(p) < 3:
            return
        self.sweep('trim', p, [(-w, 0.0012), (w, 0.0012)], col)
        # The rolled edges catch the light: slim strips of paint turned towards the gap.
        for e in (-1, 1):
            self.sweep('fleetPaint' if self.paint is None else self.paint, p, sorted([(e * (w + 0.005), 0.0011), (e * w, -0.0012)]), self.colour)

    paint = None
    colour = 0xffffff

    def cast(self, p, d):
        """March rays to the skin."""
        d = np.asarray(d, float)
        p = p.astype(float).copy()
        hit = np.zeros(len(p), bool)
        for _ in range(240):
            f = self.at(p)
            hit |= f < 0.0006
            p[~hit] += d * np.maximum(f[~hit] * 0.55, 0.0012)[:, None]
        p[~hit] = np.nan
        return p

    def on(self, a, b, view='side', s=1):
        """One point of the skin and its normal."""
        if view == 'side':
            p = self.cast(np.array([[2.0 * s, b, a - self.L / 2]]), (-s, 0, 0))
        elif view == 'top':
            p = self.cast(np.array([[a, 5.0, b - self.L / 2]]), (0, -1, 0))
        else:
            f = -1 if view == 'front' else 1
            p = self.cast(np.array([[a, b, f * (self.L / 2 + 0.6)]]), (0, 0, -f))
        return p[0], self.normal(p)[0]


def orient(v, t, n):
    a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    bad = (a * n[t].mean(1)).sum(1) < 0
    t = t.copy()
    t[bad] = t[bad][:, ::-1]
    return t


def thin(v, t, tris):
    if len(t) <= tris:
        return v, t
    me = bpy.data.meshes.new('t')
    me.from_pydata(v.tolist(), [], t.tolist())
    ob = bpy.data.objects.new('t', me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = tris / len(t)
    mod.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    e.calc_loop_triangles()
    V = np.array([x.co[:] for x in e.vertices])
    T = np.array([x.vertices[:] for x in e.loop_triangles])
    bpy.data.objects.remove(ob)
    return V, T


# Plain parts, each returning (vertices, normals, triangles).
def from_bm(bm, sharp=0.6):
    """Smooth across shallow edges only."""
    bm.normal_update()
    V, N, T = [], [], []
    for f in bm.faces:
        fv = []
        for l in f.loops:
            n = np.zeros(3)
            for g in l.vert.link_faces:
                if g.normal.dot(f.normal) > math.cos(sharp):
                    n += np.array(g.normal) * g.calc_area()
            fv.append(len(V))
            V.append(l.vert.co[:])
            N.append(n / (np.linalg.norm(n) + 1e-12))
        for i in range(1, len(fv) - 1):
            T.append((fv[0], fv[i], fv[i + 1]))
    bm.free()
    return np.array(V), np.array(N), np.array(T)


def box(x, y, z, w, h, d, r=0.0, seg=2):
    """Centred at (x, y, z)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = (v.co.x * w, v.co.y * h, v.co.z * d)
    if r > 0:
        r = min(r, 0.49 * min(w, h, d))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, profile=0.5, affect='EDGES')
    V, N, T = from_bm(bm, 0.9 if r > 0 else 0.3)
    return V + np.array([x, y, z]), N, T


def lathe(prof, n=32, axis='x', sharp=0.7):
    """Turned: profile is (along the axis, radius)."""
    V, N, T = [], [], []
    a = np.linspace(0, 2 * np.pi, n + 1)
    for (p0, r0), (p1, r1) in zip(prof[:-1], prof[1:]):
        k = len(V)
        dn = np.array([-(r1 - r0), p1 - p0], float)
        dn /= np.linalg.norm(dn) + 1e-12
        for p, r in ((p0, r0), (p1, r1)):
            for t in a:
                V.append((p, r * math.cos(t), r * math.sin(t)))
                N.append((dn[0], dn[1] * math.cos(t), dn[1] * math.sin(t)))
        m = n + 1
        for i in range(n):
            T += [(k + i, k + m + i, k + i + 1), (k + i + 1, k + m + i, k + m + i + 1)]
    V, N, T = np.array(V), np.array(N), np.array(T)
    # Smooth between runs that meet gently.
    key = np.round(V, 5)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    out = N.copy()
    order = {}
    for i, g in enumerate(inv):
        order.setdefault(g, []).append(i)
    for ids in order.values():
        if len(ids) > 1:
            for i in ids:
                s = sum((N[j] for j in ids if N[j] @ N[i] > math.cos(sharp)), np.zeros(3))
                out[i] = s / (np.linalg.norm(s) + 1e-12)
    area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    T = T[area > 1e-9]
    return V, out, orient(V, T, out)


def tube(p, r, n=8, closed=False):
    p = np.asarray(p, float)
    d = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12
    # A frame carried along from point to point, so it neither twists nor fails where the tube turns upright.
    ref = np.eye(3)[int(np.argmin(np.abs(d[0])))]
    b = np.empty_like(d)
    for i in range(len(d)):
        ref = ref - d[i] * (ref @ d[i])
        ref = ref / np.linalg.norm(ref)
        b[i] = ref
    c = np.cross(b, d)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    N = (b[:, None] * np.cos(a)[None, :, None] + c[:, None] * np.sin(a)[None, :, None])
    V = p[:, None] + N * r
    k = len(p)
    T = []
    for i in range(k if closed else k - 1):
        for j in range(n):
            q, w = i * n + j, i * n + (j + 1) % n
            q2, w2 = ((i + 1) % k) * n + j, ((i + 1) % k) * n + (j + 1) % n
            T += [(q, w, q2), (w, w2, q2)]
    V, N = V.reshape(-1, 3), N.reshape(-1, 3)
    return V, N, orient(V, np.array(T), N)


def place(g, at=(0, 0, 0), x=None, y=None, scale=(1, 1, 1)):
    """Moves a part; `x` / `y` are where its own x and y axes go."""
    V, N, T = g
    X = np.array(x if x is not None else (1, 0, 0), float)
    X /= np.linalg.norm(X)
    Y = np.array(y if y is not None else (0, 1, 0), float)
    Y = Y - X * (X @ Y)
    Y /= np.linalg.norm(Y)
    R = np.stack([X, Y, np.cross(X, Y)])
    s = np.array(scale, float)
    n = N / s
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return (V * s) @ R + np.array(at), n @ R, T


def sheet(pts, normal):
    """A flat convex panel."""
    V = np.array(pts, float)
    N = np.tile(np.array(normal, float) / np.linalg.norm(normal), (len(V), 1))
    T = np.array([(0, i, i + 1) for i in range(1, len(V) - 1)])
    return V, N, orient(V, T, N)
