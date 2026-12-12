# Qiyos

**Qiyos** — baholovchilarning umumiy narx bazasi. Bitta veb-sayt, ikki bo'lim: ko'chmas mulk (zumrad rang) va
mashina va texnika (binafsha rang). Narxlar shu yerga yig'iladi (qo'lda yoki Excel dan), baholashda esa
fair-valuejs ularni analog sifatida oladi. Kirish sahifasidagi ikki tugma to'g'ridan-to'g'ri o'sha bo'limning
narxlar jadvaliga (katalogiga) olib boradi:

| Bo'lim | Manzil | Nima uchun |
|---|---|---|
| Kirish sahifasi | `/` — `index.html` | Bitta ekran: O'zbekiston nuqtali xaritasi (3D, jonli) va ikki bo'lim — katalog, qo'shish, Excel dan yuklash |
| **Ko'chmas mulk** | `/mulk/` | Savdo, ofis, noturar joy, ombor, ishlab chiqarish binosi, kvartira, hovli uy, yer uchastkasi |
| **Mashina va texnika** | `/texnika/` | Yengil va yuk avtomobili, avtobus, maxsus texnika, qishloq xo'jaligi texnikasi, dastgohlar, uskunalar |

Bo'limlarda chap tomonda qorong'i yon panel bor: bo'lim almashtirgichi, "Yangi yozuv" tugmasi (`N`), menyu,
Markaziy bank kursi, Excel va zaxira. Yuqorida qidiruv (`/`). Logotip kirish sahifasiga qaytaradi.
Ikkala bo'lim bitta koddan ishlaydi. Farqi — har biriga alohida "domen" fayli (toifalar, maydonlar, hisob)
va rangi. Bazalari alohida. Eski havolalar (`/#/analog/5` kabi) avtomatik ko'chmas mulk bo'limiga o'tadi.

## fair-valuejs bilan bir xil xususiyatlar

Analog fair-valuejs'dagi obyektga tortilganda maydonlar mos kelishi uchun nomlar ham, tanlov ro'yxatlari ham
fair-valuejs'dagidek:

- **Ko'chmas mulk** — `real_estates` jadvali va `RealEstateReport.OPTIONS`:
  - toifalar fair-valuejs'dagi "Foydalanish maqsadi" (`function`) ro'yxati, masalan "Noturar joy (savdo)", "Ombor", "Ishlab chiqarish binosi";
  - maydonlar `total_area`, `useful_area`, `built_up_area`, `living_area`, `land_area`, `floors_total`, `floor`, `rooms`, `year_built`, `cadastral_number`;
  - tanlovlar o'sha ro'yxatlardan: qurilish turi (`construction`), ta'mir holati (`repair`), arxitektura uslubi, maxsus qulayliklar, yer huquqi, mulkchilik shakli, alohida bino, qurilish tugallanganligi.
- **Texnika** — `vehicles` jadvali (`brand`, `model`, `year_made`, `body_type`, `color`, `mileage`, `engine_volume`, `fuel_type`, `transmission`, `condition`)
  va `assets` jadvali (`category`, `manufacturer`, `model`, `quantity`, `unit`).
  Yoqilg'i va uzatmalar qutisi kalitlari fair-valuejs'dagidek: `petrol`, `methane`, `diesel`… va `manual`, `automatic`, `robot`, `cvt`.

Har bir analog sahifasida **"fair-valuejs uchun"** bloki bor: analog fair-valuejs maydon nomlari bilan
(JSON: `analog` qatori va `real_estate` yoki `vehicles`/`assets` obyekti). Uni nusxalash yoki yuklab olish mumkin.
Katalogda bir nechta analogni belgilab, hammasini bir faylda olish ham mumkin.

## Dizayn

- **Nom va logotip:** "qiyos" — ikki kesishgan halqa (ikki narx), kesishmasi zumrad→binafsha. Favicon ham shu.
- **Ranglar:** qobiq qorong'i (`#0b0d12`), ish maydoni och. Ko'chmas mulk — zumrad (`#0b9e6f`), texnika — binafsha (`#6c5ce7`).
- **Chizmalar:** rasm o'rnida har bir yozuvning o'z ma'lumotidan chizilgan texnik chizmasi chiqadi (`js/art.js`):
  qavatlar soni, turgan qavat, bino turi; avtomobil kuzovi, yuk mashinasi va maxsus texnika turi.
  Rasm yuklansa, chizma o'rniga rasm ko'rinadi. Qo'shish formasida chizma kiritilayotgan ma'lumotga qarab jonli o'zgaradi.
- **Marka va model:** qo'shish formasida ro'yxat ochiladi — avval O'zbekistonda ommabop markalar (Chevrolet, BYD, Kia,
  Hyundai, Chery, Lada, Toyota, Ravon, Haval…), keyin boshqalar, keyin bazada uchragan nomlar (nechta bori bilan).
  Model ro'yxati tanlangan markaga qarab chiqadi. Ro'yxatda yo'q nomni yozish ham mumkin.

Kirish sahifasidagi xarita:
- O'zbekiston chegarasi (soddalashtirilgan, ±15 km; So'x anklavi bilan) ichidagi nuqtalar to'ri. Nuqtalar qurilma
  pikseliga tekislangan va o'lchami to'r qadamiga bog'liq — har ekranda tiniq. Davlat chegarasi ingichka chiziq.
- 12 viloyat va Qoraqalpog'iston: chegaralari nuqta-chiziq, nomlari xaritada. Har nuqta eng yaqin tuman markazining
  viloyatiga tegishli, shuning uchun viloyat chegaralari taxminiy (±10–20 km). Nomlar ustma-ust tushsa biroz suriladi.
- O'z yozuvlaringiz bor tumanlar cho'qqi bo'lib ko'tariladi (yozuv qancha ko'p — shuncha baland), nur navbat bilan
  shu tumanlar ustida turadi (yozuv hali yo'q bo'lsa — katta shaharlar ustida). Sichqoncha cho'qqiga borsa tuman nomi
  chiqadi, bossa — o'sha tuman katalogi ochiladi. Bo'lim tugmasi ustiga kelinsa, xarita shu bo'lim yozuvlarini
  ko'rsatadi (rangi ham o'zgaradi). Toshkentdan sekin to'lqin tarqalib turadi.

Harakatni kamaytirish yoqilgan bo'lsa (`prefers-reduced-motion`), animatsiyalar o'chadi va xarita bitta kadr bo'lib chiziladi.
Namuna (to'qima) ma'lumot yo'q: bazada faqat baholovchilar kiritgan yoki yuklagan yozuvlar bo'ladi. Avvalgi
versiyadan brauzerda qolgan namuna yozuvlar serverga yuklanmaydi.

## Umumiy baza (server)

Yozuvlar hammaga bitta: bir kompyuterda qo'shilgan yozuv boshqa kompyuterlarda ham ko'rinadi.

- **Qayerda:** sayt Cloudflare Worker `analog` da ishlaydi (<https://analog.greenleaftr.workers.dev>).
  Yozuvlar — Cloudflare D1 (`analog-db`), rasmlar — Cloudflare R2 (`analog-photos`). PR ko'rinishlari (preview)
  alohida bazada ishlaydi: `analog-db-preview` va `analog-photos-preview` — sinov yozuvlari haqiqiy bazaga tushmaydi.
  Jadval birinchi so'rovda o'zi yaratiladi.
- **O'qish hammaga ochiq**, yozish (qo'shish, o'zgartirish, o'chirish, rasm yuklash) — faqat **kalit** bilan.
  Kalitni har bir baholovchi bir marta kiritadi: *Sozlamalar → Umumiy baza → Kalit*. U shu brauzerda saqlanadi.
- **Brauzer keshi:** oxirgi ko'rilgan yozuvlar brauzerda ham saqlanadi, shuning uchun internet uzilsa katalog ochilaveradi
  (lekin yangi yozuv qo'shib bo'lmaydi). Sahifa ochilganda, bo'limlar o'rtasida o'tganda va har daqiqada faqat
  o'zgarganlar olinadi.
- **Eski yozuvlarni ko'chirish:** umumiy bazagacha yozuvlar har kimning o'z brauzerida turardi. Shu brauzerda shunday
  yozuvlar bo'lsa, *Sozlamalar → Umumiy baza* da **"Serverga yuklash"** tugmasi chiqadi: yozuvlar rasmlari bilan
  serverga o'tadi (bir xil yozuv ikki marta tushmaydi). Har bir kompyuterda bir marta bosish kifoya.
  *Zaxiradan tiklash* (JSON) ham endi serverga qo'shadi — bazada borlari o'tkazib yuboriladi.

### Yozish kaliti (`ACCESS_KEY`)

Kalitni o'zingiz o'ylab toping (uzun, tasodifiy) va Cloudflare'ga **secret** sifatida qo'ying. Kodga va gitga yozilmaydi.

- **Asosiy sayt:** Cloudflare dashboard → *Workers & Pages → analog → Settings → Variables and Secrets* → `ACCESS_KEY` (Secret),
  yoki terminalda `npx wrangler secret put ACCESS_KEY`.
- **PR ko'rinishlari:** o'sha joyda *Previews* uchun ham `ACCESS_KEY` qo'ying,
  yoki `npx wrangler preview base-config secret put ACCESS_KEY`. Qo'yilmasa, ko'rinishda faqat o'qish ishlaydi.

Kalitni almashtirsangiz, baholovchilar yangisini Sozlamalarda qayta kiritadi. Kalit qo'yilmagan bo'lsa server
yozishni rad etadi ("ACCESS_KEY o'rnatilmagan").

### API

Barcha javoblar JSON. `<bo'lim>` — `realestate` (yoki `mulk`) va `vehicles` (yoki `texnika`).
Yozish so'rovlarida `X-Qiyos-Key: <kalit>` sarlavhasi kerak.

| So'rov | Nima qiladi |
|---|---|
| `GET /api` | Holat: yozish va rasmlar yoqilganmi |
| `GET /api/summary` | Har bo'limda nechta yozuv, tumanlar bo'yicha (kirish sahifasidagi xarita uchun) |
| `GET /api/<bo'lim>/records?since=REV` | Yozuvlar ro'yxati; `since` berilsa faqat o'zgarganlar va o'chirilganlar (`deleted`) |
| `GET /api/<bo'lim>/records/<id>` | Bitta yozuv |
| `POST /api/<bo'lim>/records` | Qo'shish: `{"records":[…]}` (100 tagacha). Raqamni (`id`) server beradi |
| `PATCH /api/<bo'lim>/records/<id>` | O'zgartirish: `{"changes":{…}}` — faqat berilgan maydonlar o'zgaradi |
| `DELETE /api/<bo'lim>/records/<id>` | O'chirish (rasmlari bilan). Raqam qayta ishlatilmaydi |
| `GET /api/photos/<id>/full` va `/thumb` | Rasm; `PUT` — yuklash (kalit bilan, 8 MB gacha) |

### fair-valuejs uchun

fair-valuejs analoglarni to'g'ridan-to'g'ri serverdan olishi mumkin (kalit kerak emas, CORS ochiq).
Javob analog sahifasidagi **"fair-valuejs uchun"** JSON bilan bir xil shaklda.

| So'rov | Javob |
|---|---|
| `GET /api/<bo'lim>/fv/<id>` | Bitta analog: `{analog, real_estate}` yoki `{analog, vehicles/assets}` |
| `GET /api/<bo'lim>/fv?…` | Bir nechta: `{source, site, exported_at, items:[…]}` (katalogdagi "fair-valuejs JSON" fayli bilan bir xil) |

Filtrlar (ixtiyoriy): `ids=1,2,3`, `category=`, `region_id=`, `district_id=`, `deal=`, `status=` (standart `active`,
hammasi uchun `all`), `from=` va `to=` (sana, `YYYY-MM-DD`), `usd_rate=` (so'm narxlarini hisoblash uchun kurs).

## Ishga tushirish

Yig'ish (build) bosqichi yo'q. Kompyuterda server bilan birga ishga tushirish (Node.js kerak):

```powershell
npx wrangler dev
```

So'ng brauzerda <http://localhost:8787> ni oching. Mahalliy baza va rasmlar `.wrangler/` papkasida turadi,
haqiqiy bazaga tegmaydi. Mahalliy yozish kaliti uchun loyiha papkasida `.dev.vars` fayli yarating
(gitga tushmaydi):

```
ACCESS_KEY=mahalliy-sinov-kaliti
```

Joylash: `main` ga birlashtirilganda Cloudflare Workers Builds `npx wrangler deploy` ni o'zi ishga tushiradi;
har bir PR uchun `npx wrangler preview` alohida ko'rinish havolasini beradi.

> Yangi versiya chiqqanda eski sahifa ko'rinib qolsa: **Ctrl+F5** (keshsiz qayta yuklash).

## Bo'lim sahifalari (ikkalasida bir xil)

| Sahifa | Nima qiladi |
|---|---|
| **Katalog** (bo'limning bosh sahifasi) | Toifa yorliqlari; chap panelda filtrlar: qidiruv, viloyat → tuman, narx, maydon/yil/probeg oralig'i, qurilish turi/ta'mir yoki marka/yoqilg'i/uzatma, narx turi, sana, holat, ma'lumot sifati. Ko'rinishlar: kartochka, jadval, xarita. Saralash, Excel. Belgilanganlar bilan: fair-valuejs JSON, Excel, arxiv, o'chirish. Telefonda filtrlar chiqma panelda |
| **Analog sahifasi** | Rasmlar galereyasi (kattalashtirish), narx kartasi (USD, so'm, 1 m²), guruh medianasiga nisbatan o'rni (Q1–Q3 shkalasi), barcha xususiyatlar, joylashuv xaritasi, tekshiruv, o'xshash analoglar, fair-valuejs uchun JSON, chop etish |
| **Qo'shish** | Bo'limlar bo'yicha forma, chapda bo'limlar navigatsiyasi. Toifa plitalari: toifaga qarab kerakli maydonlar chiqadi. Joylashuv (ko'chmas mulk): mo'ljal tanlansa xaritada o'zi belgilanadi, manzil o'zi yoziladi. Marka tanlansa (texnika) modellar ro'yxati chiqadi. Rasmlar: tashlash yoki tanlash, asosiy rasm. Tezkor narx tekshiruvi va to'ldirilganlik ko'rsatkichi |
| **Import** | Excel'dan nusxa yoki CSV: ustunlar avtomatik taniladi (o'zbek/rus sinonimlari), xatolar qatorma-qator ko'rsatiladi |
| **Sozlamalar** | Savdolashish %, chetga chiqqan narx chegarasi, eskirish muddati, baholovchi; USD kursi (cbu.uz); umumiy baza: yozish kaliti, yangilash, eski yozuvlarni serverga yuklash; zaxira nusxa (rasmlar bilan) va tiklash, bo'lim bazasini tozalash |

## O'xshash obyektlar

Yozuv sahifasida bazadagi eng o'xshash 4 ta yozuv ko'rsatiladi. Ko'chmas mulkda — shu toifa, shu hudud va yaqin
shaharlar; texnikada — shu model, keyin shu marka. Qiymat hisobi (tuzatishlar jadvali) bu yerda qilinmaydi:
analoglar fair-valuejs'ga olinadi va hisob o'sha yerdagi "Qiyosiy yondashuv — analoglar" bo'limida tuziladi.

## Import shablonlari

- Ko'chmas mulk: [`data/analog-shablon.csv`](data/analog-shablon.csv)
- Texnika: [`data/texnika-shablon.csv`](data/texnika-shablon.csv)

Shablonni saytdagi *Import → Shablon* tugmasi bilan ham yuklab olish mumkin. `#` bilan boshlangan qatorlar o'qilmaydi.

## Tavsiyalar

- Analogni bir marta kiriting va boshqa baholashlarda qayta ishlating — fair-valuejs ularni analog sifatida oladi.
- Kamida: toifa, tuman/shahar, narx + valyuta, sana va asosiy o'lchov (maydon yoki marka, model, yil).
  Sanasiz analog vaqt bo'yicha tuzatilmaydi.
- Bitim narxlarini (notarial, auksion, bank garovi) `bitim` deb belgilang — ular taklif narxidan qimmatli.
- Rasm qo'shing: kartochka va hisobotda analog tanib olinadi. E'lon tez o'chadi, skrinshotni ham rasm sifatida saqlash mumkin.
- Haftada bir marta katalogdagi *Ma'lumot sifati* filtrini ko'rib chiqing. Eskilarni arxivlang, o'chirmang — trend uchun kerak.

## Cheklovlar

- Yozish kaliti hamma baholovchiga bitta (shaxsiy login yo'q). Kim nimani o'zgartirgani yozilmaydi — "Baholovchi"
  maydoni (Sozlamalar) yozuvga qo'yiladi, xolos. Kalit tarqalib ketsa, Cloudflare'da almashtiring.
- Ikki kishi bitta yozuvni bir vaqtda tahrirlasa, faqat o'zgargan maydonlar yoziladi; bir maydonni ikkalasi o'zgartirsa,
  keyingisi qoladi.
- Internetsiz katalogni ko'rish mumkin, lekin yozuv qo'shib yoki o'zgartirib bo'lmaydi.
- Mo'ljalni xaritada topish va manzilni nuqtadan yozish OpenStreetMap (Nominatim) orqali ishlaydi — internet kerak.
- Tuman markazlari koordinatalari (`js/centers.js`) taxminiy.
- `.xlsx` to'g'ridan-to'g'ri o'qilmaydi: CSV qilib saqlang yoki jadvalni nusxa olib qo'ying.

## Tuzilishi

```
index.html              — kirish sahifasi (xarita, ikki bo'lim), js/portal.js
mulk/index.html         — Ko'chmas mulk bo'limi
texnika/index.html      — Mashina va texnika bo'limi
css/fv-admin.css        — fair-valuejs dizayn tizimi (tugma, maydon, karta, jadval)
css/site.css            — bo'limlar ko'rinishi: rang tokenlari, yon panel, chizma, kartochkalar, katalog, yozuv sahifasi, forma, marka ro'yxati
css/portal.css          — kirish sahifasi (qorong'i, bitta ekran)
css/app.css             — umumiy qo'shimchalar: xarita, forma, import, chop etish
css/fonts.css           — Manrope shrifti (fonts/, SIL Open Font License)
js/icons.js             — Lucide ikonkalari (fair-valuejs dan, ISC License)
js/regions.js           — viloyat va tumanlar (fair-valuejs dan)
js/centers.js           — tuman/shahar markazlari (taxminiy)
js/landmarks.js         — tumanlarning mo'ljallari (fair-valuejs dan)
js/store.js             — umumiy yadro: server API (AB.Api), ombor va brauzer keshi, maydon turlari, hududlar, cbu.uz kursi, CSV/JSON
js/calc.js              — statistika, filtr, hudud indeksi, sifat, o'xshash obyektlarni tanlashning umumiy qismi
js/photos.js            — rasmlar: brauzerda kichraytirib serverga (R2) yuklash; eski IndexedDB rasmlarini o'qish
js/location.js          — joylashuv: xarita, mo'ljal ro'yxati, OSM qidiruvi (ko'chmas mulk)
js/domain-realestate.js — KO'CHMAS MULK: toifalar, maydonlar, o'xshash obyektlar, fair-valuejs eksporti
js/domain-vehicles.js   — TEXNIKA: toifalar, maydonlar, o'xshash obyektlar, fair-valuejs eksporti
js/ui.js                — ikonkalar, belgi, son/narx/sana formatlari (umumiy)
js/art.js               — chizmalar: bino fasadlari, yer rejasi, avtomobil va texnika yon ko'rinishi
js/portal.js            — kirish sahifasi: O'zbekiston nuqtali xaritasi (canvas) va ikki bo'lim
js/app.js               — bo'lim karkasi (sarlavha, almashtirgich), katalog, analog sahifasi
js/pages.js             — qo'shish, import, sozlamalar
data/*.csv              — import shablonlari
worker/index.js         — server: /api/ (D1 yozuvlar, R2 rasmlar, kalit tekshiruvi, fair-valuejs eksporti)
worker/domains.js       — serverda saytning o'z fayllarini (store, domen) ishlatish: tozalash va eksport brauzerdagidek
wrangler.jsonc          — Cloudflare sozlamasi: Worker, D1, R2, preview bazalari
```

Yangi toifa yoki maydon qo'shish uchun faqat domen faylini o'zgartirish kifoya: forma, katalog filtri, analog
sahifasi, CSV import/eksport va fair-valuejs eksporti o'zi moslashadi.
