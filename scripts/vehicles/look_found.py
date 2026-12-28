"""Stills of a made-over model: `-- <build> <out> [fine|near|far] [views]`, with FOUND the folder of the originals."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, look, found
from shape import Part
a = sys.argv[sys.argv.index('--') + 1:]
name, out, level = a[0], a[1], a[2] if len(a) > 2 else 'fine'
t0 = time.time()
m = found.Found(name)
m.AXLES = [z + m.L / 2 for z in m.axles]
parts = []
if level == 'fine':
    for mat, (v, n, c, t) in m.fine().items():
        print('##', name, mat, len(t))
        parts.append(Part(mat, v, n, t, c))
else:
    v, n, c, t, f = m.level(level == 'far')
    print('##', name, level, len(t))
    for k, mat in ((0, 'trim'), (1, 'fleetPaint'), (2, 'mirror'), (3, 'chrome')):
        q = t[f[t[:, 0]] == k]
        parts.append(Part(mat, v, n, q, c))
print('##', name, sum(len(p.t) for p in parts), 'in', round(time.time() - t0, 1), 's')
look.build(parts + (look.wheels(m, m) if level != 'far' else []), {'car': 0x7f8a92, 'saloon': 0x5b6b5a, 'suv': 0x8c2f22, 'estate': 0x24406a, 'truck': 0xe2dfd6}.get(name, 0xffffff))
V = [('a', (-3.4, 1.7, -4.4), (0, .62, -.1), 42), ('b', (3.6, 1.9, 4.4), (0, .62, .1), 42), ('c', (1.0, 1.25, -4.2), (0.1, .72, 0), 55), ('d', (2.6, 1.5, -.6), (.3, .85, -.35), 45)]
if name == 'truck':
    V = [(k, tuple(1.35 * x for x in e), (c[0], c[1] + .6, c[2]), l) for k, e, c, l in V]
look.shoot(out + '/' + name + '-' + level, [v for v in V if len(a) < 4 or v[0] in a[3]], (760, 470), 16)
