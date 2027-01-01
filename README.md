<div align="center">

<h1>🛩️ İHA Envanter Sistemi</h1>

<p><b>İnsansız hava aracı filoları için parça, stok ve bakım takibi</b></p>

<p>
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 7" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="three.js" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
</p>

<p>
  <a href="#-özellikler">Özellikler</a> ·
  <a href="#-kurulum">Kurulum</a> ·
  <a href="#-ortam-değişkenleri">Ayarlar</a> ·
  <a href="#-roller">Roller</a> ·
  <a href="#-teknik-notlar">Teknik notlar</a>
</p>

<img src="docs/dashboard.png" alt="Dashboard: bekleyen talepler, kritik parçalar ve son stok hareketleri" width="850" />

</div>

Hangi parçadan kaç adet olduğu, hangi araca ne takıldığı ve taleplerin hangi aşamada olduğu tek yerden izlenir.

## ✨ Özellikler

<table>
<tr>
<td width="33%" valign="top"><h4>📦 Parça ve stok</h4>Depo bazlı giriş ve çıkış, hareket geçmişi, kritik stok uyarısı.</td>
<td width="33%" valign="top"><h4>🧾 Talep akışı</h4>Talepten onaya, siparişten teslimata kadar adım adım takip.</td>
<td width="33%" valign="top"><h4>🔧 Araç bakımı</h4>Parça değişimi stoktan düşer, yerinde tamir ayrıca kaydedilir.</td>
</tr>
<tr>
<td valign="top"><h4>🛩️ 3D görünüm</h4>Araç detayında döndürülebilir, parçaları seçilebilir temsili model.</td>
<td valign="top"><h4>📊 Dashboard</h4>Bekleyen talepler, kritik parçalar ve son hareketler.</td>
<td valign="top"><h4>🔐 Rol bazlı yetki</h4>Teknisyen ve yönetici için ayrı yetkiler, JWT ile oturum.</td>
</tr>
</table>

<div align="center">
<img src="docs/3d-gorunum.png" alt="Araç detay sayfasında 3D İHA modeli, motor ve pervane seçili" width="850" />
</div>

### Talep nasıl ilerler?

```mermaid
flowchart LR
    A[📝 Beklemede] -->|onay| B[✅ Onaylandı]
    A -->|red| C[❌ Reddedildi]
    B -->|sipariş| D[🚚 Sipariş verildi]
    D -->|teslim| E[📦 Teslim alındı]
```

Teslim alınan miktar stoğa otomatik eklenir.

## 🚀 Kurulum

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

<details>
<summary><b>🐳 Docker ile çalıştırma</b></summary>

<br />

`backend/.env` hazır olmalıdır. Veritabanı konteynere dahil değildir.

```bash
docker compose up --build
```

Uygulama http://localhost:8080 adresinde açılır. Migration'lar açılışta uygulanır; seed'i `backend` klasöründen ayrıca çalıştırın.

</details>

## 🔑 Ortam değişkenleri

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

> [!WARNING]
> `.env` dosyalarını commit etmeyin.

## 👥 Roller

| İşlem | Teknisyen | Yönetici |
|---|:---:|:---:|
| Parça ve araçları görüntüleme | ✅ | ✅ |
| Bakım kaydı girme | ✅ | ✅ |
| Talep açma | ✅ | — |
| Talepleri görme | Kendi talepleri | Tümü |
| Talep onaylama, sipariş ve teslim alma | — | ✅ |
| Stok, tanım ve kullanıcı yönetimi | — | ✅ |

## 🧠 Teknik notlar

- **Stok tutarlılığı:** `StokKalem` anlık miktarı, `StokHareketi` geçmişi tutar. İkisi aynı transaction içinde yazılır ve stok eksiye düşemez.
- **Talep durumları:** Geçişler backend'de denetlenir. Örneğin yalnızca onaylı talepten sipariş açılır ve bir talebin tek siparişi olur.
- **Yetki:** Kısıtlar arayüze değil, backend'deki JWT ve rol kontrolüne dayanır. Şifreler bcrypt ile özetlenir.
- **Model ve araç ayrımı:** `IhaModeli` tipi, `IhaAraci` kuyruk numaralı fiziksel aracı temsil eder.

## 🗂️ Proje yapısı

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
