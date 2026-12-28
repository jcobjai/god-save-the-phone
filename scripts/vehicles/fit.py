"""Fittings shared by the sculpted vehicles: arches, lamps, handles, seats, mirrors, words."""
import math
import bpy
import numpy as np
from shape import *

BLACK = 0x0c0c0d
GLASS_RUBBER = [(-0.016, 0.0005), (-0.013, 0.004), (0.004, 0.0045), (0.009, 0.0005)]


def put(c, mat, g, col=0xffffff):
    c.add(mat, *g, col)


def openings(c, axles, r, gap):
    """Wheel openings: cut out, a rolled lip, a dark liner, and the floor left open round the wheels."""
    for a in axles:
        c.side('hole', lambda q, a=a: np.hypot(q[:, 0] - a, q[:, 1] - r) - gap, face=0.2)
    c.m.drop('hole')


def lips(c, axles, r, gap, low, mat='fleetPaint', col=0xffffff, depth=0.05, inner=0.62, wide=0.012):
    for a in axles:
        t0 = math.asin(max(-1, min(1, (low - r) / gap)))
        th = np.linspace(t0, math.pi - t0, 44)
        for s in (-1, 1):
            p = np.stack([np.full_like(th, 2.0 * s), r + gap * np.sin(th), a - c.L / 2 + gap * np.cos(th)], 1)
            p = c.cast(p, (-s, 0, 0))
            p = p[~np.isnan(p[:, 0])]
            rad = p.copy(); rad[:, 0] = 0; rad -= np.array([0, r, a - c.L / 2]); rad /= np.linalg.norm(rad, axis=1, keepdims=True)
            out = np.array([s, 0, 0.0])
            ring = [(wide, 0.0008), (0.004, 0.005), (-0.003, 0.004), (-0.006, -depth)]
            for (a0, h0), (a1, h1) in zip(ring[:-1], ring[1:]):
                v0, v1 = p + rad * a0 + out * h0, p + rad * a1 + out * h1
                nn = -(rad * (h1 - h0) - out * (a1 - a0))
                nn = np.where(((nn * out).sum(1, keepdims=True) < 0) & (abs(h1 - h0) < abs(a1 - a0)), -nn, nn)
                if abs(h1 - h0) > abs(a1 - a0):
                    nn = -rad
                nn = nn / np.linalg.norm(nn, axis=1, keepdims=True)
                k = len(p); j = np.arange(k - 1)
                T = np.vstack([np.stack([j, j + k, j + 1], 1), np.stack([j + 1, j + k, j + k + 1], 1)])
                v = np.vstack([v0, v1]); n = np.vstack([nn, nn])
                c.add(mat, v, n, orient(v, T, n), col)
            # Liner: a dark half drum behind the wheel.
            x0, x1 = abs(p[:, 0]).min() - 0.02, inner
            k = len(th)
            v = np.vstack([np.stack([np.full(k, s * x), r + (gap + 0.012) * np.sin(th), a - c.L / 2 + (gap + 0.012) * np.cos(th)], 1) for x in (x0, x1)])
            n = np.tile(-np.stack([np.zeros(k), np.sin(th), np.cos(th)], 1), (2, 1))
            j = np.arange(k - 1)
            c.add('trim', v, n, orient(v, np.vstack([np.stack([j, j + k, j + 1], 1), np.stack([j + 1, j + k, j + k + 1], 1)]), n), 0x070707)
            g = np.vstack([[[s * x1, r, a - c.L / 2]], v[k:]])
            c.add('trim', g, np.tile([s, 0, 0], (len(g), 1)), orient(g, np.array([(0, i, i + 1) for i in range(1, k)]), np.tile([s, 0, 0.0], (len(g), 1))), 0x060606)


def round_lamp(c, x, y, u, r, n=(0, 0, -1), ring=0xd8dadd):
    """A round headlamp: bowl, bulb, ribbed lens, bright ring; faces along n."""
    n = np.array(n, float); n /= np.linalg.norm(n)
    at = np.array([x, y, u - c.L / 2])
    P = lambda g: place(g, at, x=n, y=(0, 1, 0))
    put(c, 'chrome', P(lathe([(-0.07, 0.02), (-0.062, r * 0.5), (-0.035, r * 0.85), (0.0, r * 0.97)], 28)), 0xffffff)
    put(c, 'headlamp', P(lathe([(-0.045, 0.0001), (-0.03, 0.024), (-0.012, 0.022), (-0.002, 0.0001)], 12)), 0xffffff)
    put(c, 'lens', P(lathe([(0.0, r * 0.98), (r * 0.16, r * 0.8), (r * 0.27, r * 0.45), (r * 0.31, 0.0001)], 28)), 0xffffff)
    put(c, 'chrome', P(lathe([(-0.02, r * 1.0), (0.008, r * 0.98), (0.014, r * 1.03), (0.008, r * 1.1), (-0.02, r * 1.12)], 32)), ring)


def blob(c, name, at, size, mat, col, tris=160, lift=0.006, rim=None, on=('body',)):
    """A lamp let into the skin where an ellipsoid meets it."""
    a, s = np.array(at, float), np.array(size, float)
    c.m.cut(name, lambda v: (np.linalg.norm((v - a) / s, axis=1) - 1) * s.min(), lambda q, n: np.linalg.norm((q - a) / s, axis=1) < 1.6, on)
    c.todo.append((name, mat, col, tris, lift, rim))


def handle(c, u, y, s, col=0x101011, mat='trim', w=0.17):
    p, n = c.on(u, y, 'side', s)
    along = np.array([0, 0, 1.0])
    put(c, 'trim', place(box(0, 0, 0, w * 0.82, 0.05, 0.004, 0.0015, 1), p + n * 0.001, x=along, y=(0, 1, 0)), 0x050505)
    put(c, mat, place(box(0, 0, 0, w, 0.028, 0.018, 0.008), p + n * 0.026, x=along, y=(0, 1, 0)), col)
    for e in (-1, 1):
        put(c, mat, place(box(0, 0, 0, 0.022, 0.026, 0.026, 0.005, 1), p + n * 0.013 + along * e * w * 0.42, x=along, y=(0, 1, 0)), col)


def mirror(c, u, y, s, w=0.2, h=0.15, col=0xffffff, mat='fleetPaint', reach=0.13):
    p, n = c.on(u, y, 'side', s)
    m = p + np.array([s * (reach + w / 2 - 0.02), 0.03, -0.02])
    put(c, 'trim', tube([p - n * 0.01, p + np.array([s * reach * 0.5, 0.0, -0.01]), m + np.array([-s * w * 0.25, -h * 0.3, 0])], 0.02, 8), BLACK)
    g = box(0, 0, 0, w, h, 0.1, 0.045, 4)
    # Rounder ahead than behind.
    V = g[0].copy(); f = np.clip(-V[:, 2] / 0.05, 0, 1); V[:, 0] *= 1 - 0.18 * f; V[:, 1] *= 1 - 0.2 * f
    put(c, mat, place((V, g[1], g[2]), m), col)
    q = m + np.array([0, 0, 0.0515])
    put(c, 'mirror', sheet(outline3([(-w * .42, -h * .4, .03), (w * .42, -h * .4, .03), (w * .42, h * .4, .03), (-w * .42, h * .4, .03)], q), (0, 0, 1)), 0xffffff)


def outline3(pts, at, axes=((1, 0, 0), (0, 1, 0))):
    P = outline(pts, 4)
    return np.array(at) + P[:, :1] * np.array(axes[0], float) + P[:, 1:] * np.array(axes[1], float)


def seat(c, x, floor, u, w=0.5, col=0x26272b, mat='cloth', back=0.62, head=True, face=1, base=0.3):
    """A chair; face 1 looks ahead."""
    z = u - c.L / 2
    put(c, 'trim', box(x, floor + base * 0.4, z, w * 0.7, base * 0.8, 0.36, 0.02, 1), 0x141415)
    put(c, mat, box(x, floor + base + 0.03, z - face * 0.02, w, 0.15, 0.5, 0.05), col)
    lean = 0.2 * face
    up = np.array([0, math.cos(lean), math.sin(lean)])
    b = np.array([x, floor + base + 0.08, z + face * 0.24])
    put(c, mat, place(box(0, 0, 0, w * 0.96, back, 0.13, 0.05), b + up * back / 2, x=(1, 0, 0), y=up), col)
    if head:
        put(c, mat, place(box(0, 0, 0, 0.26, 0.18, 0.1, 0.04), b + up * (back + 0.13), x=(1, 0, 0), y=up), col)
        for e in (-0.06, 0.06):
            put(c, 'chrome', tube([b + up * back * 0.95 + np.array([e, 0, 0]), b + up * (back + 0.08) + np.array([e, 0, 0])], 0.006, 5), 0x999999)


def wheel_steer(c, x, y, u, r=0.19, tilt=0.5):
    at = np.array([x, y, u - c.L / 2])
    n = np.array([0, math.sin(tilt), math.cos(tilt)])
    e1, e2 = np.array([1.0, 0, 0]), np.cross(n, [1.0, 0, 0])
    a = np.linspace(0, 2 * np.pi, 26, endpoint=False)
    put(c, 'trim', tube(at + r * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2), 0.015, 7, True), 0x101011)
    for t in (0.1, math.pi - 0.1, 1.5 * math.pi):
        put(c, 'trim', tube([at - n * 0.02, at + r * (math.cos(t) * e1 + math.sin(t) * e2)], 0.012, 5), 0x161617)
    put(c, 'trim', place(lathe([(-0.05, 0.05), (0.01, 0.05), (0.02, 0.0001)], 16), at, x=n, y=e2), 0x151516)
    put(c, 'trim', tube([at - n * 0.02, at - n * 0.3], 0.025, 7), 0x101011)


def words(text, size, at, right, up, depth=0.0):
    """Letters as flat shapes (Blender's own face, open licence)."""
    cu = bpy.data.curves.new('w', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.resolution_u = text, size, 'CENTER', 'CENTER', 3
    ob = bpy.data.objects.new('w', cu)
    bpy.context.collection.objects.link(ob)
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    me.calc_loop_triangles()
    V = np.array([v.co[:] for v in me.vertices]); T = np.array([t.vertices[:] for t in me.loop_triangles])
    bpy.data.objects.remove(ob)
    V[:, 2] = 0
    V[:, :2] -= (V[:, :2].min(0) + V[:, :2].max(0)) / 2
    R, U = np.array(right, float), np.array(up, float)
    n = np.cross(R, U)
    W = np.array(at) + V[:, :1] * R + V[:, 1:2] * U
    N = np.tile(n, (len(W), 1))
    return W, N, orient(W, T, N)


def finish(c):
    for name, mat, col, tris, lift, rim in c.todo:
        if rim:
            c.rim(name, 'trim' if rim == 'trim' else 'chrome', [(-0.004, 0.004 + lift), (0.004, 0.004), (0.008, 0.0005)], BLACK if rim == 'trim' else 0xcccccc, 0.025)
        c.skin(name, mat, tris, col, lift)
