# Neİzlesek (Next.js + TMDB + OMDb)

Türkiye'deki ücretli izleme platformlarına, seçilen 1–3 referans filme, tür/süre/IMDb/Rotten Tomatoes filtrelerine göre film öneren web uygulaması.

## 1. Kurulum

```bash
npm install
cp .env.example .env.local
```

`.env.local` dosyasını açıp iki anahtarını yapıştır:

```env
TMDB_READ_ACCESS_TOKEN=tmdb_read_access_tokenin
OMDB_API_KEY=omdb_api_keyin
```

> **Güvenlik Notu:** `.env.local` dosyası `.gitignore` içinde olduğu için GitHub'a yüklenmez. Anahtarlarını asla koda doğrudan yazma.

## 2. Yerelde Çalıştırma

```bash
npm run dev
```

Tarayıcıdan `http://localhost:3000` adresini aç.

## 3. Vercel ile Yayına Alma (2 dakika)

1. Projeyi kendi GitHub repona yükle.
2. [vercel.com](https://vercel.com) üzerinden repoyu import et.
3. **Environment Variables** bölümüne `TMDB_READ_ACCESS_TOKEN` ve `OMDB_API_KEY` değerlerini ekle.
4. **Deploy** butonuna bas — canlı linkin hazır!
