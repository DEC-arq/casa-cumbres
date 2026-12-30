// Agua de la alberca · Casa Cumbres (23 dic 2026, Arquitecto DEC: «el agua tiene ondas y no debe parecer espejo de agua», foto del 360 de referencia).
// 23 dic 10:45: «el efecto de espejo sí estaba correcto, se suma a la textura del agua y además es alpha 50% transparente».
// Turquesa petróleo transparente, con ondas vivas, malla de luz (cáusticas) en el fondo y reflejo suave y roto del cielo solo de lado.
// En computadora el espejo es en vivo; en el visor de VR se usa una foto de alrededor tomada una vez (no dibuja la escena doble). escena.json → "agua_alberca": { activo, hondo, claro, ... }.
import { Reflector } from 'three/addons/objects/Reflector.js';
export function iniciar({ THREE, escena, renderer, cfg }) {
  const C = { activo: true, material: /Agua_-_Estanque/, hondo: '#0d5558', claro: '#3f9f9b', luz: '#d8fff0', vel: 0.55, escala: 1.0, caustica: 0.95, reflejo: 0.80, alfa: 0.50, px: 1024 };
  const VS = `
    varying vec3 vW; varying vec4 vE; uniform mat4 mE;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vE = mE * vec4(w.xyz,1.); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
    }`;
  const FS = `
    precision highp float; varying vec3 vW; varying vec4 vE; uniform sampler2D espejo; uniform samplerCube alrededor; uniform float modo; uniform vec3 centro; uniform float t, esc, kC, kR, alfa; uniform vec3 hondo, claro, luz; uniform sampler2D cielo; uniform float hayCielo, expo;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    vec2 h2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
    // malla de luz: borde entre celdas que se mueven
    float malla(vec2 p, float tt){ vec2 g = floor(p), f = fract(p), mr = vec2(0.); float d = 9.; vec2 mg = vec2(0.);
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o = vec2(float(i),float(j)); vec2 r = o + .5 + .38*sin(tt + 6.2831*h2(g+o)) - f; float q = dot(r,r); if(q<d){ d=q; mr=r; mg=o; } }
      d = 9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 o = mg + vec2(float(i),float(j)); vec2 r = o + .5 + .38*sin(tt + 6.2831*h2(g+o)) - f; vec2 e = r-mr; if(dot(e,e)>.0001) d = min(d, dot(.5*(mr+r), normalize(e))); } return d; }
    float onda(vec2 p){ float s=0.; s+=.50*sin(dot(p,vec2(1.9,.7))+t*1.3); s+=.34*sin(dot(p,vec2(-1.1,2.6))+t*1.7+.6*sin(p.x)); s+=.22*sin(dot(p,vec2(4.3,-2.2))-t*2.2); s+=.14*sin(dot(p,vec2(-5.2,-6.1))+t*2.9); s+=.09*sin(dot(p,vec2(10.7,4.9))-t*3.7); return s; }
    void main(){
      #include <logdepthbuf_fragment>
      vec3 V = normalize(cameraPosition - vW); vec2 p = vW.xz*1.25*esc; float dist = length(cameraPosition - vW); float e=.05; float a = onda(p); vec2 g = vec2(onda(p+vec2(e,0.))-a, onda(p+vec2(0.,e))-a)/e; float k = .055/(1.+dist*.035); vec3 N = normalize(vec3(-g.x*k, 1., -g.y*k));
      // fondo visto a través del agua: se dobla con la onda
      vec2 q = vW.xz - V.xz/max(V.y,.28)*.55 + N.xz*1.4; float m1 = malla(q*1.55*esc, t*.9), m2 = malla(q*2.35*esc+7.3, t*1.15); float an = clamp(fwidth(q.x)*1.6,0.,.25);
      float ca = smoothstep(.085+an,.0,m1) + .55*smoothstep(.07+an,.0,m2); ca *= .55+.45*sin(q.x*.7+q.y*.5+t*.2); float sua = smoothstep(.34,.0,m1);
      float lado = 1.-V.y; vec3 c = mix(claro, hondo, clamp(.30+.75*lado-.18*a,0.,1.)); c *= .90+.16*sua+.06*a; c += luz*ca*kC*mix(.62,.16,lado);
      // junta fina del mosaico, apenas insinuada de cerca
      vec2 w = abs(fract(q*6.6)-.5); float ju = smoothstep(.47,.5,max(w.x,w.y))*(1.-clamp(fwidth(q.x)*14.,0.,1.)); c *= 1.-.10*ju;
      vec3 R = reflect(-V,N); R.y = abs(R.y); float f = .03+.97*pow(1.-max(dot(N,V),0.),5.); vec3 ci = mix(vec3(.62,.72,.80), vec3(.38,.56,.78), clamp(R.y*1.4,0.,1.));
      if(hayCielo>.5){ vec2 u = vec2(atan(R.z,R.x)*.15915494+.5, asin(clamp(R.y,-1.,1.))*.31830989+.5); ci = textureLod(cielo,u,3.).rgb; }
      if(modo>1.5){ vec2 uv = vE.xy/vE.w + N.xz*vec2(.26,.42)/(1.+dist*.12); ci = texture2D(espejo, clamp(uv,.002,.998)).rgb; }
      else if(modo>.5){ // foto de alrededor, corregida por la distancia
        vec3 o = vW-centro; float bb = dot(o,R), cc = dot(o,o)-49.; vec3 d = o + R*(-bb+sqrt(max(bb*bb-cc,0.))); ci = textureCube(alrededor, vec3(-d.x,d.y,d.z)).rgb; }
      #ifdef TONE_MAPPING
      if(modo>.5) ci = toneMapping(ci);
      #endif
      float es = clamp((.16+.84*pow(1.-max(dot(N,V),0.),3.2))*kR,0.,.82); vec3 S = normalize(vec3(.45,.62,.35)); ci += vec3(1.,.96,.86)*pow(max(dot(R,S),0.),420.)*1.4;
      float ac = alfa + (1.-alfa)*.35*clamp(ca,0.,1.); float at = ac*(1.-es)+es; gl_FragColor = vec4((c*ac*(1.-es)+ci*es)/at*expo, at);
      #include <colorspace_fragment>
      gl_FragColor.rgb *= gl_FragColor.a;
    }`;
  let intentos = 0;
  const reloj = setInterval(() => {
    if (++intentos > 400) return clearInterval(reloj);
    const M = [];
    escena.traverse((o) => { if (o.isMesh && (Array.isArray(o.material) ? o.material : [o.material]).some((m) => C.material.test(m?.name || '')) && o.geometry?.attributes?.position) M.push(o); });
    if (!M.length) return;
    clearInterval(reloj); Object.assign(C, cfg()?.agua_alberca || {}); if (!C.activo) return;
    escena.updateMatrixWorld(true);
    let alto = -Infinity; const T = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
    for (const o of M) {
      const p = o.geometry.attributes.position, ix = o.geometry.index, N = ix ? ix.count : p.count, g = (i) => (ix ? ix.getX(i) : i);
      for (let i = 0; i < N; i += 3) {
        a.fromBufferAttribute(p, g(i)).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, g(i + 1)).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, g(i + 2)).applyMatrix4(o.matrixWorld);
        n.subVectors(b, a).cross(e.subVectors(c, a)); if (n.length() < 1e-6 || Math.abs(n.normalize().y) < 0.95) continue;
        const y = (a.y + b.y + c.y) / 3; alto = Math.max(alto, y); T.push([y, n.y > 0, a.clone(), b.clone(), c.clone()]);
      }
    }
    const V = [];
    for (const [y, arriba, p, q, r] of T) if (y > alto - 0.02) for (const v of arriba ? [p, q, r] : [p, r, q]) V.push(v.x, alto + 0.002, v.z);
    if (!V.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
    const col = (h) => new THREE.Color(h);
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, premultipliedAlpha: true, depthWrite: true, toneMapped: true, side: THREE.FrontSide,
      uniforms: { t: { value: 0 }, esc: { value: C.escala }, kC: { value: C.caustica }, kR: { value: C.reflejo }, alfa: { value: C.alfa }, hondo: { value: col(C.hondo) }, claro: { value: col(C.claro) }, luz: { value: col(C.luz) }, cielo: { value: null }, hayCielo: { value: 0 }, expo: { value: 1 }, espejo: { value: null }, alrededor: { value: null }, modo: { value: 0 }, centro: { value: new THREE.Vector3() }, mE: { value: new THREE.Matrix4() } } });
    const agua = new THREE.Mesh(geo, mat); agua.name = 'AGUA_ALBERCA'; agua.raycast = () => {};
    const im = cfg()?.cielo?.imagen;
    if (im) new THREE.TextureLoader().load(new URL('./' + im, import.meta.url).href, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; mat.uniforms.cielo.value = t; mat.uniforms.hayCielo.value = 1; });
    const U = mat.uniforms, caja = new THREE.Box3().setFromBufferAttribute(geo.attributes.position), med = caja.getCenter(new THREE.Vector3());
    const L = []; for (let i = 0; i < V.length; i += 3) L.push(V[i], -V[i + 2], 0);
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); gp.setAttribute('normal', new THREE.Float32BufferAttribute(L.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    const esp = new Reflector(gp, { textureWidth: C.px, textureHeight: C.px, clipBias: 0.002, multisample: 2 }); esp.rotation.x = -Math.PI / 2; esp.position.y = alto + 0.002; esp.updateMatrixWorld(true); const inv = esp.matrixWorld.clone().invert();
    const rt = new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType }), cu = new THREE.CubeCamera(0.1, 200, rt); cu.position.set(med.x, alto + 0.35, med.z); U.centro.value.copy(cu.position); cu.updateMatrixWorld(true);
    const foto = () => { const v = agua.visible; agua.visible = false; try { cu.update(renderer, escena); U.alrededor.value = rt.texture; } catch (x) { console.warn('[agua alberca] foto', x); } agua.visible = v; };
    setTimeout(foto, 15000); renderer.xr.addEventListener('sessionstart', () => setTimeout(foto, 1500));
    const t0 = performance.now(); let dentro = false;
    agua.onBeforeRender = (r, s, cam) => {
      if (dentro) return; U.t.value = ((performance.now() - t0) / 1000 * C.vel) % 3600;
      if (r.xr.isPresenting || r.getRenderTarget()) { U.modo.value = U.alrededor.value ? 1 : 0; return; }
      dentro = true; agua.visible = false; esp.onBeforeRender(r, s, cam); agua.visible = true; dentro = false;
      U.espejo.value = esp.getRenderTarget().texture; U.mE.value.multiplyMatrices(esp.material.uniforms.textureMatrix.value, inv); U.modo.value = 2;
    };
    for (const o of M) o.visible = false;
    escena.add(agua); console.info(`[agua alberca] lista · ${V.length / 9} caras · nivel ${alto.toFixed(3)}`);
  }, 500);
}
