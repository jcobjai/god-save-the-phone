"""
VEHICLES-REAL: Ned's hand sprayer, made over from a free model (CC BY, see ATTRIBUTION.md): real size, the palm at 0, the nozzle
towards -z, its bottle half see-through over the dye.
"""
import os
import numpy as np
import found
from found import Soup, rgb, srgb, tree_of
from bike import draped, merged
from shape import thin

SCALE, PALM, TRIS, DYE = .145, (.5, 1.55, 0), 3600, 1.02
ORANGE, BOTTLE, RED = 0xd9861c, 0xe6e2d8, 0xa3202c


def make():
    d = os.path.join(found.RAW, 'sprayer')
    got = found.read(os.path.join(d, next(f for f in sorted(os.listdir(d)) if f.endswith('.glb'))))
    total = sum(len(g[2]) ** .5 for g in got)
    out = []
    for name, mat, p, n, _, _, flat, _ in got:
        turn = lambda a: np.stack([-a[..., 2], a[..., 1], a[..., 0]], -1)
        P, N = turn((p - np.array(PALM)) * SCALE), turn(n)
        body = 'polySurface233' in name
        c = np.broadcast_to(rgb(BOTTLE if body else ORANGE if mat in ('phong1', 'phong5') else 0) if body or mat in ('phong1', 'phong5') else srgb(np.array(flat)), p.shape).copy()
        v, t = merged(P)
        v, t = thin(v, t, max(24, int(TRIS * len(p) ** .5 / total)))
        P, N, C = draped(v, t, (tree_of(Soup(P, N, c, np.full(len(P), 'x', dtype=object))), P), N, c)
        s = Soup(P, N, C, np.full(len(P), 'all', dtype=object), np.full(len(P), '', dtype=object))
        if body:
            low, high = s.split(lambda v: v[:, 1] - (DYE - PALM[1]) * SCALE)
            low.c[:] = rgb(RED)
            s = Soup.join([low, high])
        out.append(s)
    s = Soup.join(out)
    s = s.pick(found.seen(s, np.ones(len(s), bool), low=-1))
    return found.weld(s.p, s.n, s.c)
