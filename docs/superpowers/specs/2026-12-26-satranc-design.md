# Satranç Öğrenme Uygulaması — Tasarım

## Amaç
Taşların hareketini bilen ama oyunu geliştirmek isteyen bir oyuncuya satranç öğretmek. chess.com'a benzeyen, sade bir web uygulaması. Bilgisayarda ve telefonda tarayıcıdan açılacak.

## Hedefler
- **Öğren:** Dersler taş hareketlerini atlıyor, bir üst seviyeden başlıyor.
- **Bulmacalar:** Seviyeye göre gelen taktik bulmacaları.
- **Bota karşı oyna:** Zorluk seçilebilir.
- **Analiz:** Biten oyunun hamle hamle değerlendirmesi.
- **Arkadaşla online oyna:** Oda koduyla (ikinci aşamada).
- **Ayarlar:** Tahta teması ve kare vurgu rengi seçenekleri.

## Hedef dışı
Üyelik ve giriş sistemi, rastgele rakip eşleştirme, ELO sıralaması, turnuvalar, ses ve gösterişli animasyonlar.

## Başarısızlık sayılır (çalışsa bile)
- Kalabalık, gösterişli bir arayüz.
- Derslerde zaten bilinen taş hareketlerine vakit harcanması.

## Bölümler

### Öğren (sırayla açılan dersler)
Her dersin kısa bir anlatımı ve sonunda tahtada alıştırması var. İlerleme tarayıcıda kaydedilir.

1. **Özel hamleler:** rok, geçerken alma, terfi; şah, mat ve pat farkı
2. **Temel matlar:** Vezir+Şah ve Kale+Şah ile mat, arka sıra matı
3. **Taktikler:** çatal, açmaz, şiş, açarak saldırı, çifte saldırı
4. **Açılış prensipleri:** merkez, taş geliştirme, erken rok; yaygın tuzaklar
5. **Oyunsonu temelleri:** piyon oyunsonu, karşı karşıya gelme (opozisyon), karenin kuralı

### Bulmacalar
- Lichess'in serbest lisanslı (CC0) veritabanından seçilmiş birkaç bin bulmaca; zorluk aralığı yaklaşık 600–1800.
- Yaklaşık 800 puanla başlarsın; çözdükçe puanın değişir ve sana uygun bulmacalar gelir.
- İpucu butonu var, konuya göre filtrelenebilir (çatal, 2 hamlede mat…).

### Bota karşı oyna
- Stockfish motoru tarayıcıda çalışır. 5 zorluk seviyesi: Yeni başlayan, Kolay, Orta, Zor, Usta.
- Renk seçimi, hamle geri alma ve "en iyi hamleyi göster" ipucu açılıp kapatılabilir.
- Oyun bitince tek tıkla Analiz'e geçilir.

### Analiz
- Her hamle etiketlenir: En iyi / İyi / Hatalı / Hata / Büyük hata.
- Kötü hamlede "daha iyisi şuydu" gösterilir, okla birlikte.
- Yanda değerlendirme çubuğu bulunur.

### Arkadaşla oyna (ikinci aşama)
- Bir kişi oda oluşturur, 6 karakterlik kodu arkadaşı girer.
- İki tarayıcı PeerJS ile doğrudan bağlanır; ek sunucu yok.
- Süre seçenekleri (3 / 10 / 30 dk / süresiz), teslim olma, beraberlik teklifi, basit sohbet.
- Bu bölüm için uygulamanın ücretsiz bir adreste yayınlanması gerekir (GitHub Pages veya Netlify).

### Ayarlar
- **Tahta teması (6 seçenek):** Yeşil (chess.com klasiği), Kahverengi/Ahşap, Mavi, Gri, Mor, Koyu.
- **Kare vurgu rengi** (taşa tıkladığında ve son hamlede karenin aldığı renk; 5 seçenek): Sarı (varsayılan), Mavi, Yeşil, Kırmızı, Mor.
- **Gidilebilecek kareler:** nokta ile gösterilsin mi (aç/kapa).
- **Koordinatlar:** göster/gizle.
- Seçimler tarayıcıda kalıcı olarak saklanır.

## Görünüm
```
┌────────┬──────────────────────────┬──────────────┐
│ Öğren  │                          │ Hamleler     │
│ Bulmaca│        T A H T A         │ 1. e4  e5    │
│ Bot    │                          │ 2. Af3 Ac6   │
│ Arkadaş│                          │              │
│ Analiz │                          │ [Geri][İleri]│
│ Ayarlar│                          │              │
└────────┴──────────────────────────┴──────────────┘
```
Koyu arka plan, sade düz renkler, gölge ve gradyan yok. Telefonda menü alta iner, hamle listesi tahtanın altına geçer.

## Nasıl yapılacak (benim tercihlerim)
| Konu | Tercih | Neden |
|---|---|---|
| Arayüz | React + Vite | Yaygın, hızlı; tahta bileşeni hazır |
| Kurallar | chess.js | Tüm kurallar hazır ve test edilmiş |
| Tahta | react-chessboard | Sürükle-bırak, tema ve vurgu desteği |
| Taşlar | Lichess "cburnett" seti | Ücretsiz; chess.com taşları telifli |
| Bot ve analiz | Stockfish (WASM, Web Worker) | En güçlü ücretsiz motor, sunucu gerekmez |
| Online oyun | PeerJS | Ücretsiz, sunucusuz |
| Kayıt | Tarayıcı belleği (localStorage) | Üyelik olmadığı için yeterli |

Proje klasörü: `C:\Users\ufuke\.gemini\antigravity\scratch\satranc`

### Değerlendirilen diğer yollar
- **Sunucu + veritabanı + üyelik** (Firebase veya Node): Online oyunu daha sağlam yapar, ama hesap açma ve bakım gerektirir. İki kişilik oyun için fazla.
- **Masaüstü programı:** Arkadaşla oynamayı ve telefondan açmayı zorlaştırır.

## Teslim sırası
1. Tahta, ayarlar (temalar ve vurgu renkleri) ve bota karşı oyun
2. Analiz
3. Bulmacalar
4. Dersler
5. Arkadaşla online oyun ve yayına alma

Her aşamadan sonra sana denetirim.
