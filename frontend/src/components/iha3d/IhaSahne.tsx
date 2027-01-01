import { useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useTheme } from '../../hooks/useTheme';
import { BOLGELER, type BolgeAnahtari } from './bolgeler';
import { ihaKur, ZEMIN_Y } from './ihaModeli';

interface IhaSahneProps {
  secili: BolgeAnahtari | null;
  onSec: (bolge: BolgeAnahtari | null) => void;
}

interface SahneKomutlari {
  sec: (bolge: BolgeAnahtari | null) => void;
  yakinlas: (oran: number) => void;
  sifirla: () => void;
  don: (acik: boolean) => void;
}

const BASLANGIC_KAMERA = new THREE.Vector3(13.5, 7, 15.5);
const BASLANGIC_HEDEF = new THREE.Vector3(0, 0, 0);

/** Dar ekranda kanatlar kadraja sığsın diye kamera geri çekilir. */
function uzaklikCarpani(en: number, boy: number): number {
  return Math.max(1, 1.8 / (en / Math.max(1, boy)));
}

export default function IhaSahne({ secili, onSec }: IhaSahneProps) {
  const { tema } = useTheme();
  const kutuRef = useRef<HTMLDivElement>(null);
  const etiketRef = useRef<HTMLDivElement>(null);
  const komutRef = useRef<SahneKomutlari | null>(null);
  const onSecRef = useRef(onSec);
  const [hata, setHata] = useState(false);
  const [donuyor, setDonuyor] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    onSecRef.current = onSec;
  }, [onSec]);

  useEffect(() => {
    const kutu = kutuRef.current;
    if (!kutu) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // WebGL kapalı/desteklenmiyor: sayfanın geri kalanı çalışmaya devam etsin.
      queueMicrotask(() => setHata(true));
      return;
    }

    const hareketAzalt = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vurgu = new THREE.Color(
      getComputedStyle(document.documentElement).getPropertyValue('--color-signal-500').trim(),
    );
    const acikTema = tema === 'light';

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = acikTema ? 1.15 : 0.95;
    renderer.shadowMap.enabled = true;
    const tuval = renderer.domElement;
    tuval.className = 'block size-full cursor-grab active:cursor-grabbing';
    kutu.prepend(tuval);

    const sahne = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const oda = new RoomEnvironment();
    const ortam = pmrem.fromScene(oda, 0.04);
    sahne.environment = ortam.texture;
    sahne.environmentIntensity = acikTema ? 0.75 : 0.5;

    const gunes = new THREE.DirectionalLight(0xffffff, acikTema ? 2 : 2.2);
    gunes.position.set(6, 12, 7);
    gunes.castShadow = true;
    gunes.shadow.mapSize.set(2048, 2048);
    gunes.shadow.normalBias = 0.03;
    Object.assign(gunes.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 30 });
    const kenarIsigi = new THREE.DirectionalLight(vurgu, acikTema ? 0.4 : 1.6);
    kenarIsigi.position.set(-8, 3, -9);
    sahne.add(gunes, kenarIsigi);

    /* Zemin: gölge ve radar halkaları */
    const golge = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ opacity: acikTema ? 0.2 : 0.55 }),
    );
    golge.rotation.x = -Math.PI / 2;
    golge.position.y = ZEMIN_Y;
    golge.receiveShadow = true;
    sahne.add(golge);
    for (const r of [4, 7.5, 11]) {
      const halka = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.02, r + 0.02, 128),
        new THREE.MeshBasicMaterial({ color: vurgu, transparent: true, opacity: 0.28, depthWrite: false }),
      );
      halka.rotation.x = -Math.PI / 2;
      halka.position.y = ZEMIN_Y + 0.01;
      sahne.add(halka);
    }

    const { kok, bolgeler, pervane } = ihaKur();
    sahne.add(kok);

    const kamera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    const kontrol = new OrbitControls(kamera, tuval);
    kontrol.enableDamping = true;
    kontrol.enablePan = false;
    kontrol.minDistance = 4;
    kontrol.maxDistance = 48;
    kontrol.maxPolarAngle = Math.PI * 0.56;
    kontrol.autoRotateSpeed = 0.7;
    // Tekerlek, modele tıklanana kadar sayfayı kaydırmaya devam etsin.
    kontrol.enableZoom = false;
    // Telefonda dikey kaydırma sayfaya, yatay sürükleme modele gider.
    tuval.style.touchAction = 'pan-y';

    let carpan = 1;
    const boyutla = () => {
      const { clientWidth: en, clientHeight: boy } = kutu;
      if (en === 0 || boy === 0) return;
      const yeni = uzaklikCarpani(en, boy);
      kamera.position.sub(kontrol.target).multiplyScalar(yeni / carpan).add(kontrol.target);
      carpan = yeni;
      renderer.setSize(en, boy, false);
      kamera.aspect = en / boy;
      kamera.updateProjectionMatrix();
    };
    kamera.position.copy(BASLANGIC_KAMERA);
    kontrol.target.copy(BASLANGIC_HEDEF);
    boyutla();
    const boyutGozcusu = new ResizeObserver(boyutla);
    boyutGozcusu.observe(kutu);

    /* Kamera geçişi */
    let gecis: { k0: THREE.Vector3; k1: THREE.Vector3; h0: THREE.Vector3; h1: THREE.Vector3; t: number } | null = null;
    const git = (k1: THREE.Vector3, h1: THREE.Vector3) => {
      gecis = { k0: kamera.position.clone(), k1, h0: kontrol.target.clone(), h1, t: hareketAzalt ? 1 : 0 };
    };

    let seciliBolge: BolgeAnahtari | null = null;
    let uzerinde: BolgeAnahtari | null = null;
    const boya = () => {
      for (const [anahtar, grup] of bolgeler) {
        const guc = anahtar === seciliBolge ? 0.38 : anahtar === uzerinde ? 0.18 : 0;
        grup.traverse((o) => {
          if (o instanceof THREE.Mesh && !o.userData.isik) {
            const m = o.material as THREE.MeshStandardMaterial;
            m.emissive.copy(vurgu);
            m.emissiveIntensity = guc;
          }
        });
      }
    };

    /* Fareyle seçim */
    const isin = new THREE.Raycaster();
    const altindaki = (e: PointerEvent): BolgeAnahtari | null => {
      const r = tuval.getBoundingClientRect();
      isin.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
        kamera,
      );
      let o: THREE.Object3D | null = isin.intersectObject(kok, true)[0]?.object ?? null;
      while (o && !o.userData.bolge) o = o.parent;
      return (o?.userData.bolge as BolgeAnahtari | undefined) ?? null;
    };
    let basma: { x: number; y: number } | null = null;
    const basildi = (e: PointerEvent) => {
      basma = { x: e.clientX, y: e.clientY };
      gecis = null;
      kontrol.enableZoom = true;
    };
    const birakildi = (e: PointerEvent) => {
      // Sürükleme seçim sayılmasın.
      if (basma && Math.hypot(e.clientX - basma.x, e.clientY - basma.y) < 5) {
        const b = altindaki(e);
        if (b) onSecRef.current(b);
      }
      basma = null;
    };
    const gezindi = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
      const yeni = altindaki(e);
      if (yeni === uzerinde) return;
      uzerinde = yeni;
      tuval.style.cursor = yeni ? 'pointer' : '';
      boya();
    };
    const ayrildi = () => {
      kontrol.enableZoom = false;
      uzerinde = null;
      boya();
    };
    tuval.addEventListener('pointerdown', basildi);
    tuval.addEventListener('pointerup', birakildi);
    tuval.addEventListener('pointermove', gezindi);
    tuval.addEventListener('pointerleave', ayrildi);

    komutRef.current = {
      sec: (yeni) => {
        if (yeni === seciliBolge) return;
        seciliBolge = yeni;
        boya();
        const b = BOLGELER.find((x) => x.anahtar === yeni);
        if (!b) return;
        const h = new THREE.Vector3(...b.hedef);
        git(new THREE.Vector3(...b.kamera).sub(h).multiplyScalar(Math.sqrt(carpan)).add(h), h);
      },
      yakinlas: (oran) => {
        const fark = kamera.position.clone().sub(kontrol.target);
        fark.setLength(THREE.MathUtils.clamp(fark.length() * oran, kontrol.minDistance, kontrol.maxDistance));
        git(fark.add(kontrol.target), kontrol.target.clone());
      },
      sifirla: () => git(BASLANGIC_KAMERA.clone().multiplyScalar(carpan), BASLANGIC_HEDEF.clone()),
      don: (acik) => {
        kontrol.autoRotate = acik;
      },
    };

    /* Çizim döngüsü; model ekranda değilken durur. */
    const saat = new THREE.Timer();
    const iz = new THREE.Vector3();
    const ciz = (zaman: number) => {
      saat.update(zaman);
      const dt = Math.min(saat.getDelta(), 0.05);
      if (!hareketAzalt) pervane.rotation.z += dt * 9;

      if (gecis) {
        gecis.t = Math.min(1, gecis.t + dt / 0.9);
        const e = 1 - (1 - gecis.t) ** 3;
        kamera.position.lerpVectors(gecis.k0, gecis.k1, e);
        kontrol.target.lerpVectors(gecis.h0, gecis.h1, e);
        if (gecis.t === 1) gecis = null;
      }
      kontrol.update(dt);
      renderer.render(sahne, kamera);

      const etiket = etiketRef.current;
      const b = BOLGELER.find((x) => x.anahtar === seciliBolge);
      if (etiket && b) {
        iz.set(...b.hedef).project(kamera);
        etiket.style.transform = `translate(${((iz.x + 1) / 2) * kutu.clientWidth}px, ${((1 - iz.y) / 2) * kutu.clientHeight}px)`;
      }
    };
    const gorunurluk = new IntersectionObserver(([g]) => {
      renderer.setAnimationLoop(g.isIntersecting ? ciz : null);
    });
    gorunurluk.observe(kutu);

    return () => {
      komutRef.current = null;
      gorunurluk.disconnect();
      boyutGozcusu.disconnect();
      renderer.setAnimationLoop(null);
      tuval.removeEventListener('pointerdown', basildi);
      tuval.removeEventListener('pointerup', birakildi);
      tuval.removeEventListener('pointermove', gezindi);
      tuval.removeEventListener('pointerleave', ayrildi);
      kontrol.dispose();
      sahne.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          (o.geometry as THREE.BufferGeometry).dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      gunes.dispose();
      oda.dispose();
      ortam.dispose();
      pmrem.dispose();
      renderer.dispose();
      tuval.remove();
    };
  }, [tema]);

  // Sahne tema değişince yeniden kurulduğu için bu ikisi de temaya bağlı.
  useEffect(() => {
    komutRef.current?.sec(secili);
  }, [secili, tema]);
  useEffect(() => {
    komutRef.current?.don(donuyor && secili === null);
  }, [donuyor, secili, tema]);

  if (hata) {
    return (
      <p className="grid size-full place-items-center px-6 text-center text-sm text-fog-500">
        Tarayıcınız 3D görüntülemeyi desteklemiyor veya WebGL kapalı.
      </p>
    );
  }

  const seciliBolge = BOLGELER.find((b) => b.anahtar === secili);

  return (
    <div
      ref={kutuRef}
      role="group"
      aria-label="Döndürülebilir 3D İHA modeli"
      className="relative size-full overflow-hidden"
    >
      {seciliBolge && (
        <div ref={etiketRef} className="pointer-events-none absolute top-0 left-0">
          <span className="absolute -top-1.5 -left-1.5 size-3 rounded-full border-2 border-signal-400 bg-ink-950" />
          <span className="absolute -top-10 left-3 rounded-md border border-signal-500/40 bg-ink-900/90 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-fog-100">
            {seciliBolge.ad}
          </span>
        </div>
      )}

      <div className="absolute right-3 bottom-3 flex gap-1.5">
        <AracDugmesi
          etiket={donuyor ? 'Dönüşü durdur' : 'Otomatik döndür'}
          onClick={() => setDonuyor((d) => !d)}
        >
          {donuyor ? <Pause className="size-4" /> : <Play className="size-4" />}
        </AracDugmesi>
        <AracDugmesi etiket="Yakınlaştır" onClick={() => komutRef.current?.yakinlas(0.75)}>
          <Plus className="size-4" />
        </AracDugmesi>
        <AracDugmesi etiket="Uzaklaştır" onClick={() => komutRef.current?.yakinlas(1.33)}>
          <Minus className="size-4" />
        </AracDugmesi>
        <AracDugmesi
          etiket="Görünümü sıfırla"
          onClick={() => {
            onSec(null);
            komutRef.current?.sifirla();
          }}
        >
          <RotateCcw className="size-4" />
        </AracDugmesi>
      </div>
    </div>
  );
}

function AracDugmesi({
  etiket,
  onClick,
  children,
}: {
  etiket: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiket}
      title={etiket}
      className="grid size-9 place-items-center rounded-lg border border-ink-600 bg-ink-900/85 text-fog-300 transition hover:border-signal-500/40 hover:text-fog-100"
    >
      {children}
    </button>
  );
}
