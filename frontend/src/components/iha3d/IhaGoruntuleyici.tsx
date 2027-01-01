import {
  Box,
  Camera,
  CircleDot,
  Fan,
  MoveHorizontal,
  Navigation,
  Plane,
  SatelliteDish,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Yukleniyor } from '../ui/DurumKutusu';
import { BOLGELER, type BolgeAnahtari } from './bolgeler';

// three.js büyük bir paket; yalnızca bu bölüm açılınca indirilsin.
const IhaSahne = lazy(() => import('./IhaSahne'));

const IKONLAR: Record<BolgeAnahtari, LucideIcon> = {
  govde: Plane,
  kanat: MoveHorizontal,
  kumanda: SlidersHorizontal,
  kuyruk: Navigation,
  motor: Fan,
  kamera: Camera,
  inis: CircleDot,
  anten: SatelliteDish,
};

export function IhaGoruntuleyici() {
  const [secili, setSecili] = useState<BolgeAnahtari | null>(null);

  return (
    <section className="panel overflow-hidden">
      <header className="flex items-center gap-2.5 border-b border-ink-700 px-5 py-3">
        <Box className="size-4 text-fog-700" strokeWidth={1.75} />
        <h3 className="label-micro flex-1">3D görünüm</h3>
        <span className="text-xs text-fog-700">Temsili model</span>
      </header>

      <div className="grid lg:grid-cols-[1fr_18rem]">
        <div className="h-80 sm:h-[29rem]">
          <Suspense fallback={<Yukleniyor mesaj="3D model yükleniyor" />}>
            <IhaSahne secili={secili} onSec={setSecili} />
          </Suspense>
        </div>

        <ul className="grid grid-cols-2 content-start gap-0.5 border-t border-ink-700 p-3 lg:grid-cols-1 lg:border-t-0 lg:border-l">
          {BOLGELER.map((bolge) => {
            const aktif = bolge.anahtar === secili;
            const Ikon = IKONLAR[bolge.anahtar];

            return (
              <li key={bolge.anahtar}>
                <button
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => setSecili(aktif ? null : bolge.anahtar)}
                  className={`group flex w-full items-start gap-3 rounded-lg border p-1.5 text-left transition-colors duration-200 ${
                    aktif
                      ? 'border-signal-500/40 bg-linear-to-r from-signal-500/20 to-signal-500/5'
                      : 'border-transparent hover:bg-ink-800'
                  }`}
                >
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-md border transition-colors duration-200 ${
                      aktif
                        ? 'border-transparent bg-signal-500 text-onbright'
                        : 'border-ink-600 bg-ink-800 text-fog-500 group-hover:border-signal-500/40 group-hover:text-signal-400'
                    }`}
                  >
                    <Ikon className="size-4" strokeWidth={1.75} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span
                      className={`flex min-h-8 items-center text-sm leading-tight transition-colors duration-200 ${
                        aktif
                          ? 'font-semibold text-signal-300'
                          : secili
                            ? 'text-fog-500 group-hover:text-fog-100'
                            : 'text-fog-300 group-hover:text-fog-100'
                      }`}
                    >
                      {bolge.ad}
                    </span>
                    {/* 0fr -> 1fr: yüksekliği bilmeden yumuşak açılma. */}
                    <span
                      aria-hidden={!aktif}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                        aktif ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <span className="overflow-hidden text-xs leading-relaxed text-fog-300">
                        <span className="block pb-1">{bolge.aciklama}</span>
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
