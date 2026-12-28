"""Stills of the Patrol's motorbike: `-- <out> [fine|near|far] [views]`, with FOUND the folder of the originals."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import look, bike
from shape import Part
a = sys.argv[sys.argv.index('--') + 1:]
out, level = a[0], a[1] if len(a) > 1 else 'fine'
t0 = time.time()
b = bike.Bike()
parts = []
if level == 'fine':
    for mat, (v, n, c, t) in b.fine().items():
        print('##', mat, len(t))
        parts.append(Part(mat, v, n, t, c))
if level != 'far':
    for m in sorted(set(b.wheel.mat)):
        q = b.wheel.pick(b.wheel.mat == m)
        v, n, c, t = bike.found.weld(q.p, q.n, q.c)
        parts += [Part(m, v + (0, 0, z - b.axles[0]), n, t, c) for z in b.axles]
if level != 'fine':
    v, n, c, t, f = b.level(level == 'far')
    print('##', level, len(t))
    for k, mat in ((0, 'trim'), (1, 'fleetPaint'), (2, 'mirror'), (3, 'chrome')):
        parts.append(Part(mat, v, n, t[f[t[:, 0]] == k], c))
print('##', sum(len(p.t) for p in parts), 'in', round(time.time() - t0, 1), 's')
look.build(parts, 0xffffff)
V = [('a', (-1.9, 1.3, -2.3), (0, .65, -.05), 48), ('b', (2.0, 1.4, 2.2), (0, .65, .05), 48), ('c', (.35, 1.1, -2.9), (0, .75, 0), 60), ('d', (3.1, .9, 0), (0, .68, 0), 48)]
look.shoot(out + '/bike-' + level, [v for v in V if len(a) < 3 or v[0] in a[2]], (900, 675), 16)
