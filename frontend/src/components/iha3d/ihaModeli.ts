import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BolgeAnahtari } from './bolgeler';

/**
 * Temsili bir İHA'yı (uzun kanat, V kuyruk, arkadan itiş) kodla kurar.
 * Hazır model dosyası kullanılmıyor; belirli bir gerçek aracın kopyası değildir.
 */

type Nokta = readonly [number, number, number];

export interface IhaSahnesi {
  kok: THREE.Group;
  bolgeler: Map<BolgeAnahtari, THREE.Group>;
  pervane: THREE.Group;
}

/** Eş sayıda noktalı halkaları yüzeyle birleştirir; uçları kapatır. */
function halkalariBirlestir(halkalar: THREE.Vector3[][], kirisAcisi: number): THREE.BufferGeometry {
  const n = halkalar[0].length;
  const konum: number[] = [];
  const indeks: number[] = [];

  for (const halka of halkalar) for (const p of halka) konum.push(p.x, p.y, p.z);

  for (let i = 0; i < halkalar.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      indeks.push(a, a + n, b, b, a + n, b + n);
    }
  }

  for (const i of [0, halkalar.length - 1]) {
    const merkez = halkalar[i].reduce((t, p) => t.add(p), new THREE.Vector3()).divideScalar(n);
    const m = konum.length / 3;
    konum.push(merkez.x, merkez.y, merkez.z);
    for (let j = 0; j < n; j++) indeks.push(m, i * n + j, i * n + ((j + 1) % n));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(konum, 3));
  geo.setIndex(indeks);
  const sonuc = toCreasedNormals(geo, kirisAcisi);
  if (sonuc !== geo) geo.dispose();
  return sonuc;
}

/** Gövde: [z, yarı genişlik, yarı yükseklik, merkez y] kesitleri arasında yumuşak geçiş. */
function govdeGeometrisi(kesitler: readonly (readonly [number, number, number, number])[]) {
  const halkalar: THREE.Vector3[][] = [];
  const egri = (a: number, b: number, c: number, d: number, t: number) =>
    THREE.MathUtils.clamp(
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3),
      Math.min(b, c),
      Math.max(b, c),
    );

  for (let i = 0; i < kesitler.length - 1; i++) {
    const k = [-1, 0, 1, 2].map((d) => kesitler[THREE.MathUtils.clamp(i + d, 0, kesitler.length - 1)]);
    const adim = 8;
    for (let s = 0; s < adim + (i === kesitler.length - 2 ? 1 : 0); s++) {
      const [z, w, h, y] = [0, 1, 2, 3].map((e) => egri(k[0][e], k[1][e], k[2][e], k[3][e], s / adim));
      halkalar.push(
        Array.from({ length: 48 }, (_, j) => {
          const a = (j / 48) * Math.PI * 2;
          // Süperelips: daireden biraz daha köşeli, gerçek gövdelere yakın kesit.
          const us = (v: number) => Math.sign(v) * Math.abs(v) ** 0.82;
          return new THREE.Vector3(us(Math.cos(a)) * w, y + us(Math.sin(a)) * h, z);
        }),
      );
    }
  }
  return halkalariBirlestir(halkalar, 0.9);
}

interface KanatKesiti {
  /** Hücum kenarı noktası. */
  on: Nokta;
  veter: number;
  /** Kalınlık / veter oranı. */
  kalinlik: number;
}

/**
 * Kanat profili kesitleri arasında yüzey kurar. `aralik` veterin yalnızca bir
 * bölümünü çizer; böylece flap ve kanatçık ana kanattan ayrı parça olabilir.
 */
function kanatGeometrisi(
  kesitler: readonly KanatKesiti[],
  normal: THREE.Vector3,
  aralik: readonly [number, number] = [0, 1],
) {
  const kalinlikta = (x: number) =>
    5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const N = 18;
  const xs = Array.from(
    { length: N + 1 },
    (_, i) => aralik[0] + (aralik[1] - aralik[0]) * (1 - Math.cos((i / N) * (Math.PI / 2))),
  );

  return halkalariBirlestir(
    kesitler.map(({ on, veter, kalinlik }) => {
      const nokta = (x: number, yon: number) => {
        const sehim = 0.08 * x * (1 - x);
        return new THREE.Vector3(on[0], on[1], on[2] - x * veter).addScaledVector(
          normal,
          (sehim + yon * (kalinlikta(x) * kalinlik + 0.0015)) * veter,
        );
      };
      return [...xs.map((x) => nokta(x, 1)), ...[...xs].reverse().map((x) => nokta(x, -1))];
    }),
    0.6,
  );
}

/** İki kesit arasında doğrusal ara kesit. */
function araKesit(a: KanatKesiti, b: KanatKesiti, t: number): KanatKesiti {
  const l = THREE.MathUtils.lerp;
  return {
    on: [l(a.on[0], b.on[0], t), l(a.on[1], b.on[1], t), l(a.on[2], b.on[2], t)],
    veter: l(a.veter, b.veter, t),
    kalinlik: l(a.kalinlik, b.kalinlik, t),
  };
}

/** İki nokta arasında silindirik çubuk. */
function cubuk(a: Nokta, b: Nokta, r: number, malzeme: THREE.Material) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const yon = vb.clone().sub(va);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, yon.length(), 16), malzeme);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), yon.normalize());
  return mesh;
}

export function ihaKur(): IhaSahnesi {
  const kok = new THREE.Group();
  const bolgeler = new Map<BolgeAnahtari, THREE.Group>();

  // Her bölgenin kendi malzemesi var; vurgulama komşu parçaya sızmasın.
  const malzeme = (renk: number, metalness = 0.15, roughness = 0.48) =>
    new THREE.MeshStandardMaterial({ color: renk, metalness, roughness, side: THREE.DoubleSide });

  const bolge = (anahtar: BolgeAnahtari) => {
    const g = new THREE.Group();
    g.userData.bolge = anahtar;
    bolgeler.set(anahtar, g);
    kok.add(g);
    return g;
  };
  const ekle = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, p: Nokta = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...p);
    g.add(mesh);
    return mesh;
  };

  const GRI = 0xa9b4b2;
  const KOYU = 0x2b3331;

  /* Gövde */
  const govde = bolge('govde');
  ekle(
    govde,
    govdeGeometrisi([
      [5.55, 0.02, 0.02, -0.06],
      [5.3, 0.27, 0.24, -0.03],
      [4.7, 0.47, 0.46, 0.06],
      [3.8, 0.58, 0.62, 0.14],
      [2.7, 0.6, 0.63, 0.14],
      [1.4, 0.58, 0.55, 0.06],
      [-0.4, 0.55, 0.52, 0.03],
      [-2.2, 0.5, 0.48, 0.05],
      [-3.6, 0.44, 0.43, 0.08],
      [-4.5, 0.37, 0.36, 0.1],
      [-4.95, 0.28, 0.28, 0.1],
    ]),
    malzeme(GRI),
  );
  // Motor hava alığı
  const alik = ekle(govde, new THREE.CapsuleGeometry(0.24, 1.1, 8, 24), malzeme(GRI), [0, 0.53, -2.9]);
  alik.rotation.x = Math.PI / 2;
  const agiz = ekle(govde, new THREE.CircleGeometry(0.17, 24), malzeme(0x0b0f0e, 0, 0.9), [0, 0.6, -2.11]);
  agiz.scale.y = 0.8;

  /* Kanatlar ve kumanda yüzeyleri */
  const kanat = bolge('kanat');
  const kumanda = bolge('kumanda');
  const kanatM = malzeme(GRI);
  const kumandaM = malzeme(0x7f8d8a);
  const YUKARI = new THREE.Vector3(0, 1, 0);

  for (const s of [-1, 1]) {
    const kokK: KanatKesiti = { on: [s * 0.35, 0.36, 1.15], veter: 1.75, kalinlik: 0.15 };
    const ucK: KanatKesiti = { on: [s * 9.2, 0.85, 0.45], veter: 0.78, kalinlik: 0.11 };
    const k = (t: number) => araKesit(kokK, ucK, t);
    const ARKA = [0.755, 1] as const;

    ekle(kanat, kanatGeometrisi([kokK, k(0.5), ucK], YUKARI, [0, 0.745]), kanatM);
    for (const [a, b] of [[0, 0.07], [0.94, 1]])
      ekle(kanat, kanatGeometrisi([k(a), k(b)], YUKARI, ARKA), kanatM);
    for (const [a, b] of [[0.075, 0.5], [0.505, 0.935]])
      ekle(kumanda, kanatGeometrisi([k(a), k(b)], YUKARI, ARKA), kumandaM);

    // Kanat ucu kıvrımı
    ekle(
      kanat,
      kanatGeometrisi(
        [
          ucK,
          { on: [s * 9.42, 0.98, 0.34], veter: 0.68, kalinlik: 0.1 },
          { on: [s * 9.55, 1.5, 0], veter: 0.4, kalinlik: 0.09 },
        ],
        new THREE.Vector3(-s * 0.75, 0.66, 0),
      ),
      kanatM,
    );

    // Seyir ışıkları: burun +z yönündeyken iskele (sol) +x tarafıdır; kırmızı orada.
    const isik = s > 0 ? 0xff3b30 : 0x2fe07a;
    ekle(
      kanat,
      new THREE.SphereGeometry(0.055, 16, 12),
      new THREE.MeshStandardMaterial({ color: isik, emissive: isik, emissiveIntensity: 1.6 }),
      [s * 9.25, 0.87, 0.42],
    ).userData.isik = true;
  }

  /* V kuyruk */
  const kuyruk = bolge('kuyruk');
  const kuyrukM = malzeme(GRI);
  const kuyrukArkaM = malzeme(0x7f8d8a);
  for (const s of [-1, 1]) {
    const a: KanatKesiti = { on: [s * 0.22, 0.3, -3.05], veter: 1.35, kalinlik: 0.11 };
    const b: KanatKesiti = { on: [s * 2.05, 2.1, -3.85], veter: 0.78, kalinlik: 0.09 };
    const n = new THREE.Vector3(-s * 0.7, 0.71, 0);
    ekle(kuyruk, kanatGeometrisi([a, b], n, [0, 0.68]), kuyrukM);
    ekle(kuyruk, kanatGeometrisi([araKesit(a, b, 0.12), b], n, [0.695, 1]), kuyrukArkaM);
  }

  /* Motor ve pervane */
  const motor = bolge('motor');
  const metal = malzeme(0x59625f, 0.7, 0.35);
  const kaporta = ekle(motor, new THREE.CylinderGeometry(0.29, 0.24, 0.22, 40), metal, [0, 0.1, -5.05]);
  kaporta.rotation.x = Math.PI / 2;
  for (const s of [-1, 1])
    motor.add(cubuk([s * 0.3, -0.05, -4.3], [s * 0.42, -0.12, -4.85], 0.06, metal));

  const pervane = new THREE.Group();
  pervane.position.set(0, 0.1, -5.25);
  motor.add(pervane);
  const gobek = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16), malzeme(KOYU, 0.4, 0.4));
  gobek.scale.z = 1.7;
  pervane.add(gobek);
  const palM = malzeme(KOYU, 0.2, 0.5);
  for (let i = 0; i < 4; i++) {
    const tutucu = new THREE.Group();
    const pal = new THREE.Mesh(
      kanatGeometrisi(
        [
          { on: [0.12, 0, 0.08], veter: 0.16, kalinlik: 0.2 },
          { on: [0.55, 0, 0.14], veter: 0.27, kalinlik: 0.12 },
          { on: [1.1, 0, 0.11], veter: 0.21, kalinlik: 0.1 },
          { on: [1.42, 0, 0.05], veter: 0.1, kalinlik: 0.1 },
        ],
        YUKARI,
      ),
      palM,
    );
    pal.rotation.x = 1.05; // pal açısı
    tutucu.add(pal);
    tutucu.rotation.z = (i * Math.PI) / 2;
    pervane.add(tutucu);
  }

  /* Kamera */
  const kamera = bolge('kamera');
  ekle(kamera, new THREE.CylinderGeometry(0.3, 0.3, 0.22, 40), malzeme(KOYU, 0.4, 0.45), [0, -0.5, 4.1]);
  ekle(kamera, new THREE.SphereGeometry(0.34, 40, 28), malzeme(0x3c4643, 0.35, 0.4), [0, -0.78, 4.1]);
  const cam = malzeme(0x0a1a22, 0.9, 0.08);
  for (const [x, y, r] of [[-0.11, -0.74, 0.12], [0.13, -0.72, 0.075], [0.1, -0.9, 0.06]]) {
    const mercek = ekle(kamera, new THREE.CylinderGeometry(r, r, 0.1, 32), cam, [x, y, 4.1 + 0.3]);
    mercek.rotation.x = Math.PI / 2;
  }

  /* İniş takımı */
  const inis = bolge('inis');
  const dikmeM = malzeme(0xc3cbc9, 0.6, 0.3);
  const lastikM = malzeme(0x171b1a, 0, 0.85);
  const jantM = malzeme(0x98a29f, 0.7, 0.3);
  const tekerlek = (x: number, z: number, r: number) => {
    const lastik = ekle(inis, new THREE.TorusGeometry(r * 0.7, r * 0.3, 18, 40), lastikM, [x, ZEMIN_Y + r, z]);
    lastik.rotation.y = Math.PI / 2;
    const jant = ekle(inis, new THREE.CylinderGeometry(r * 0.52, r * 0.52, r * 0.36, 28), jantM, [x, ZEMIN_Y + r, z]);
    jant.rotation.z = Math.PI / 2;
  };
  inis.add(cubuk([0, -0.35, 2.9], [0, ZEMIN_Y + 0.24, 2.9], 0.05, dikmeM));
  inis.add(cubuk([0, -0.4, 2.3], [0, -1.05, 2.9], 0.032, dikmeM));
  tekerlek(0, 2.9, 0.24);
  for (const s of [-1, 1]) {
    inis.add(cubuk([s * 0.35, -0.3, -0.5], [s * 1.25, ZEMIN_Y + 0.3, -0.5], 0.06, dikmeM));
    inis.add(cubuk([s * 0.35, -0.35, 0.15], [s * 0.95, -1.05, -0.5], 0.034, dikmeM));
    inis.add(cubuk([s * 1.2, ZEMIN_Y + 0.3, -0.5], [s * 1.42, ZEMIN_Y + 0.3, -0.5], 0.05, dikmeM));
    tekerlek(s * 1.4, -0.5, 0.3);
  }

  /* Antenler */
  const anten = bolge('anten');
  const antenM = malzeme(0xd5dcda, 0.05, 0.4);
  const kubbe = ekle(anten, new THREE.SphereGeometry(1, 48, 32), antenM, [0, 0.55, 3.25]);
  kubbe.scale.set(0.5, 0.42, 1.2);
  ekle(anten, new THREE.CylinderGeometry(0.13, 0.15, 0.06, 32), antenM, [0, 0.61, 1.2]);
  const bicak = (y: number, z: number, yon: number) =>
    ekle(
      anten,
      kanatGeometrisi(
        [
          { on: [0, y, z], veter: 0.3, kalinlik: 0.12 },
          { on: [0, y + yon * 0.38, z - 0.14], veter: 0.15, kalinlik: 0.1 },
        ],
        new THREE.Vector3(1, 0, 0),
      ),
      antenM,
    );
  bicak(0.5, -1, 1);
  bicak(-0.42, 1.2, -1);
  bicak(-0.38, -2.2, -1);

  kok.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { kok, bolgeler, pervane };
}

/** Tekerleklerin bastığı zemin yüksekliği. */
export const ZEMIN_Y = -1.75;
