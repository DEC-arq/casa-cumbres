// Espejos de verdad · Casa Cumbres (22 dic 2026): en la computadora los espejos reflejan el cuarto en vivo. Solo trabajan los dos más cercanos
// (cada uno vuelve a dibujar la escena). En el visor de VR se queda el espejo ligero. escena.json → "espejos_vivos": {"activo", "max", "dist", "px"}.
// 25 dic: clipBias en 0; con 0.002 entraba al reflejo la espalda de la propia luna y el espejo se veía blanco a más de 3 m.
import { Reflector } from 'three/addons/objects/Reflector.js';
export function iniciar({ THREE, escena, renderer, camara, cfg, rayo }) {
  const C = { activo: true, material: /FOTO_espejo/, max: 2, dist: 7, px: 1024 };
  let n0 = 0;
  const reloj = setInterval(() => {
    if (++n0 > 400) return clearInterval(reloj);
    const M = []; escena.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && C.material.test(o.material?.name || '')) M.push(o); });
    if (!M.length || (n0 < 60 && !rayo?.(camara.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0, -1, 0), 60))) return;   // espera a que carguen los muros: con ellos se sabe el frente
    clearInterval(reloj); Object.assign(C, cfg()?.espejos_vivos || {}); if (!C.activo) return;
    escena.updateMatrixWorld(true);
    const P = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
    for (const o of M) {
      const p = o.geometry.attributes.position, ix = o.geometry.index, N = ix ? ix.count : p.count, g = (i) => (ix ? ix.getX(i) : i);
      for (let i = 0; i < N; i += 3) {
        a.fromBufferAttribute(p, g(i)).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, g(i + 1)).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, g(i + 2)).applyMatrix4(o.matrixWorld);
        n.subVectors(b, a).cross(e.subVectors(c, a)); const A = n.length() / 2; if (A < 1e-5) continue; n.normalize(); if (Math.abs(n.y) > 0.1) continue;   // solo la luna, no los cantos; los redondos y de arco traen triángulos muy chicos
        const d = n.dot(a); let k = P.find((q) => q.n.dot(n) > 0.9995 && Math.abs(q.d - d) < 0.004 && q.c.distanceTo(a) < 3.2);
        if (!k) P.push(k = { n: n.clone(), d, c: a.clone(), T: [], A: 0 });
        k.T.push(a.clone(), b.clone(), c.clone()); k.A += A;
      }
    }
    const L = [], G = [];
    for (const k of P) {
      if (k.A < 0.15) continue;
      const cc = new THREE.Box3().setFromPoints(k.T).getCenter(new THREE.Vector3()), aire = (s) => { const v = k.n.clone().multiplyScalar(s), q = rayo?.(cc.clone().addScaledVector(v, 0.06), v, 4); return q ? q.distance : 4; };   // la luna mira hacia donde hay cuarto
      if (aire(1) < aire(-1) - 0.05) { k.n.negate(); k.d = -k.d; for (let i = 0; i < k.T.length; i += 3) { const w = k.T[i + 1]; k.T[i + 1] = k.T[i + 2]; k.T[i + 2] = w; } }
      // 25 dic: hojas, frente y espalda de un mismo espejo = un solo reflejo (en visitas eran 6 pedazos y solo se encendían 2: hoja blanca y cuña)
      k.box = new THREE.Box3().setFromPoints(k.T); const g = G.find((q) => q.n.dot(k.n) > 0.999 && Math.abs(q.n.dot(k.T[0]) - q.d) < 0.03 && q.box.clone().expandByScalar(0.15).intersectsBox(k.box));
      if (g) { g.T.push(...k.T); g.box.union(k.box); } else G.push(k);
    }
    for (const k of G) {
      k.d = Math.max(...k.T.map((v) => k.n.dot(v))); for (const v of k.T) v.addScaledVector(k.n, k.d - k.n.dot(v));   // todo al plano de la cara de enfrente
      const box = new THREE.Box3().setFromPoints(k.T), ce = box.getCenter(new THREE.Vector3()), m = new THREE.Matrix4().lookAt(k.n, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(m), qi = q.clone().invert(), V = [];
      for (const v of k.T) { const w = v.clone().sub(ce).applyQuaternion(qi); V.push(w.x, w.y, w.z); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); geo.computeVertexNormals();
      const r = new Reflector(geo, { textureWidth: C.px, textureHeight: C.px, clipBias: 0, color: 0xb9b9b9, multisample: 2 });
      r.quaternion.copy(q); r.position.copy(ce).addScaledVector(k.n, 0.003); r.raycast = () => {}; r.visible = false; r.name = 'ESPEJO_VIVO'; escena.add(r); L.push({ r, ce, n: k.n });
    }
    const p = new THREE.Vector3();
    setInterval(() => {
      camara.getWorldPosition(p); const vr = renderer.xr.isPresenting;
      const S = L.map((l) => ({ l, d: p.distanceTo(l.ce), f: e.subVectors(p, l.ce).dot(l.n) })).filter((s) => !vr && s.f > 0.02 && s.d < C.dist).sort((x, y) => x.d - y.d).slice(0, C.max).map((s) => s.l);
      for (const l of L) l.r.visible = S.includes(l);
    }, 200);
    console.info(`[espejos vivos] ${L.length} espejos`);
  }, 700);
}
