import type { Lesson, LessonChapter } from './types'

const ARROW_GREEN = '#5c9a42'
const ARROW_AMBER = '#e5a93c'
const ARROW_RED = '#d04b4b'

export const LESSON_CHAPTERS: readonly LessonChapter[] = [
  {
    id: 'ozel',
    title: 'Özel hamleler',
    subtitle: 'Rok, geçerken alma ve piyon terfisi',
  },
  {
    id: 'matlar',
    title: 'Temel matlar',
    subtitle: 'Vezir, kale ve arka sıra matları',
  },
  {
    id: 'taktik',
    title: 'Taktikler',
    subtitle: 'Çatal, açmaz, şiş ve açarak saldırı',
  },
  {
    id: 'acilis',
    title: 'Açılış prensipleri',
    subtitle: 'Merkez kontrolü, taş geliştirme ve tuzaklar',
  },
  {
    id: 'acilis-beyaz',
    title: 'Beyaz ile açılışlar',
    subtitle: 'İtalyan, İspanyol, Vezir Gambiti, Londra ve İskoç',
  },
  {
    id: 'acilis-siyah',
    title: 'Siyah ile savunmalar',
    subtitle: 'Sicilya, Fransız, Caro-Kann, Şah-Hint ve Slav',
  },
  {
    id: 'oyunsonu',
    title: 'Oyunsonu temelleri',
    subtitle: 'Opozisyon, geçer piyon ve karenin kuralı',
  },
]

export const LESSONS: readonly Lesson[] = [
  // ── 1. Özel hamleler ───────────────────────────────────────────────────────
  {
    id: 'ozel-rok',
    chapterId: 'ozel',
    title: 'Rok (Şahı güvene al)',
    summary: 'Tek hamlede şahını kenara sakla ve kaleni oyuna kat.',
    explanation: [
      'Rok, satrançta aynı hamlede iki taşı birden hareket ettirdiğin tek kuraldır: şah kaleye doğru iki kare ilerler, kale de şahın üzerinden atlayarak hemen yanına yerleşir.',
      'Rok yapabilmek için şahın ve ilgili kalenin daha önce hiç oynamamış olması, aralarındaki karelerin boş olması gerekir. Ayrıca şahın tehdit altındayken, tehdit altındaki bir kareden geçerek veya tehdit altındaki bir kareye rok yapılamaz.',
      'Kısa rok (e1→g1) şahı merkezdeki tehlikeden uzaklaştırırken h1 karesindeki kaleyi f1 hattından hızla oyuna sokar.',
    ],
    introFen:
      'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    introArrows: [
      { from: 'e1', to: 'g1', color: ARROW_GREEN },
      { from: 'h1', to: 'f1', color: ARROW_AMBER },
    ],
    exerciseFen:
      'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    playerColor: 'w',
    prompt: 'Beyaz ile kısa rok yaparak şahını güvene al.',
    steps: [
      {
        acceptedMoves: ['e1g1'],
        wrongHint:
          'Şahını e1 karesinden iki kare sağa, g1 karesine götürerek kısa rok yap.',
        successNote:
          'Kısa rok tamamlandı! Şahın koruma altında, kalen f1 karesinden oyuna hazır.',
      },
    ],
    takeaway: 'Açılışta şahı erken rokla güvene almak hem savunmanı hem kale aktiviteni güçlendirir.',
    checkRule: 'castle',
  },
  {
    id: 'ozel-gecerken-alma',
    chapterId: 'ozel',
    title: 'Geçerken alma (En passant)',
    summary: 'İki kare çıkıp piyonunu atlatmaya çalışan rakip piyonu yakala.',
    explanation: [
      'Piyonun 5. yatayda (Siyah için 4. yatayda) beklerken, yan dikeydeki rakip piyon başlangıç karesinden iki kare birden çıkıp tam yanına gelirse onu sanki tek kare ilerlemiş gibi çaprazdan alabilirsin.',
      'Bu kuralın en kritik şartı zamanlamadır: geçerken alma hakkı yalnızca rakip piyonun iki kare çıktığı hamlenin hemen ardından geçerlidir. Bir tur beklersen hak kaybolur.',
      'Tahtada siyah d7 piyonu az önce d5 karesine çıktı; e5 piyonunla boş olan d6 karesine çapraz inerek d5 piyonunu kaldırabilirsin.',
    ],
    introFen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3',
    introArrows: [
      { from: 'e5', to: 'd6', color: ARROW_GREEN },
      { from: 'd5', to: 'd6', color: ARROW_AMBER },
    ],
    exerciseFen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3',
    playerColor: 'w',
    prompt: 'Siyah az önce d7-d5 oynadı. e5 piyonunla geçerken alma yap.',
    steps: [
      {
        acceptedMoves: ['e5d6'],
        wrongHint:
          'e5 piyonunu boş olan d6 karesine çapraz oynayarak d5 piyonunu geçerken al.',
        successNote:
          'Harika! d5 piyonu tahtadan kalktı ve merkezde güçlü bir piyon kazandın.',
      },
    ],
    takeaway: 'Geçerken alma yalnızca rakip piyon iki kare çıktığı turun hemen ardından yapılabilir.',
    checkRule: 'enPassant',
  },
  {
    id: 'ozel-terfi-pat',
    chapterId: 'ozel',
    title: 'Terfi ve şah-mat-pat farkı',
    summary: 'Piyonunu son yatayda güçlü taşa çevirirken pat tuzağından kaçın.',
    explanation: [
      'Bir piyon karşı tarafın son yatayına ulaştığında Vezir, Kale, Fil veya At taşlarından birine terfi eder. Çoğu zaman en güçlü seçenek Vezir olsa da bazen Kale veya At seçmek daha güvenli olabilir.',
      'Şah mat ile pat arasındaki fark hayati önem taşır: rakip şah tehdit altındaysa ve kaçışı yoksa Şah Mat olur ve kazanırsın. Rakip şah tehdit altında değilse ancak yapabileceği hiçbir yasal hamle kalmadıysa Pat olur ve oyun berabere biter!',
      'Bu konumda h6 piyonunu h7 karesine sürmek (1. h7) siyah şaha şah çekmeden tüm yasal hamlelerini kapatır ve oyunu pat — berabere bitirir. Bunun yerine a7 piyonunu Vezir veya Kaleye terfi ettirerek (a8=V / a8=K) doğrudan şah mat yapabilirsin.',
    ],
    introFen: '7k/P7/6KP/8/8/8/8/8 w - - 0 1',
    introArrows: [
      { from: 'a7', to: 'a8', color: ARROW_GREEN },
      { from: 'a8', to: 'h8', color: ARROW_AMBER },
    ],
    exerciseFen: '7k/P7/6KP/8/8/8/8/8 w - - 0 1',
    playerColor: 'w',
    prompt: 'Pat tuzağına düşmeden a7 piyonunu terfi ettirip şah mat yap.',
    steps: [
      {
        acceptedMoves: ['a7a8q', 'a7a8r'],
        wrongHint:
          'a7 piyonunu a8 karesine sürüp Vezir veya Kale seç (a8=V / a8=K)! h6 piyonunu h7\'ye sürmek siyah şaha şah çekmeden yasal hamle bırakmaz ve pat (berabere) olur.',
        successNote:
          'Mükemmel! Piyon terfisi ile 8. yataydan doğrudan şah mat yaptın.',
      },
    ],
    takeaway: 'Öndeyken her hamlede rakibin en az bir yasal hamlesi kalıp kalmadığını kontrol et ki pat olmasın.',
    checkRule: 'promotion',
  },

  // ── 2. Temel matlar ────────────────────────────────────────────────────────
  {
    id: 'matlar-vezir-sah',
    chapterId: 'matlar',
    title: 'Vezir + Şah matı',
    summary: 'Şahının desteğiyle veziri rakip şahın dibine getirip mat et.',
    explanation: [
      'Vezir tek başına rakip şahı kenara sıkıştırabilir ama mat etmek için kendi şahının desteğine ihtiyaç duyar. Önce rakip şahı tahtanın kenarına it, sonra kendi şahını onun karşısına getir.',
      'Kendi şahın vezirin ineceği kareyi koruduğunda vezir rakip şahın tam önüne oturur. Buna "ölüm öpücüğü" matı denir: rakip şah korunan veziri alamaz ve kenardaki tüm kaçış kareleri kapalıdır.',
      'Vezir çok fazla kareyi kontrol ettiği için son aşamada pat vermemeye dikkat et; mat karesini şahınla koruduğundan emin ol.',
    ],
    introFen: '4k3/8/4K3/8/1Q6/8/8/8 w - - 0 1',
    introArrows: [
      { from: 'b4', to: 'e7', color: ARROW_GREEN },
      { from: 'e6', to: 'e7', color: ARROW_AMBER },
    ],
    exerciseFen: '4k3/8/4K3/8/1Q6/8/8/8 w - - 0 1',
    playerColor: 'w',
    prompt: 'Şahının e6 desteğini kullanarak tek hamlede şah mat yap.',
    steps: [
      {
        acceptedMoves: ['b4e7', 'b4b8'],
        wrongHint:
          'Vezirini e6 şahının koruduğu e7 karesine (veya 8. yatayda b8 karesine) getirerek mat yapabilirsin.',
        successNote:
          'Tebrikler! Şahının koruması altında vezir rakip şaha kaçış bırakmadı.',
      },
    ],
    takeaway: 'Vezir + Şah matında rakip şahı kenara it, şahını karşısına getir ve pat vermeden bitir.',
    checkRule: 'checkmate',
  },
  {
    id: 'matlar-kale-sah',
    chapterId: 'matlar',
    title: 'Kale + Şah matı',
    summary: 'Şahınla kaçış yolunu kes, kaleyle son yatayda matı tamamla.',
    explanation: [
      'Kale + Şah matının sırrı iki taşın iş birliğidir. Rakip şah kenara sıkıştığında kendi şahını tam karşısına (arada bir kare olacak şekilde) yerleştir.',
      'Şahın e6 karesindeyken d7, e7 ve f7 karelerinin tamamını kapatır. Böylece siyah şah 7. yataya inemez ve yalnızca 8. yatayda kalır.',
      'Bu kutu kapandığında kalenin 8. yataya çıkması rakip şaha hiçbir kaçış karesi bırakmadan doğrudan şah mat yapar.',
    ],
    introFen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1',
    introArrows: [
      { from: 'a1', to: 'a8', color: ARROW_GREEN },
      { from: 'e6', to: 'e7', color: ARROW_AMBER },
    ],
    exerciseFen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1',
    playerColor: 'w',
    prompt: 'Şahın 7. yatayı kapatmış durumda. Kalenle mat hamlesini oyna.',
    steps: [
      {
        acceptedMoves: ['a1a8'],
        wrongHint:
          'Şahın zaten d7-e7-f7 karelerini tutuyor. Kaleni 8. yataya (a8) çıkararak şah mat yap.',
        successNote: 'Temiz bir Kale + Şah matı! İki taşın uyumu oyunu bitirdi.',
      },
    ],
    takeaway: 'Kale matında şahın karşı şahın kaçış yatayını keser, kale son darbeyi vurur.',
    checkRule: 'checkmate',
  },
  {
    id: 'matlar-arka-sira',
    chapterId: 'matlar',
    title: 'Arka sıra matı',
    summary: 'Kendi piyonlarının ardında sıkışmış şahı 8. yataydan cezalandır.',
    explanation: [
      'Rok yaptıktan sonra şahın önündeki f-g-h piyonları harika bir kalkan olur; fakat hiç ilerletilmezlerse şahın yukarı kaçmasını da engellerler.',
      'Son yatayı koruyan bir kale veya vezir kalmadığında, rakip kalenin ya da vezirin 8. yataya inmesi tek hamlede "arka sıra matı" getirir.',
      'Kendi oyunlarında bu tuzağa düşmemek için oyun ortası ilerlediğinde şaha bir "hava deliği" (örneğin h3 veya g3) açmayı unutma.',
    ],
    introFen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    introArrows: [
      { from: 'd1', to: 'd8', color: ARROW_GREEN },
      { from: 'd8', to: 'g8', color: ARROW_AMBER },
    ],
    exerciseFen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    playerColor: 'w',
    prompt: 'Siyah şah kendi piyonlarının arkasına sıkışmış. Arka sıra matı yap.',
    steps: [
      {
        acceptedMoves: ['d1d8'],
        wrongHint:
          'Açık d-dikeyinden kaleni 8. yataya (d8) indirerek arka sıra matı yap.',
        successNote:
          'Arka sıra matı! Siyah şah kendi piyonları yüzünden 7. yataya kaçamadı.',
      },
    ],
    takeaway: 'Savunmasız arka sıra en yaygın mat motifidir; hem fırsat kolla hem kendi şahına hava deliği bırak.',
    checkRule: 'checkmate',
  },

  // ── 3. Taktikler ───────────────────────────────────────────────────────────
  {
    id: 'taktik-catal',
    chapterId: 'taktik',
    title: 'Çatal (At çatalı)',
    summary: 'Tek bir at sıçrayışıyla hem şaha hem vezire aynı anda saldır.',
    explanation: [
      'Çatal, tek bir taşla rakibin iki veya daha fazla değerli taşına aynı anda saldırmaktır. Rakip hamlede yalnızca bir taşı kurtarabileceği için diğerini kaybeder.',
      'Atlar çatalın ustasıdır: diğer taşların üzerinden atlayabilirler ve saldırıları araya taş koyularak kapatılamaz. Hedeflerden biri şah olduğunda (şah-vezir çatalı) rakip mutlaka şahını kurtarmak zorundadır.',
      'Bu konumda d5 atın c7 karesine zıplayarak hem e8 şahına hem a6 vezirine aynı anda saldırabilir.',
    ],
    introFen: '4k3/5ppp/q7/3N4/8/8/5PPP/6K1 w - - 0 1',
    introArrows: [
      { from: 'd5', to: 'c7', color: ARROW_GREEN },
      { from: 'c7', to: 'e8', color: ARROW_AMBER },
      { from: 'c7', to: 'a6', color: ARROW_AMBER },
    ],
    exerciseFen: '4k3/5ppp/q7/3N4/8/8/5PPP/6K1 w - - 0 1',
    playerColor: 'w',
    prompt: 'Atınla şah-vezir çatalı at ve ardından siyah veziri kazan.',
    steps: [
      {
        acceptedMoves: ['d5c7'],
        reply: 'e8d7',
        wrongHint:
          'Atını c7 karesine zıplatırsan hem e8 şahına şah çekersin hem a6 vezirine saldırırsın.',
        successNote: 'Harika çatal! Siyah şahını kaçmak zorunda kaldı.',
      },
      {
        acceptedMoves: ['c7a6'],
        wrongHint: 'Şimdi çatalın ödülünü topla: a6 karesindeki veziri atınla al.',
        successNote: 'Tebrikler! Tek bir at çatalıyla rakip veziri kazandın.',
      },
    ],
    takeaway: 'Rakip şah ve vezir aynı renkteki karelerde yakın duruyorsa her zaman at çatalı ara.',
  },
  {
    id: 'taktik-acmaz-sis',
    chapterId: 'taktik',
    title: 'Açmaz ve şiş',
    summary: 'Aynı hatta dizilmiş rakip taşları uzun menzilli taşınla avla.',
    explanation: [
      'Açmaz ve şiş, kale, fil ve vezir gibi düz ya da çapraz giden taşların en etkili silahlarıdır. Açmazda öndeki taş kıpırdayamaz çünkü arkasında daha değerli bir taş (veya şah) vardır.',
      'Şiş ise açmazın tersidir: önce daha değerli taşa (çoğunlukla şaha) saldırırsın. Öndeki taş mecburen hattan çekilince arkasında saklanan taş savunmasız kalır.',
      'Aşağıdaki konumda siyah şah (e7) ve siyah vezir (a7) aynı 7. yatayda dizilmiş. Kaleni h7 karesine çıkararak şah çek ve arkadaki veziri şişle!',
    ],
    introFen: '8/q3k3/5pp1/8/8/8/4PPP1/5K1R w - - 0 1',
    introArrows: [
      { from: 'h1', to: 'h7', color: ARROW_GREEN },
      { from: 'h7', to: 'e7', color: ARROW_AMBER },
      { from: 'e7', to: 'a7', color: ARROW_AMBER },
    ],
    exerciseFen: '8/q3k3/5pp1/8/8/8/4PPP1/5K1R w - - 0 1',
    playerColor: 'w',
    prompt: '7. yatayda şiş kurarak siyah veziri kazan.',
    steps: [
      {
        acceptedMoves: ['h1h7'],
        reply: 'e7e6',
        wrongHint:
          'Kaleni h7 karesine çıkar: siyah şaha şah çekersin ve şah çekilince arkasındaki a7 veziri düşer.',
        successNote: 'Şiş kuruldu! Siyah şah 7. yatayı terk etmek zorunda kaldı.',
      },
      {
        acceptedMoves: ['h7a7'],
        wrongHint: 'Yol açıldı! Şimdi a7 karesindeki siyah veziri kalenle al.',
        successNote: 'Mükemmel! Şiş taktiğiyle veziri bedavaya kazandın.',
      },
    ],
    takeaway: 'Rakibin şahı ve değerli taşı aynı dikey, yatay veya çaprazda dizildiyse hemen şiş ya da açmaz ara.',
  },
  {
    id: 'taktik-acarak-saldiri',
    chapterId: 'taktik',
    title: 'Açarak saldırı ve çifte şah',
    summary: 'Öndeki taşı çekip arkadaki filin yolunu açarak iki tehdidi birleştir.',
    explanation: [
      'Açarak saldırıda bir taşını oynattığında, hemen arkasında bekleyen uzun menzilli taşın (kale, fil veya vezir) yolu açılır ve rakibe sürpriz bir saldırı başlar.',
      'Açılan hat doğrudan rakip şaha bakıyorsa buna "açarak şah" denir. Eğer oynattığın taş da aynı anda şah çekiyorsa oluşan "çifte şah"ta rakip hiçbir taşı araya koyamaz ve tehdit eden taşları alamaz — tek çaresi şahını kaçmaktır!',
      'Tahtada a2 filin g8 şahına bakıyor, arada sadece d5 kalen var. Kaleni d8 karesine çıkarırsan hem çifte şah çekersin hem de a8 vezirini tehdit edersin!',
    ],
    introFen: 'q5k1/7p/8/2pR4/8/8/B4PPP/6K1 w - - 0 1',
    introArrows: [
      { from: 'd5', to: 'd8', color: ARROW_GREEN },
      { from: 'a2', to: 'g8', color: ARROW_AMBER },
      { from: 'd8', to: 'a8', color: ARROW_AMBER },
    ],
    exerciseFen: 'q5k1/7p/8/2pR4/8/8/B4PPP/6K1 w - - 0 1',
    playerColor: 'w',
    prompt: 'Açarak çifte şah çek ve ardından a8 vezirini yakala.',
    steps: [
      {
        acceptedMoves: ['d5d8'],
        reply: 'g8g7',
        wrongHint:
          'Kaleni d8 karesine oyna: a2 filinin g8 şahına yolu açılır, çifte şah oluşur ve siyah vezir kaleni alamaz!',
        successNote:
          'Müthiş çifte şah! Siyah vezir kaleni alamadı ve şah g7\'ye kaçmak zorunda kaldı.',
      },
      {
        acceptedMoves: ['d8a8'],
        wrongHint: 'Şimdi savunmasız kalan a8 karesindeki siyah veziri kalenle al.',
        successNote: 'Harika! Açarak çifte şah taktiğiyle veziri kazandın.',
      },
    ],
    takeaway: 'Bir taşın rakip şahla aynı hizadaysa, aradaki kendi taşını tehdit yaratan bir kareye çekerek açarak saldırı kur.',
  },

  // ── 4. Açılış prensipleri ──────────────────────────────────────────────────
  {
    id: 'acilis-merkez',
    chapterId: 'acilis',
    title: 'Merkezi kontrol et',
    summary: 'e4 ve d4 piyonlarıyla tahtanın kalbini ele geçir.',
    explanation: [
      'Tahtanın tam ortasındaki dört kare (d4, e4, d5, e5) oyunun kavşağıdır. Merkezde konumlanan taşlar her iki kanada hızla ulaşır ve kenardaki taşlara göre çok daha fazla kareyi kontrol eder.',
      'Açılışta ilk hedeflerinden biri merkez piyonlarını (e4 ve d4) sürerek alan kazanmak ve fillerinin önünü açmaktır.',
      'Rakip 1...d6 oynayarak merkeze hemen itiraz etmediğinde, ikinci merkez piyonunu da d4 karesine sürüp ideal piyon merkezini kurabilirsin.',
    ],
    introFen: 'rnbqkbnr/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    introArrows: [
      { from: 'd2', to: 'd4', color: ARROW_GREEN },
      { from: 'e4', to: 'd5', color: ARROW_AMBER },
      { from: 'd4', to: 'e5', color: ARROW_AMBER },
    ],
    exerciseFen: 'rnbqkbnr/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    playerColor: 'w',
    prompt: 'Siyah merkezi sana bıraktı. İdeal piyon merkezini kur.',
    steps: [
      {
        acceptedMoves: ['d2d4'],
        wrongHint:
          'd2 piyonunu iki kare ileri, d4 karesine sürerek e4 ile yan yana güçlü bir merkez kur.',
        successNote:
          'Mükemmel! e4 ve d4 piyonlarıyla merkezi tamamen kontrol altına aldın.',
      },
    ],
    takeaway: 'Açılışta rakip izin verirse iki merkez piyonunu birden (e4 ve d4) yerleştirip taşlarına alan aç.',
  },
  {
    id: 'acilis-gelisim-rok',
    chapterId: 'acilis',
    title: 'Taş geliştirme ve erken rok',
    summary: 'Önce hafif taşlarını merkeze doğru geliştir, sonra şahını rokla koru.',
    explanation: [
      'Açılışta her hamlede yeni bir hafif taşı (at ve fil) başlangıç karesinden çıkarıp etkin karelere yerleştirmek büyük üstünlük sağlar. Aynı taşı gereksiz yere tekrar oynatma ve veziri çok erken çıkarıp hedef haline getirme.',
      'Şah kanadındaki at (Nf3) ve fil (Bc4 veya Bb5) çıktığında şah ile kale arasındaki tüm kareler boşalır. Böylece ilk fırsatta kısa rok yapabilirsin.',
      'Şimdi önce f1 filini aktif bir kareye geliştir, rakibin cevabının ardından hemen kısa rok yaparak açılışını tamamla.',
    ],
    introFen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    introArrows: [
      { from: 'f1', to: 'c4', color: ARROW_GREEN },
      { from: 'e1', to: 'g1', color: ARROW_AMBER },
    ],
    exerciseFen:
      'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    playerColor: 'w',
    prompt: 'f1 filini geliştir (c4 veya b5) ve ardından kısa rok yap.',
    steps: [
      {
        acceptedMoves: ['f1c4', 'f1b5'],
        reply: 'f8c5',
        wrongHint:
          'Önce şah kanadındaki f1 filini c4 (İtalyan) veya b5 (İspanyol) karesine çıkararak rok yolunu aç.',
        successNote: 'Harika gelişim! Artık şah ile kale arasındaki yol tamamen boş.',
      },
      {
        acceptedMoves: ['e1g1'],
        wrongHint:
          'Şimdi e1 şahını g1 karesine götürerek kısa rok yap ve şahını güvene al.',
        successNote:
          'Tebrikler! Hızlı taş gelişimi ve erken rok ile sağlam bir açılış kurdun.',
      },
    ],
    takeaway: 'Önce merkez, sonra at ve fillerin gelişimi, hemen ardından erken rok: sağlam açılışın altın sırası budur.',
    checkRule: 'castle',
  },
  {
    id: 'acilis-tuzaklar',
    chapterId: 'acilis',
    title: 'Yaygın açılış tuzakları (Çoban matı)',
    summary: 'f7 karesini hedefleyen erken vezir saldırısını soğukkanlılıkla püskürt.',
    explanation: [
      'Başlangıç seviyesinde en sık karşılaşılan tuzak Çoban Matıdır: Beyaz vezirini h5\'e, filini c4\'e çıkararak yalnızca şahın koruduğu zayıf f7 karesinden mat (Vxf7#) tehdit eder.',
      'Bu durumda panikleyip vezire saldırmak için Af6?? oynamak büyük hatadır; çünkü f7 karesini kapatmaz ve Beyaz hemen Vxf7# ile mat eder!',
      'Doğru savunma g7-g6 piyon hamlesidir: e5 piyonun zaten c6 atıyla korunduğu için g6 hem vezirin f7 yolunu keser hem de vezire saldırarak Beyaz\'a tempo kaybettirir.',
    ],
    introFen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    introArrows: [
      { from: 'h5', to: 'f7', color: ARROW_RED },
      { from: 'c4', to: 'f7', color: ARROW_RED },
      { from: 'g7', to: 'g6', color: ARROW_GREEN },
    ],
    exerciseFen:
      'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    playerColor: 'b',
    prompt: 'Siyah ile oynuyorsun! Vxf7# mat tehdidini durdur ve beyaz veziri kov.',
    steps: [
      {
        acceptedMoves: ['g7g6'],
        wrongHint:
          'Af6 oynamak Vxf7# matına izin verir! g7 piyonunu g6 karesine sürerek hem f7 yolunu kapat hem beyaz vezire saldır.',
        successNote:
          'Harika savunma! Mat tehdidi bitti ve beyaz vezir geri kaçmak zorunda kaldı.',
      },
    ],
    takeaway: 'f7 (veya f2) karesine gelen erken vezir saldırılarını paniklemeden g6 ile kesip tempo kazan.',
  },

  // ── 5. Beyaz ile açılışlar ─────────────────────────────────────────────────
  {
    id: 'acilis-italyan',
    chapterId: 'acilis-beyaz',
    title: 'İtalyan Açılışı',
    summary: 'Hızlı taş gelişimi, f7 zayıflığına baskı ve güçlü merkez planı.',
    explanation: [
      'İtalyan Açılışı (1. e4 e5 2. Af3 Ac6 3. Fc4) satrançta hem yeni başlayanların hem de büyükustaların en sık tercih ettiği klasik açılışlardan biridir.',
      'c4 karesine çıkan fil doğrudan Siyah\'ın başlangıçtaki en zayıf karesi olan f7\'ye bakar ve Beyaz\'a hemen kısa rok yapma imkânı verir.',
      'Siyah 3... Fc5 ile yanıt verdiğinde 4. c3 hamlesi d4 merkez sürüşünü hazırlayarak sağlam ve aktif bir konum kurar.',
    ],
    introFen:
      'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    introArrows: [
      { from: 'c4', to: 'f7', color: ARROW_RED },
      { from: 'c2', to: 'c3', color: ARROW_GREEN },
      { from: 'd2', to: 'd4', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    playerColor: 'w',
    prompt: 'İtalyan Açılışı\'nın ana hamlelerini sırayla oyna (1. e4, 2. Af3, 3. Fc4, 4. c3).',
    steps: [
      {
        acceptedMoves: ['e2e4'],
        reply: 'e7e5',
        wrongHint: 'İlk hamlede e2 piyonunu iki kare sürerek merkezi aç (e4).',
        successNote: '1. e4 — Merkez kontrolü ve fil-vezir yolları açıldı.',
      },
      {
        acceptedMoves: ['g1f3'],
        reply: 'b8c6',
        wrongHint: 'Şah kanadı atını f3 karesine geliştirip e5 piyonuna saldır (Af3).',
        successNote: '2. Af3 — Gelişimle birlikte e5 piyonuna tehdit!',
      },
      {
        acceptedMoves: ['f1c4'],
        reply: 'f8c5',
        wrongHint: 'f1 filini c4 karesine çıkararak İtalyan Açılışı\'nı kur (Fc4).',
        successNote: '3. Fc4 — İtalyan fili f7 karesine nişan aldı.',
      },
      {
        acceptedMoves: ['c2c3'],
        wrongHint: 'Şimdi d4 sürüşünü hazırlamak için c2 piyonunu c3\'e sür.',
        successNote: '4. c3 — Mükemmel! Artık d4 ile merkezi ele geçirmeye hazırsın.',
      },
    ],
    takeaway: 'İtalyan Açılışı hızlı gelişim, f7 baskısı ve c3-d4 merkez planıyla çok net bir oyun ortası sunar.',
  },
  {
    id: 'acilis-ispanyol',
    chapterId: 'acilis-beyaz',
    title: 'İspanyol Açılışı (Ruy Lopez)',
    summary: 'e5 piyonunu koruyan c6 atına baskı kurarak uzun vadeli üstünlük ara.',
    explanation: [
      'İspanyol Açılışı (1. e4 e5 2. Af3 Ac6 3. Fb5) yüzlerce yıldır dünya şampiyonlarının en güvenilir silahıdır.',
      '3. Fb5 hamlesi, Siyah\'ın e5 piyonunu savunan c6 atına baskı yapar. Siyah 3... a6 ile fili sorguladığında 4. Fa4 ile geriye çekilip çaprazdaki baskıyı sürdürmek ana plandır.',
      'Bu açılışta Beyaz hemen taş kazanmaya çalışmaz; bunun yerine kısa rok, Te1 ve c3-d4 ile Siyah\'ı merkezde sıkıştırır.',
    ],
    introFen:
      'r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 1 4',
    introArrows: [
      { from: 'a4', to: 'c6', color: ARROW_GREEN },
      { from: 'f3', to: 'e5', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    playerColor: 'w',
    prompt: 'İspanyol Açılışı\'nı kur ve Siyah\'ın a6 hamlesine doğru karşılığı ver.',
    steps: [
      {
        acceptedMoves: ['e2e4'],
        reply: 'e7e5',
        wrongHint: '1. e4 ile merkez piyonunu sürerek başla.',
        successNote: '1. e4 — Açık oyuna giriş yapıldı.',
      },
      {
        acceptedMoves: ['g1f3'],
        reply: 'b8c6',
        wrongHint: 'g1 atını f3 karesine geliştirerek e5 piyonuna saldır.',
        successNote: '2. Af3 — Siyah Ac6 ile e5\'i korudu.',
      },
      {
        acceptedMoves: ['f1b5'],
        reply: 'a7a6',
        wrongHint: 'f1 filini b5 karesine çıkararak c6 atına baskı kur (Fb5).',
        successNote: '3. Fb5 — İspanyol Açılışı! Siyah fili a6 ile kovalıyor.',
      },
      {
        acceptedMoves: ['b5a4'],
        wrongHint: 'Fili c6 ile değişmek yerine a4 karesine çekerek çapraz baskıyı koru.',
        successNote: '4. Fa4 — Harika! a4-e8 çaprazındaki baskı devam ediyor.',
      },
    ],
    takeaway: 'İspanyol Açılışı\'nda Fb5 ve Fa4 hamleleri c6 atı üzerinden Siyah\'ın merkezini sürekli baskı altında tutar.',
  },
  {
    id: 'acilis-vezir-gambiti',
    chapterId: 'acilis-beyaz',
    title: 'Vezir Gambiti',
    summary: 'c4 yan piyonunu sunarak Siyah\'ın d5 merkez piyonunu saptır.',
    explanation: [
      'Vezir Gambiti (1. d4 d5 2. c4) gerçek bir fedadan çok stratejik bir piyon teklifidir: Siyah 2... dxc4 alırsa Beyaz e4 veya e3 ile merkezi ele geçirir ve c4 piyonunu kolayca geri kazanır.',
      'Siyah genellikle 2... e6 (Kabul Edilmeyen Vezir Gambiti) oynayarak d5 piyonunu merkezde tutar.',
      'Bunun üzerine 3. Ac3 hem d5 karesine baskıyı artırır hem de e4 merkez karesini destekler.',
    ],
    introFen:
      'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3',
    introArrows: [
      { from: 'c4', to: 'd5', color: ARROW_GREEN },
      { from: 'c3', to: 'd5', color: ARROW_AMBER },
      { from: 'c3', to: 'e4', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    playerColor: 'w',
    prompt: 'Vezir Gambiti hamlelerini oyna (1. d4, 2. c4, 3. Ac3).',
    steps: [
      {
        acceptedMoves: ['d2d4'],
        reply: 'd7d5',
        wrongHint: 'İlk hamlede d2 piyonunu d4 karesine sür.',
        successNote: '1. d4 — Merkezde sağlam bir başlangıç.',
      },
      {
        acceptedMoves: ['c2c4'],
        reply: 'e7e6',
        wrongHint: 'c2 piyonunu c4\'e sürerek d5 piyonuna meydan oku.',
        successNote: '2. c4 — Vezir Gambiti! Siyah e6 ile d5\'i destekledi.',
      },
      {
        acceptedMoves: ['b1c3'],
        wrongHint: 'b1 atını c3 karesine geliştirerek d5 baskısını artır.',
        successNote: '3. Ac3 — d5 ve e4 kareleri kontrol altında!',
      },
    ],
    takeaway: 'Vezir Gambiti\'nde c4 piyonu Siyah\'ın merkezini dağıtır; Ac3 ise d5 baskısını pekiştirir.',
  },
  {
    id: 'acilis-londra',
    chapterId: 'acilis-beyaz',
    title: 'Londra Sistemi',
    summary: 'Koyu renkli fili piyon zincirinin dışına çıkararak kaya gibi sağlam bir yapı kur.',
    explanation: [
      'Londra Sistemi (1. d4, 2. Ff4, 3. e3, 4. Af3) Siyah ne oynarsa oynasın neredeyse her oyunda uygulayabileceğin çok pratik bir sistemdir.',
      'En önemli inceliği sıradır: e3 oynamadan önce c1 filini mutlaka f4 karesine çıkar! Böylece filin kendi piyon zincirinin arkasında hapsolmaz.',
      'Ardından e3, Af3, c3 ve Fd3 ile hem çok sağlam bir piyon piramidi kurar hem de e5 karesini sıkıca kontrol edersin.',
    ],
    introFen:
      'rnbqkb1r/ppp2ppp/4pn2/3p4/3P1B2/4PN2/PPP2PPP/RN1QKB1R b KQkq - 1 4',
    introArrows: [
      { from: 'c1', to: 'f4', color: ARROW_GREEN },
      { from: 'f4', to: 'e5', color: ARROW_AMBER },
      { from: 'f3', to: 'e5', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    playerColor: 'w',
    prompt: 'Londra Sistemi\'ni doğru hamle sırasıyla kur (1. d4, 2. Ff4, 3. e3, 4. Af3).',
    steps: [
      {
        acceptedMoves: ['d2d4'],
        reply: 'd7d5',
        wrongHint: '1. d4 ile oyuna başla.',
        successNote: '1. d4 — Merkezde yerini aldın.',
      },
      {
        acceptedMoves: ['c1f4'],
        reply: 'g8f6',
        wrongHint: 'e3 sürmeden önce c1 filini f4 karesine çıkar (Ff4).',
        successNote: '2. Ff4 — Fil piyon zincirinin dışında, aktif konumda!',
      },
      {
        acceptedMoves: ['e2e3'],
        reply: 'e7e6',
        wrongHint: 'Şimdi e2 piyonunu e3\'e sürerek d4\'ü sağlamlaştır ve f1 filinin yolunu aç.',
        successNote: '3. e3 — Sağlam merkez yapısı şekilleniyor.',
      },
      {
        acceptedMoves: ['g1f3'],
        wrongHint: 'g1 atını f3 karesine geliştirerek e5 kontrolünü tamamla.',
        successNote: '4. Af3 — Londra Sistemi kuruldu! Sıradaki plan c3, Fd3 ve kısa rok.',
      },
    ],
    takeaway: 'Londra Sistemi\'nde önce Ff4 sonra e3 oynayarak filini içeride bırakmadan kaya gibi sağlam bir düzen kurarsın.',
  },
  {
    id: 'acilis-iskoc',
    chapterId: 'acilis-beyaz',
    title: 'İskoç Açılışı',
    summary: '3. d4 ile merkezi hemen aç, aktif taş oyunu ve kolay gelişim kazan.',
    explanation: [
      'İskoç Açılışı (1. e4 e5 2. Af3 Ac6 3. d4) 3. hamlede doğrudan merkezi patlatarak Siyah\'ı e5 karesini bırakmaya zorlar.',
      'Siyah 3... exd4 aldığında Beyaz 4. Axd4 ile piyonu geri alır ve merkezde çok güçlü bir at ile açık hatlar elde eder.',
      'Uzun teori ezberlemeden açık ve dinamik konumlar oynamak isteyenler için harika bir tercihtir.',
    ],
    introFen:
      'r1bqkbnr/pppp1ppp/2n5/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq - 0 4',
    introArrows: [
      { from: 'd4', to: 'c6', color: ARROW_AMBER },
      { from: 'c1', to: 'e3', color: ARROW_GREEN },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    playerColor: 'w',
    prompt: 'İskoç Açılışı\'nı oyna ve merkezi aç (1. e4, 2. Af3, 3. d4, 4. Axd4).',
    steps: [
      {
        acceptedMoves: ['e2e4'],
        reply: 'e7e5',
        wrongHint: '1. e4 ile başla.',
        successNote: '1. e4 — Merkezde ilk adım.',
      },
      {
        acceptedMoves: ['g1f3'],
        reply: 'b8c6',
        wrongHint: '2. Af3 ile geliş ve e5\'e saldır.',
        successNote: '2. Af3 — Siyah Ac6 ile e5\'i savundu.',
      },
      {
        acceptedMoves: ['d2d4'],
        reply: 'e5d4',
        wrongHint: 'd2 piyonunu iki kare sürerek (3. d4) merkezi doğrudan aç!',
        successNote: '3. d4 — İskoç Açılışı! Siyah d4 piyonunu aldı.',
      },
      {
        acceptedMoves: ['f3d4'],
        wrongHint: 'f3 atınla d4 piyonunu geri al (Axd4).',
        successNote: '4. Axd4 — Merkezde baskın bir at ve serbest fil çaprazları kazandın!',
      },
    ],
    takeaway: 'İskoç Açılışı 3. d4 ile merkezi erken açar; taşlarına hızlı gelişim ve serbest hatlar sağlar.',
  },

  // ── 6. Siyah ile savunmalar ────────────────────────────────────────────────
  {
    id: 'savunma-sicilya',
    chapterId: 'acilis-siyah',
    title: 'Sicilya Savunması',
    summary: '1. e4\'e karşı 1... c5 ile asimetrik konum kur ve kazanmak için karşı oyun yarat.',
    explanation: [
      'Sicilya Savunması (1. e4 c5) 1. e4\'e karşı en popüler ve en savaşçı savunmadır. Siyah simetriyi bozarak d4 karesini c piyonuyla kontrol eder.',
      'Beyaz 2. Af3 ve 3. d4 ile merkezi açtığında Siyah 3... cxd4 oynayarak kenar piyonunu Beyaz\'ın merkez piyonuyla takas eder ve c dikeyini kalesi için açar.',
      'Ardından 4... Af6 hamlesi hemen Beyaz\'ın e4 piyonuna saldırarak inisiyatifi ele geçirir.',
    ],
    introFen:
      'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 1 5',
    introArrows: [
      { from: 'f6', to: 'e4', color: ARROW_GREEN },
      { from: 'c8', to: 'c1', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    playerColor: 'b',
    prompt: 'Beyaz 1. e4 oynadı. Sicilya Savunması\'nın ana hamlelerini Siyah ile oyna.',
    steps: [
      {
        acceptedMoves: ['c7c5'],
        reply: 'g1f3',
        wrongHint: 'c7 piyonunu iki kare sürerek (1... c5) d4 karesini kontrol et.',
        successNote: '1... c5 — Sicilya Savunması başladı!',
      },
      {
        acceptedMoves: ['d7d6'],
        reply: 'd2d4',
        wrongHint: 'e5 karesini kontrol etmek ve c8 filini açmak için d7 piyonunu d6\'ya sür.',
        successNote: '2... d6 — Sağlam hazırlık. Beyaz 3. d4 ile merkezi açıyor.',
      },
      {
        acceptedMoves: ['c5d4'],
        reply: 'f3d4',
        wrongHint: 'c5 piyonunla d4 merkez piyonunu al (cxd4).',
        successNote: '3... cxd4 — Yarı açık c dikeyi ve merkezde piyon üstünlüğü sende!',
      },
      {
        acceptedMoves: ['g8f6'],
        wrongHint: 'g8 atını f6\'ya geliştirerek e4 piyonuna saldır (Af6).',
        successNote: '4... Af6 — Harika! Hem geliştin hem de e4 piyonunu tehdit ettin.',
      },
    ],
    takeaway: 'Sicilya Savunması c5 piyonuyla Beyaz\'ın d4 piyonunu değişir, c dikeyini açar ve aktif karşı oyun üretir.',
  },
  {
    id: 'savunma-fransiz',
    chapterId: 'acilis-siyah',
    title: 'Fransız Savunması',
    summary: '1... e6 ile d5 merkez karşı saldırısını hazırlayarak sağlam bir yapı kur.',
    explanation: [
      'Fransız Savunması (1. e4 e6 2. d4 d5) sağlam yapısıyla bilinir: Siyah ilk hamlede e6 oynayarak hemen ikinci hamlede d5 ile Beyaz\'ın merkezine yüklenir.',
      'Beyaz 3. Ac3 ile e4 piyonunu koruduğunda Siyah 3... Af6 ile e4 üzerindeki baskıyı ikiye katlar.',
      'Oyun ortasında Siyah\'ın temel planı c5 sürüşüyle Beyaz\'ın d4 merkezini yıkmaktır.',
    ],
    introFen:
      'rnbqkb1r/ppp2ppp/4pn2/3p4/3PP3/2N5/PPP2PPP/R1BQKBNR w KQkq - 2 4',
    introArrows: [
      { from: 'd5', to: 'e4', color: ARROW_GREEN },
      { from: 'f6', to: 'e4', color: ARROW_GREEN },
      { from: 'c7', to: 'c5', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    playerColor: 'b',
    prompt: 'Beyaz 1. e4 oynadı. Fransız Savunması hamlelerini oyna (e6, d5, Af6).',
    steps: [
      {
        acceptedMoves: ['e7e6'],
        reply: 'd2d4',
        wrongHint: 'd5 hamlesini desteklemek için önce e7 piyonunu e6\'ya sür.',
        successNote: '1... e6 — Fransız Savunması! Şimdi merkezde karşı saldırı zamanı.',
      },
      {
        acceptedMoves: ['d7d5'],
        reply: 'b1c3',
        wrongHint: 'd7 piyonunu d5\'e sürerek e4 piyonuna saldır.',
        successNote: '2... d5 — e4 piyonu baskı altında.',
      },
      {
        acceptedMoves: ['g8f6'],
        wrongHint: 'g8 atını f6 karesine geliştirip e4 piyonuna baskıyı artır.',
        successNote: '3... Af6 — Süper! Hem taş geliştirdin hem de Beyaz\'ı e4 hakkında karar vermeye zorladın.',
      },
    ],
    takeaway: 'Fransız Savunması e6-d5 düzeniyle Beyaz\'ın merkezine anında karşı saldırı başlatır.',
  },
  {
    id: 'savunma-caro-kann',
    chapterId: 'acilis-siyah',
    title: 'Caro-Kann Savunması',
    summary: 'c8 filinin önünü kapatmadan d5 sürüşünü hazırla ve çok sağlam bir yapı kur.',
    explanation: [
      'Caro-Kann Savunması (1. e4 c6 2. d4 d5) Fransız Savunması\'nın yakın akrabasıdır ama büyük bir avantajı vardır: e7 piyonu yerinden kıpırdamadığı için c8 fili oyuna özgürce çıkabilir.',
      'Beyaz 3. Ac3 oynadığında Siyah 3... dxe4 ile merkezi sadeleştirir ve ardından Ff5 veya Af6 ile sorunsuz biçimde gelişir.',
      'Hata yapması zor, piyon yapısı çok düzgün ve oyunsonuna geçişte son derece güvenilir bir savunmadır.',
    ],
    introFen:
      'rnbqkbnr/pp2pppp/2p5/8/3Pp3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 4',
    introArrows: [
      { from: 'c8', to: 'f5', color: ARROW_GREEN },
      { from: 'g8', to: 'f6', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    playerColor: 'b',
    prompt: 'Beyaz 1. e4 oynadı. Caro-Kann Savunması\'nı oyna (c6, d5, dxe4).',
    steps: [
      {
        acceptedMoves: ['c7c6'],
        reply: 'd2d4',
        wrongHint: 'c8 filini kapatmadan d5\'i hazırlamak için c7 piyonunu c6\'ya sür.',
        successNote: '1... c6 — Caro-Kann Savunması! c8 filinin yolu açık.',
      },
      {
        acceptedMoves: ['d7d5'],
        reply: 'b1c3',
        wrongHint: 'Şimdi d7 piyonunu d5\'e sürerek e4 piyonuna saldır.',
        successNote: '2... d5 — Merkez mücadelesi başladı.',
      },
      {
        acceptedMoves: ['d5e4'],
        wrongHint: 'd5 piyonunla e4 piyonunu alarak merkezi sadeleştir (dxe4).',
        successNote: '3... dxe4 — Harika! Sonraki hamlelerde Ff5 ve Af6 ile çok rahat gelişeceksin.',
      },
    ],
    takeaway: 'Caro-Kann Savunması (c6-d5) hem sağlam piyon yapısı verir hem de c8 filini oyunda aktif tutar.',
  },
  {
    id: 'savunma-sah-hint',
    chapterId: 'acilis-siyah',
    title: 'Şah-Hint Savunması',
    summary: 'Fili g7 uzun çaprazına yerleştirip önce şahını güvene al, sonra e5 veya c5 ile merkeze vur.',
    explanation: [
      'Şah-Hint Savunması (1. d4 Af6 2. c4 g6 3. Ac3 Fg7 4. e4 d6) hipermodern satrancın en ünlü temsilcisidir: Siyah ilk hamlelerde Beyaz\'ın piyonlarla merkez kurmasına izin verir, sonra uzaktan bu merkeze saldırır.',
      'g6 ve Fg7 (fianchetto) hamleleri hem şah kanadında sağlam bir kale kurar hem de g7 filine tahtanın en uzun çaprazını (h8-a1) verir.',
      'd6 hamlesi Beyaz\'ın e5 sürüşünü durdurur; ardından kısa rok ve e5 (veya c5) ile güçlü bir karşı saldırı başlar.',
    ],
    introFen:
      'rnbqk2r/ppp1ppbp/3p1np1/8/2PPP3/2N5/PP3PPP/R1BQKBNR w KQkq - 0 5',
    introArrows: [
      { from: 'g7', to: 'd4', color: ARROW_GREEN },
      { from: 'e8', to: 'g8', color: ARROW_AMBER },
      { from: 'e7', to: 'e5', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
    playerColor: 'b',
    prompt: 'Beyaz 1. d4 oynadı. Şah-Hint Savunması düzenini kur (Af6, g6, Fg7, d6).',
    steps: [
      {
        acceptedMoves: ['g8f6'],
        reply: 'c2c4',
        wrongHint: 'İlk hamlede g8 atını f6 karesine geliştirerek e4 karesini kontrol et.',
        successNote: '1... Af6 — Esnek gelişim!',
      },
      {
        acceptedMoves: ['g7g6'],
        reply: 'b1c3',
        wrongHint: 'f8 filini uzun çapraza çıkarmak için g7 piyonunu g6\'ya sür.',
        successNote: '2... g6 — Fianchetto hazırlığı tamam.',
      },
      {
        acceptedMoves: ['f8g7'],
        reply: 'e2e4',
        wrongHint: 'f8 filini g7 karesine yerleştirerek uzun çaprazı ele geçir.',
        successNote: '3... Fg7 — Şah-Hint fili tahtayı baştan başa kesiyor!',
      },
      {
        acceptedMoves: ['d7d6'],
        wrongHint: 'Beyaz\'ın e5 sürüşünü engellemek ve e5 karşı hamlesini hazırlamak için d6 oyna.',
        successNote: '4... d6 — Mükemmel! Şimdi kısa rok yapıp e5 veya c5 ile merkeze vurabilirsin.',
      },
    ],
    takeaway: 'Şah-Hint Savunması g7 fili, erken kısa rok ve ardından e5/c5 merkez karşı saldırısı üzerine kurulur.',
  },
  {
    id: 'savunma-slav',
    chapterId: 'acilis-siyah',
    title: 'Slav Savunması',
    summary: 'Vezir Gambiti\'ne karşı d5 piyonunu c6 ile koruyup c8 filini özgür bırak.',
    explanation: [
      'Beyaz 1. d4 d5 2. c4 oynadığında Siyah 2... e6 yerine 2... c6 (Slav Savunması) oynarsa c8 filinin yolu kapanmaz!',
      'c6 piyonu d5 karesini sağlam biçimde destekler; Beyaz cxd5 alsa bile Siyah cxd5 ile simetrik ve güvenli bir yapı korur.',
      'Ardından 3... Af6 hamlesi merkezdeki e4 karesini kontrol ederek c8 filini f5 veya g4 karesinden oyuna sokmaya hazırlanır.',
    ],
    introFen:
      'rnbqkb1r/pp2pppp/2p2n2/3p4/2PP4/5N2/PP2PPPP/RNBQKB1R w KQkq - 2 4',
    introArrows: [
      { from: 'c6', to: 'd5', color: ARROW_GREEN },
      { from: 'c8', to: 'f5', color: ARROW_AMBER },
    ],
    exerciseFen:
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
    playerColor: 'b',
    prompt: 'Beyaz 1. d4 oynadı. Slav Savunması ile sağlamca karşılık ver (d5, c6, Af6).',
    steps: [
      {
        acceptedMoves: ['d7d5'],
        reply: 'c2c4',
        wrongHint: '1... d5 ile merkezde eşit hak iddia et.',
        successNote: '1... d5 — Beyaz Vezir Gambiti (2. c4) oynadı.',
      },
      {
        acceptedMoves: ['c7c6'],
        reply: 'g1f3',
        wrongHint: 'c8 filini kapatmadan d5 piyonunu korumak için c7 piyonunu c6\'ya sür.',
        successNote: '2... c6 — Slav Savunması! d5 sağlam, c8 fili özgür.',
      },
      {
        acceptedMoves: ['g8f6'],
        wrongHint: 'g8 atını f6 karesine geliştirerek e4 ve d5 karelerini güçlendir.',
        successNote: '3... Af6 — Harika! Artık Ff5 veya dxc4 planlarıyla rahatça oynayabilirsin.',
      },
    ],
    takeaway: 'Slav Savunması (d5-c6-Af6) Vezir Gambiti\'ne karşı c8 filini içeride bırakmayan kaya gibi bir savunmadır.',
  },

  // ── 7. Oyunsonu temelleri ──────────────────────────────────────────────────
  {
    id: 'oyunsonu-opozisyon',
    chapterId: 'oyunsonu',
    title: 'Karşı karşıya gelme (Opozisyon)',
    summary: 'İki şah yüz yüze geldiğinde rakip şahı kenara çekilmeye zorla.',
    explanation: [
      'Oyunsonunda taşlar azaldığında şah saklanan bir taş olmaktan çıkıp en güçlü savaşçına dönüşür. İki şah aynı dikey veya yatayda aralarında tek kare kalacak şekilde durduğunda buna "opozisyon" denir.',
      'Opozisyonda kritik kural şudur: bu konuma son hamleyi yaparak giren taraf avantajlıdır. Çünkü hamle sırası rakibe geçer ve rakip şah yana çekilmek zorunda kalır.',
      'Tahtada e4 piyonunu hemen sürmek yerine şahını e5 karesine getirip siyah şahın tam karşısına geç; siyah şah yana çekildiğinde boşalan taraftan içeri sızacaksın.',
    ],
    introFen: '8/4k3/8/3K4/4P3/8/8/8 w - - 0 1',
    introArrows: [
      { from: 'd5', to: 'e5', color: ARROW_GREEN },
      { from: 'e5', to: 'e7', color: ARROW_AMBER },
    ],
    exerciseFen: '8/4k3/8/3K4/4P3/8/8/8 w - - 0 1',
    playerColor: 'w',
    prompt: 'Şahını siyah şahın tam karşısına getirerek opozisyonu al.',
    steps: [
      {
        acceptedMoves: ['d5e5'],
        wrongHint:
          'Piyonu hemen sürmek rakibe kolay beraberlik verir. Şahını e5 karesine getirerek siyah şahla doğrudan karşı karşıya gel!',
        successNote:
          'Mükemmel! Opozisyonu aldın; siyah şah artık yana çekilmek zorunda.',
      },
    ],
    takeaway: 'Piyon oyunsonlarında şahını rakip şahın karşısına koyarak opozisyonu almak yolunu açar.',
  },
  {
    id: 'oyunsonu-gecer-piyon',
    chapterId: 'oyunsonu',
    title: 'Geçer piyon ve şah desteği',
    summary: 'Piyonu körü körüne sürme; şahın önden gidip terfi karesini açsın.',
    explanation: [
      'Önünde veya bitişik dikeylerinde onu durdurabilecek rakip piyon kalmamış piyona "geçer piyon" denir. Oyunsonunda geçer piyonlar vezire çıkma tehdidiyle oyunu kazandırır.',
      'En yaygın hata geçer piyonu şahın önüne sürüp yalnız bırakmaktır. Burada d5-d6 oynarsan siyah şah e8\'e geçer ve oyun pat tehditleriyle berabere kalır.',
      'Doğru teknik şahı piyonun önünde yürütmektir: önce d6 karesine geç, sonra rakip şah kenara kaydığında c7 karesinden d8 terfi karesini tamamen kontrol altına al!',
    ],
    introFen: '3k4/8/4K3/3P4/8/8/8/8 w - - 0 1',
    introArrows: [
      { from: 'e6', to: 'd6', color: ARROW_GREEN },
      { from: 'd6', to: 'c7', color: ARROW_AMBER },
      { from: 'c7', to: 'd8', color: ARROW_AMBER },
    ],
    exerciseFen: '3k4/8/4K3/3P4/8/8/8/8 w - - 0 1',
    playerColor: 'w',
    prompt: 'Şahını piyonun önünde ilerleterek d8 terfi karesini ele geçir.',
    steps: [
      {
        acceptedMoves: ['e6d6'],
        reply: 'd8e8',
        wrongHint:
          'Piyonu hemen d6\'ya sürmek beraberliğe yol açar! Önce şahını piyonun önüne, d6 karesine getir.',
        successNote: 'Harika! Şahın geçer piyonun önünde yolu açıyor.',
      },
      {
        acceptedMoves: ['d6c7'],
        wrongHint:
          'Şimdi şahını c7 karesine çıkararak d8 terfi karesini tamamen kontrol et.',
        successNote:
          'Tebrikler! d8 karesi artık senin kontrolünde, d5 piyonun güvenle vezire çıkacak.',
      },
    ],
    takeaway: 'Geçer piyon oyunsonunda önce şah önden yürür ve terfi karesini kontrol eder, piyon güvenle arkadan gelir.',
  },
  {
    id: 'oyunsonu-kare-kurali',
    chapterId: 'oyunsonu',
    title: 'Karenin kuralı',
    summary: 'Tek tek hamle saymadan şahının rakip piyonu yakalayıp yakalayamayacağını gör.',
    explanation: [
      'Rakibin yalnız bir geçer piyonu vezire koşarken, şahının ona yetişip yetişemeyeceğini "karenin kuralı" ile bir saniyede anlayabilirsin.',
      'Piyonun bulunduğu kareden terfi karesine kadar bir kenar çiz (a5→a1: 5 kare) ve aynı uzunlukta şahına doğru yana bir kare tamamla (a5-e5-e1-a1). Eğer hamle sendeyken şahın bu hayali karenin içine girebiliyorsa piyonu yakalarsın; giremiyorsa piyon vezire çıkar!',
      'Burada a5 piyonunun karesi e5 karesinde köşeleniyor. f6 şahınla bu karenin içine girebilen tek hamleyi bul!',
    ],
    introFen: '7k/8/5K2/p7/8/8/8/8 w - - 0 1',
    introArrows: [
      { from: 'a5', to: 'a1', color: ARROW_RED },
      { from: 'a5', to: 'e5', color: ARROW_AMBER },
      { from: 'f6', to: 'e5', color: ARROW_GREEN },
    ],
    exerciseFen: '7k/8/5K2/p7/8/8/8/8 w - - 0 1',
    playerColor: 'w',
    prompt: 'Siyah a5 piyonunun karesine girerek vezire çıkmasını engelle.',
    steps: [
      {
        acceptedMoves: ['f6e5'],
        wrongHint:
          'a5 piyonunun karesi a1-e5 arasındadır. f6 şahınla bu karenin köşesi olan e5 karesine çapraz adım at!',
        successNote:
          'Tam isabet! Karenin içine girdin; siyah piyonu terfi etmeden yakalayacaksın.',
      },
    ],
    takeaway: 'Piyonun karesinin içine adım atabilen şah piyonu yakalar; dışarıda kalan şah ise yetişemez.',
  },
]

const LESSON_INDEX_BY_ID = new Map<string, number>(
  LESSONS.map((lesson, idx) => [lesson.id, idx]),
)

/**
 * Returns whether a lesson is unlocked:
 * - The first lesson of every chapter is unlocked from the start (so learners can
 *   jump straight into Openings, Defenses, Tactics, etc.).
 * - Subsequent lessons within a chapter unlock once the previous lesson in that
 *   same chapter is completed (or if the lesson itself is already completed).
 */
export function isLessonUnlocked(
  lessonId: string,
  completedIds: readonly string[],
): boolean {
  const idx = LESSON_INDEX_BY_ID.get(lessonId)
  if (idx === undefined) return false
  if (completedIds.includes(lessonId)) return true
  const lesson = LESSONS[idx]
  const prev = idx > 0 ? LESSONS[idx - 1] : undefined
  if (!prev || prev.chapterId !== lesson.chapterId) {
    return true
  }
  return completedIds.includes(prev.id)
}

/**
 * Returns the next lesson in curriculum order, or null if at the end or unknown.
 */
export function getNextLesson(lessonId: string): Lesson | null {
  const idx = LESSON_INDEX_BY_ID.get(lessonId)
  if (idx === undefined || idx + 1 >= LESSONS.length) return null
  return LESSONS[idx + 1]
}
