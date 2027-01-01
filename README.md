# İHA Envanter Sistemi

İnsansız hava aracı filoları için parça, stok ve bakım takip uygulaması. Hangi parçadan kaç adet olduğu, hangi araca ne takıldığı ve taleplerin hangi aşamada olduğu tek yerden izlenir.

## Özellikler

- **Parça ve stok:** depo bazlı giriş ve çıkış, hareket geçmişi, kritik stok uyarısı
- **Talep akışı:** talep → onay veya red → sipariş → teslim
- **Araç bakımı:** parça değişimi (stoktan düşer) ve yerinde tamir kayıtları
- **3D görünüm:** araç detayında döndürülebilir temsili İHA modeli
- **Dashboard:** bekleyen talepler, kritik parçalar ve son hareketler

## Teknolojiler

| Katman | Kullanılanlar |
|---|---|
| Backend | NestJS 11, Prisma 7, PostgreSQL, JWT |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS 4, TanStack Query, three.js |
| Dağıtım | Docker Compose, nginx |

## Kurulum

Gerekenler: Node.js 20.19+, 22.12+ veya 24 ve bir PostgreSQL veritabanı (örneğin Supabase).

**Backend**

```bash
cd backend
npm install
cp .env.example .env        # değerleri doldurun
npx prisma generate
npx prisma migrate deploy
npx prisma db seed          # ilk hesaplar ve Ana Depo
npm run start:dev
```

**Frontend** (ayrı terminalde)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

| | Adres |
|---|---|
| Uygulama | http://localhost:5174 |
| API | http://localhost:3000 |
| API dokümantasyonu (Swagger) | http://localhost:3000/api |

Seed iki hesap açar: `admin@iha.com` ve `teknisyen@iha.com`. Şifreleri `.env` içindeki `SEED_*` değerleridir.

### Docker

`backend/.env` hazır olmalıdır. Veritabanı konteynere dahil değildir.

```bash
docker compose up --build
```

Uygulama http://localhost:8080 adresinde açılır. Migration'lar açılışta uygulanır; seed'i `backend` klasöründen ayrıca çalıştırın.

## Ortam değişkenleri

`backend/.env`:

| Değişken | Açıklama |
|---|---|
| `DATABASE_URL` | Uygulamanın veritabanı bağlantısı (Supabase'de port 6543) |
| `DIRECT_URL` | Migration bağlantısı (Supabase'de port 5432) |
| `JWT_SECRET` | Token imzalama anahtarı; uzun ve rastgele olmalı |
| `JWT_EXPIRES_IN` | Oturum süresi, örneğin `1d` |
| `CORS_ORIGIN` | İzin verilen frontend adresleri, virgülle ayrılır; `*` kabul edilmez |
| `SEED_YONETICI_SIFRE`, `SEED_TEKNISYEN_SIFRE` | İlk hesapların şifreleri, en az 8 karakter |

`frontend/.env` yalnızca backend adresini (`VITE_API_URL`) içerir. Bu değer derleme sırasında gömülür; değişirse frontend yeniden derlenmelidir.

> `.env` dosyalarını commit etmeyin.

## Roller

| İşlem | Teknisyen | Yönetici |
|---|:---:|:---:|
| Parça ve araçları görüntüleme | ✓ | ✓ |
| Bakım kaydı girme | ✓ | ✓ |
| Talep açma | ✓ | |
| Talepleri görme | Kendi talepleri | Tümü |
| Talep onaylama, sipariş ve teslim alma | | ✓ |
| Stok, tanım ve kullanıcı yönetimi | | ✓ |

## Önemli teknik noktalar

- **Stok tutarlılığı:** `StokKalem` anlık miktarı, `StokHareketi` geçmişi tutar. İkisi aynı transaction içinde yazılır ve stok eksiye düşemez.
- **Talep durumları:** Geçişler backend'de denetlenir. Örneğin yalnızca onaylı talepten sipariş açılır ve bir talebin tek siparişi olur.
- **Yetki:** Kısıtlar arayüze değil, backend'deki JWT ve rol kontrolüne dayanır. Şifreler bcrypt ile özetlenir.
- **Model ve araç ayrımı:** `IhaModeli` tipi, `IhaAraci` kuyruk numaralı fiziksel aracı temsil eder.

## Proje yapısı

```
backend/
  prisma/       şema, migration'lar ve seed
  src/          modüller (parcalar, stok, talepler, siparisler, bakim…)
frontend/
  src/pages/       ekranlar
  src/components/  ortak bileşenler, 3D görünüm (iha3d)
  src/hooks/       veri çekme
docker-compose.yml
```
