// 3D маклюбът. Геометрията (maklub.bin) и текстурите идват от tools/, снети от истинските снимки.
import * as T from './three.min.js?v=2';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const HERE = new URL('.', import.meta.url);

// колко се вдига всеки слой, когато сандвичът е отворен
const LIFT = { dolu: 0, kartofi: .5, pile: .98, sirene: 1.5, zelen: 2.02, gore: 2.75 };

const softbox = (scene, x, y, z, w, h, color, power) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m); };
function studio(renderer) {
  const s = new T.Scene(); s.background = new T.Color('#8d8377').multiplyScalar(.62);
  softbox(s, -4, 5, -3, 5, 4, '#fff8ee', 7.5); softbox(s, 5, 3.5, 1, 2.4, 4, '#fff0da', 3.6); softbox(s, 0, 3, 6, 7, 2, '#ffffff', 1.5);
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ color: '#d9cfc2' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2; s.add(floor);
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}

// обратното на пакетирането в tools/model.mjs: байтове по канали, разлики и стъпка на закръгляне
function bytes(bin, at, n, b) {
  const src = new Uint8Array(bin, at, n * b), dst = new Uint8Array(n * b); let r = 0;
  for (let k = 0; k < b; k++) for (let i = k; i < dst.length; i += b) dst[i] = src[r++];
  return b === 2 ? new Uint16Array(dst.buffer) : dst;
}
function unpack(bin, at, Type, n, st, mul) {
  const b = Type.BYTES_PER_ELEMENT, a = new Type(n * st);
  for (let c = 0; c < st; c++) for (let z = bytes(bin, at + c * n * b, n, b), v = 0, i = 0; i < n; i++) a[i * st + c] = (v += (z[i] >>> 1) ^ -(z[i] & 1)) * mul;
  return a;
}
function indices(bin, at, n) { const a = bytes(bin, at, n, 2); let top = 0; for (let i = 0; i < n; i++) { const c = a[i]; a[i] = top - c; if (!c) top++; } return a; }

export async function createMaklub(canvas, { small = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.setClearColor(0, 0);
  const scene = new T.Scene(); scene.environment = studio(renderer); scene.environmentIntensity = .86;
  const camera = new T.PerspectiveCamera(26, 1, .1, 60);

  const key = new T.DirectionalLight('#fff5e8', 2.9); key.position.set(-3.2, 6.2, 3.0); key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4.6, bottom: -2.6, near: 1, far: 14 }); key.shadow.bias = -.0006; key.shadow.normalBias = .018; key.shadow.radius = 5;
  scene.add(key, key.target);

  const load = n => fetch(new URL(n, HERE)).then(r => { if (!r.ok) throw Error(n + ' ' + r.status); return r; });
  // createImageBitmap разчита снимката извън главната нишка, за да не насича страницата
  const tex = async (n, srgb = true) => { const t = new T.Texture(await createImageBitmap(await (await load(n)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = small ? 4 : 8; t.needsUpdate = true; return t; };
  const [bin, hl, hr, pl, ze, sy] = await Promise.all([load('maklub.bin?v=2').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), tex('hlyab.avif?v=2'), tex('hlyab-relef.avif?v=2', false), tex('plunka.avif?v=2'), tex('zeleno.avif?v=2'), tex('syanka.webp?v=2')]);

  const open = { value: 0 };
  const mat = o => { const m = new T.MeshPhysicalMaterial({ vertexColors: true, ...o }); m.onBeforeCompile = s => {
    s.uniforms.uOpen = open;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAll; attribute float aOwn; varying vec2 vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = vec2(aAll, aOwn);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAo; uniform float uOpen;').replace('#include <aomap_fragment>', `
      float ao = clamp(mix(vAo.x, vAo.y, uOpen), 0., 1.);
      vec3 warm = max(vec3(ao), ((ao * 2.0404 * diffuseColor.rgb - .3324 * diffuseColor.rgb) * ao * ao) + vec3(ao) * (.35 + .65 * diffuseColor.rgb)) ;
      reflectedLight.indirectDiffuse *= mix(vec3(ao), min(warm, vec3(1.)), .8);
      reflectedLight.indirectSpecular *= ao * ao;
      reflectedLight.directDiffuse *= mix(1., ao, .45); reflectedLight.directSpecular *= mix(1., ao, .8);`);
  }; return m; };
  const mats = {
    hlyab: mat({ map: hl, bumpMap: hr, bumpScale: 2.2, roughness: .86, sheen: .25, sheenRoughness: .7, sheenColor: new T.Color('#ffe9c8') }),
    sreda: mat({ roughness: .95, color: '#fbeccb', emissive: '#4a3416', emissiveIntensity: .18 }),
    plunka: mat({ map: pl, bumpMap: pl, bumpScale: 1.1, roughness: .56, clearcoat: .16, clearcoatRoughness: .45 }),
    meso: mat({ map: pl, bumpMap: pl, bumpScale: 2.4, roughness: .5, clearcoat: .38, clearcoatRoughness: .3 }),
    sirene: mat({ roughness: .34, clearcoat: .45, clearcoatRoughness: .25, emissive: '#5a3a10', emissiveIntensity: .22 }),
    zeleno: mat({ map: ze, alphaTest: .5, side: T.DoubleSide, roughness: .42, clearcoat: .3, clearcoatRoughness: .3, emissive: '#223208', emissiveIntensity: .5 }),
    maslina: mat({ roughness: .3, clearcoat: .55, clearcoatRoughness: .16, envMapIntensity: .7 }),
  };

  const root = new T.Group(), layers = {}; scene.add(root);
  { const n = new DataView(bin).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), o = 4 + n;
    for (const q of h.parts) {
      const g = new T.BufferGeometry(), nb = new T.InterleavedBuffer(unpack(bin, o + q.nrm, Int8Array, q.count, 4, 4), 4), cb = new T.InterleavedBuffer(unpack(bin, o + q.col, Uint8Array, q.count, 4, 5), 4);
      const pos = new T.InterleavedBuffer(unpack(bin, o + q.pos, Int16Array, q.count, 4, 16), 4);
      g.setAttribute('position', new T.InterleavedBufferAttribute(pos, 3, 0, true));
      g.setAttribute('normal', new T.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('aOwn', new T.InterleavedBufferAttribute(nb, 1, 3, true));
      g.setAttribute('color', new T.InterleavedBufferAttribute(cb, 3, 0, true)); g.setAttribute('aAll', new T.InterleavedBufferAttribute(cb, 1, 3, true));
      g.setAttribute('uv', new T.BufferAttribute(unpack(bin, o + q.uv, Uint16Array, q.count, 2, 64), 2, true));
      g.setIndex(new T.BufferAttribute(indices(bin, o + q.idx, q.index), 1));
      const m = new T.Mesh(g, mats[q.mat]); m.scale.setScalar(h.scale); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      (layers[q.layer] ||= new T.Group()).add(m);
    } }
  const flipper = new T.Group(), pivot = new T.Group(); pivot.position.y = .55; flipper.position.y = -.55; pivot.add(flipper); root.add(pivot);
  for (const [k, g] of Object.entries(layers)) (k === 'okolo' ? root : flipper).add(g);

  const contact = new T.Mesh(new T.PlaneGeometry(5.2, 5.2), new T.MeshBasicMaterial({ map: sy, transparent: true, depthWrite: false, toneMapped: false })); contact.rotation.x = -Math.PI / 2; contact.scale.y = -1; contact.material.side = T.DoubleSide; contact.position.y = .002; root.add(contact);
  const cast = new T.Mesh(new T.PlaneGeometry(16, 16), new T.ShadowMaterial({ color: '#3a1e08', opacity: .26 })); cast.rotation.x = -Math.PI / 2; cast.receiveShadow = true; scene.add(cast);

  const st = { open: 0, land: 1, yaw: 0, tilt: 0, view: { az: .16, el: .5, dist: 8.2, tx: 0, ty: .34 } };
  const draw = () => {
    const e = st.open, l = st.land, up = Math.sin(Math.PI * clamp(l / .78)) * (l < .78 ? 1 : 0), after = clamp((l - .78) / .22), squash = l >= .78 ? Math.sin(after * Math.PI) * .07 * (1 - after * .5) : 0;
    const drop = l < .78 ? inOut(l / .78) : 1;
    pivot.position.y = .55 + up * 1.25; pivot.rotation.x = -(1 - drop) * Math.PI * 2; pivot.rotation.z = up * .12; pivot.scale.set(1 + squash * .5, 1 - squash, 1 + squash * .5);
    for (const k in LIFT) { const g = layers[k]; g.position.y = LIFT[k] * e; g.rotation.x = k === 'gore' ? -.16 * e : 0; }
    root.rotation.y = st.yaw; open.value = clamp(e * 2.2);
    contact.material.opacity = (1 - .86 * clamp(up)) * lerp(1, .8, e); cast.material.opacity = lerp(.26, .04, e);
    const v = st.view, r = v.dist; camera.position.set(v.tx + Math.sin(v.az) * Math.cos(v.el) * r, v.ty + Math.sin(v.el) * r, Math.cos(v.az) * Math.cos(v.el) * r); camera.lookAt(v.tx, v.ty, 0);
    renderer.render(scene, camera);
  };
  const size = (w, h, dpr) => { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const p3 = new T.Vector3(), anchor = (k, x, y, z) => { p3.set(x, y, z); layers[k].localToWorld(p3); p3.project(camera); return [p3.x * .5 + .5, .5 - p3.y * .5]; };
  // шейдърите се компилират, без да спират страницата
  await renderer.compileAsync(scene, camera);
  return { state: st, draw, size, anchor, camera, renderer, layers, dispose: () => renderer.dispose() };
}
