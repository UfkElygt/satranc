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

  // ── 5. Oyunsonu temelleri ──────────────────────────────────────────────────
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
 * Returns whether a lesson is unlocked under sequential progression:
 * lesson 0 is always unlocked; lesson i > 0 unlocks once lesson i-1 is completed
 * (or if lesson i itself is already completed).
 */
export function isLessonUnlocked(
  lessonId: string,
  completedIds: readonly string[],
): boolean {
  const idx = LESSON_INDEX_BY_ID.get(lessonId)
  if (idx === undefined) return false
  if (idx === 0) return true
  if (completedIds.includes(lessonId)) return true
  return completedIds.includes(LESSONS[idx - 1].id)
}

/**
 * Returns the next lesson in curriculum order, or null if at the end or unknown.
 */
export function getNextLesson(lessonId: string): Lesson | null {
  const idx = LESSON_INDEX_BY_ID.get(lessonId)
  if (idx === undefined || idx + 1 >= LESSONS.length) return null
  return LESSONS[idx + 1]
}
