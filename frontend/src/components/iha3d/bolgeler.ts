/**
 * 3D modelde seçilebilen bölgeler. Kamera konumları model uzayında:
 * x kanat açıklığı, y yukarı, +z burun yönü.
 *
 * three'den bağımsız duruyor ki liste, ağır 3D paketi yüklenmeden çizilebilsin.
 */
export type BolgeAnahtari =
  | 'govde'
  | 'kanat'
  | 'kumanda'
  | 'kuyruk'
  | 'motor'
  | 'kamera'
  | 'inis'
  | 'anten';

export interface Bolge {
  anahtar: BolgeAnahtari;
  ad: string;
  aciklama: string;
  /** Bölge seçilince kameranın gideceği yer. */
  kamera: readonly [number, number, number];
  /** Kameranın bakacağı nokta; etiket de buraya tutunur. */
  hedef: readonly [number, number, number];
}

export const BOLGELER: readonly Bolge[] = [
  {
    anahtar: 'govde',
    ad: 'Gövde',
    aciklama: 'Aviyonik, batarya ve yakıtın taşındığı ana yapı.',
    kamera: [8, 3.2, 6],
    hedef: [0, 0.1, 0],
  },
  {
    anahtar: 'kanat',
    ad: 'Kanatlar',
    aciklama: 'Uzun ve dar kanat, düşük yakıtla havada uzun süre kalmayı sağlar.',
    kamera: [10, 6.5, 8],
    hedef: [3.4, 0.5, 0.3],
  },
  {
    anahtar: 'kumanda',
    ad: 'Kumanda yüzeyleri',
    aciklama: 'Flap ve kanatçıklar; servo motorlarla hareket eder.',
    kamera: [7.5, 4, -7],
    hedef: [4.2, 0.58, -0.31],
  },
  {
    anahtar: 'kuyruk',
    ad: 'V kuyruk',
    aciklama: 'Yön ve yükseklik kumandasını iki yüzeyde birleştirir.',
    kamera: [5, 4, -9.5],
    hedef: [0, 1, -3.9],
  },
  {
    anahtar: 'motor',
    ad: 'Motor ve pervane',
    aciklama: 'Arkadan itişli motor ve dört palli pervane.',
    kamera: [3.6, 1.8, -10],
    hedef: [0, 0.1, -5],
  },
  {
    anahtar: 'kamera',
    ad: 'Kamera',
    aciklama: 'Burun altındaki döner gündüz ve termal kamera.',
    kamera: [2.8, -0.3, 8.2],
    hedef: [0, -0.7, 4.1],
  },
  {
    anahtar: 'inis',
    ad: 'İniş takımı',
    aciklama: 'Burun ve ana iniş takımları, tekerlekler ve dikmeler.',
    kamera: [5.5, -0.2, 6],
    hedef: [0, -1.1, 0.8],
  },
  {
    anahtar: 'anten',
    ad: 'Antenler',
    aciklama: 'Uydu haberleşme kubbesi, GPS ve veri bağı antenleri.',
    kamera: [4, 4.2, 7],
    hedef: [0, 0.85, 3],
  },
];
