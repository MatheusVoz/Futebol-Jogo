# Transforma o manequim articulado (Universal Animation Library, Quaternius, CC0) em um corpo humano liso e leve,
# e reamostra as animações usadas no jogo. Uso: python3 corpo.py <pasta glTF> <saida.json>
import json, sys, base64, numpy as np
from scipy import ndimage; from scipy.spatial import cKDTree; from skimage import measure; import trimesh, fast_simplification
D = sys.argv[1]; g = json.load(open(D + '/AnimationLibrary_Godot_Standard.gltf')); B = open(D + '/AnimationLibrary_Godot_Standard.bin', 'rb').read()
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); n = NC[a['type']]; t = np.dtype(CT[a['componentType']])
    r = np.frombuffer(B, t, a['count'] * n, o).reshape(-1, n).astype(np.float64); return r / np.iinfo(t).max if a.get('normalized') else r
N = g['nodes']; name = [n.get('name') for n in N]; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def qm(q):
    x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def mq(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t+1)*2; return np.array([(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4])
    i = int(np.argmax(np.diag(m))); j, k = (i+1)%3, (i+2)%3; s = np.sqrt(max(1e-12, 1+m[i,i]-m[j,j]-m[k,k]))*2; q = np.zeros(4); q[i] = s/4; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s; q[3] = (m[k,j]-m[j,k])/s; return q
sk = g['skins'][0]; J = sk['joints']; ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); bind = np.linalg.inv(ibm)
P, I, W, K, off = [], [], [], [], 0
for p in g['meshes'][0]['primitives']:
    a = p['attributes']; v = acc(a['POSITION']); P.append(v); K.append(acc(a['JOINTS_0']).astype(int)); W.append(acc(a['WEIGHTS_0'])); I.append(acc(p['indices']).astype(int).reshape(-1, 3) + off); off += len(v)
P = np.concatenate(P); I = np.concatenate(I); K = np.concatenate(K); W = np.concatenate(W); jn = [name[j] for j in J]
print('caixa', P.min(0), P.max(0)); [print(n, bind[i][:3, 3].round(3)) for i, n in enumerate(jn) if 'f_' not in n and 'thumb' not in n]
dom = K[np.arange(len(K)), W.argmax(1)]; hand = np.array(['f_' in n or 'thumb' in n or 'hand' in n for n in jn]); isH = hand[dom]
# volume: preenche a nuvem densa da superfície e suaviza, sumindo com as juntas do manequim
h = 0.0085; far = isH & (np.abs(P[:, 0]) > 0.79); body = I[~far[I].all(1)]; m = trimesh.Trimesh(P, body, process=False); S, _ = trimesh.sample.sample_surface(m, 900000, seed=3)
lo = P.min(0) - 0.08; dim = np.ceil((P.max(0) - lo + 0.08) / h).astype(int); vol = np.zeros(dim, bool); ix = ((S - lo) / h).astype(int); vol[tuple(ix.T)] = True
solto = ndimage.binary_closing(vol, iterations=1); vol = ndimage.binary_closing(vol, iterations=4); yh = int((1.5 - lo[1]) / h); vol[:, yh:] = solto[:, yh:]; vol = ndimage.binary_fill_holes(vol)
for a in range(3):  # fecha fatias abertas nas pontas
    s = np.moveaxis(vol, a, 0); s[:] = [ndimage.binary_fill_holes(x) for x in s]
f = ndimage.gaussian_filter(vol.astype(np.float32), 2.0); V, F, _, _ = measure.marching_cubes(f, 0.5); V = V * h + lo + h / 2
M = trimesh.Trimesh(V, F); M = max(M.split(only_watertight=False), key=lambda q: len(q.faces)); trimesh.smoothing.filter_taubin(M, iterations=24)
v, t = fast_simplification.simplify(M.vertices.astype(np.float32), M.faces, target_count=8600); t = t[:, ::-1] if trimesh.Trimesh(v, t).volume < 0 else t; print('corpo', len(v), len(t))
# mãos originais (dedos de verdade), simplificadas à parte
hv, ht = [], []; H = I[isH[I].all(1)]
hm = trimesh.Trimesh(P, H, process=True); hm.merge_vertices(merge_tex=True, merge_norm=True); q, r = fast_simplification.simplify(np.asarray(hm.vertices, np.float32), np.asarray(hm.faces), target_count=2000); print('maos', len(q), len(r))
nb = len(v); v = np.concatenate([v, q]); t = np.concatenate([t, r + nb]); bm = trimesh.Trimesh(v, t, process=False)
# pesos: média dos vizinhos mais próximos do manequim
tree = cKDTree(P); d, ni = tree.query(v, k=12); w = 1 / (d + 0.004) ** 2; Z = np.zeros((len(v), len(J)))
for a in range(12):
    for b in range(4): np.add.at(Z, (np.arange(len(v)), K[ni[:, a], b]), w[:, a] * W[ni[:, a], b])
Z /= Z.sum(1, keepdims=True); L = [[] for _ in v]
for a, b, c in t[: ]: L[a] += [b, c]; L[b] += [a, c]; L[c] += [a, b]
for _ in range(5): Z2 = np.array([Z[x].mean(0) if x else Z[i] for i, x in enumerate(L)]); Z[:nb] = Z[:nb] * 0.45 + Z2[:nb] * 0.55
o = np.argsort(-Z, 1)[:, :4]; ww = np.take_along_axis(Z, o, 1); ww /= ww.sum(1, keepdims=True)
nrm = trimesh.Trimesh(v, t, process=False).vertex_normals
def b64(a, ty): return base64.b64encode(np.asarray(a).astype(ty).tobytes()).decode()
# animações: rotação de mundo (rel. ao repouso) de cada osso a 24 qps
idx = {j: i for i, j in enumerate(J)}
def world(loc):
    out = {}
    def go(i):
        if i in out: return out[i]
        n = N[i]; T, Rq, s = loc.get(i, (None, None, None)); T = np.array(n.get('translation', [0, 0, 0])) if T is None else T; Rq = np.array(n.get('rotation', [0, 0, 0, 1])) if Rq is None else Rq
        m4 = np.eye(4); m4[:3, :3] = qm(Rq / np.linalg.norm(Rq)); m4[:3, 3] = T; out[i] = (go(par[i]) @ m4) if i in par else m4; return out[i]
    return [go(j) for j in J]
def sample(times, vals, x, rot):
    i = np.clip(np.searchsorted(times, x) - 1, 0, len(times) - 1); k = min(i + 1, len(times) - 1); u = 0 if k == i else np.clip((x - times[i]) / (times[k] - times[i]), 0, 1); a, b = vals[i], vals[k]
    if rot and a @ b < 0: b = -b
    return a * (1 - u) + b * u
CL = {'Punch_Enter': 24, 'Punch_Jab': 30, 'Punch_Cross': 30, 'Hit_Chest': 30, 'Hit_Head': 30, 'Idle_Loop': 12, 'Jog_Fwd_Loop': 24, 'Sprint_Loop': 24, 'Roll': 24, 'Death01': 24, 'Jump_Start': 24, 'Jump_Loop': 8, 'Jump_Land': 24, 'Dance_Loop': 24, 'Spell_Simple_Enter': 24, 'Spell_Simple_Idle_Loop': 8, 'Spell_Simple_Shoot': 30, 'Sword_Attack': 24}
BR = [bind[i][:3, :3] for i in range(len(J))]; clips = {}
for an in g['animations']:
    if an['name'] not in CL: continue
    ch = {}; dur = 0
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; tt = acc(s['input'])[:, 0]; vv = acc(s['output']); vv = vv[1::3] if s.get('interpolation') == 'CUBICSPLINE' else vv; ch[(c['target']['node'], c['target']['path'])] = (tt, vv); dur = max(dur, tt[-1])
    n = int(round(dur * CL[an['name']])) + 1; Q = []; HP = []
    for x in np.linspace(0, dur, n):
        loc = {}
        for (nd, pa), (tt, vv) in ch.items():
            cur = list(loc.get(nd, (None, None, None))); cur[{'translation': 0, 'rotation': 1, 'scale': 2}[pa]] = sample(tt, vv, x, pa == 'rotation'); loc[nd] = tuple(cur)
        wd = world(loc); Q.append([mq(wd[i][:3, :3] @ BR[i].T) for i in range(len(J))]); HP.append(wd[jn.index('DEF-hips')][:3, 3] - bind[jn.index('DEF-hips')][:3, 3])
    clips[an['name']] = {'n': n, 'dur': round(float(dur), 3), 'q': b64(np.clip(np.array(Q) * 32767, -32767, 32767), '<i2'), 'h': b64(np.array(HP), '<f4')}
wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
json.dump({'bones': [[n[4:], jn.index(name[par[J[i]]]) if par.get(J[i]) in idx else -1, bind[i][:3, 3].round(4).tolist()] for i, n in enumerate(jn)], 'nb': nb, 'nv': len(v), 'pos': b64(np.round(v * 17000), '<i2'), 'nor': b64(np.round(nrm * 127), 'i1'), 'idx': b64(t, '<u2'), 'si': b64(o, 'u1'), 'sw': b64(wi, 'u1'), 'clips': clips}, open(sys.argv[2], 'w')); bm.export('/tmp/claude-0/s/744665857631/scratchpad/corpo.ply')
import os; print('KB', os.path.getsize(sys.argv[2]) // 1024)
