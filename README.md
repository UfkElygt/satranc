# Satranç — Öğren, Bulmaca Çöz, Analiz Et

Tamamen tarayıcı içinde çalışan (sunucusuz), Türkçe satranç öğrenme, taktik bulmaca, Stockfish bot ve oyun analizi web uygulaması.

## Özellikler

- **Öğren (7 Bölüm / 25 Etkileşimli Ders):** Özel hamleler, temel matlar, taktikler, açılış prensipleri, **Beyaz ile açılışlar** (İtalyan, İspanyol, Vezir Gambiti, Londra, İskoç), **Siyah ile savunmalar** (Sicilya, Fransız, Caro-Kann, Şah-Hint, Slav) ve oyunsonu temelleri.
- **Bulmacalar (3.000 Lichess Bulmacası):** Elo tabanlı uyarlanabilir puan sistemi, 14 taktik konusu filtresi, 2 aşamalı ipucu, yanlış hamlede Stockfish çürütme oku + Türkçe açıklama ve güçlü/geliştirilebilir konu istatistikleri.
- **Bota Karşı Oyna:** Tarayıcı içi Stockfish 19 WebAssembly motoru ile 5 zorluk seviyesi (`Yeni başlayan` → `Usta`), geri alma, ipucu ve tek tıkla analize geçiş.
- **Oyun Analizi:** Değerlendirme çubuğu, tahta üzerinde vektörel kalite rozetleri (`!!`, `!`, `?!`, `?`, `??`), en iyi hamle okları, tahtada canlı deneme varyantı oynatma, PGN yapıştırma ve **Chess.com** kullanıcı adıyla son maçları çekip analiz etme.
- **Görsel & Ses:** 6 tahta teması, 5 vurgu rengi, Web Audio ses efektleri, tek tıkla sessize alma ve masaüstü + mobil uyumlu arayüz.

## Bilgisayarda Çalıştırma

### Tek Tıkla (Windows)
Proje klasöründeki **`baslat.bat`** dosyasına çift tıklayın (tarayıcıda otomatik açılır).

### Komut Satırı ile
```bash
npm install
npm run dev
```

Derleme ve testler:
```bash
npm test
npm run build
npm run lint
```

## Web Sitesi Olarak Yayınlama

Proje tamamen statik derlendiği (`dist/`) ve göreli yollar (`base: './'`) kullandığı için hem kök alan adlarında hem alt klasörlerde ek ayar gerektirmeden çalışır:

- **GitHub Pages:** `.github/workflows/deploy.yml` hazırdır. Repo ayarlarından **Settings → Pages → Source: GitHub Actions** seçildiğinde `main` dalına yapılan her gönderimde site otomatik yayınlanır.
- **Vercel / Netlify / Cloudflare Pages:** GitHub reposunu bağlayıp Build Command olarak `npm run build`, Output Directory olarak `dist` seçmeniz yeterlidir.

## Lisans ve Veri Kaynakları

- Bulmaca veri seti (`public/puzzles.json`): [Lichess Açık Bulmaca Veritabanı](https://database.lichess.org/#puzzles) (**CC0 1.0** kamu malı).
- Satranç motoru: [Stockfish.js](https://github.com/nmrugg/stockfish.js) (**GPLv3**).
- Satranç taşları ve tahta bileşeni: `react-chessboard` & `chess.js` (**MIT / BSD**).
