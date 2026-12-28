import sys, os, importlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shape, look
name, out = sys.argv[sys.argv.index('--') + 1:][:2]
t = time.time()
m = importlib.import_module(name)
c = m.make()
tris = sum(len(p.t) for p in c.parts)
print('##', name, 'triangles', tris, 'in', round(time.time() - t, 1), 's')
by = {}
for p in c.parts: by[p.mat] = by.get(p.mat, 0) + len(p.t)
print('##', by)
look.build(c.parts + look.wheels(m, c), m.TINT)
look.shoot(out + '/' + name, [v for v in m.VIEWS if len(sys.argv) < sys.argv.index('--') + 4 or v[0] in sys.argv[-1]])
