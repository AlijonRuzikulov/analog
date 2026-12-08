# Analoglar bazasi

Qiyosiy yondashuv uchun **analoglar (o'xshash obyektlar) bazasi**: analoglarni qo'lda yoki Excel/CSV orqali
yig'ish, dashboardda narxlarni kuzatish va baholanayotgan obyekt uchun **shu hudud va yaqin shaharlardan**
eng mos analoglarni tanlab, tuzatishlarni hisoblash.

[fair-valuejs](https://github.com/AlijonRuzikulov/fair-valuejs) bilan bir xil hududlar ma'lumotnomasi
(viloyat/tuman id lari) va bir xil maydon nomlari ishlatiladi, shuning uchun keyin ikkalasini ulash oson.

## Ishga tushirish

Server ham, yig'ish (build) bosqichi ham kerak emas.

```powershell
python -m http.server 8770 --directory D:\analog
```

So'ng brauzerda <http://localhost:8770> ni oching. GitHub Pages ham bo'ladi: *Settings → Pages → main / root*.

> `index.html` ni to'g'ridan-to'g'ri (ikki marta bosib) ochsa ham ishlaydi, lekin xarita plitkalari
> `file://` dan yuklanmasligi mumkin — server orqali ochgan ma'qul.

## Sahifalar

| Sahifa | Nima qiladi |
|---|---|
| **Dashboard** | Median 1 m² narxi, oxirgi 3 oy dinamikasi, viloyat/tuman bo'yicha narxlar, oylik trend, bozor indeksi (% oyiga), xarita, hududlar narx indeksi, ma'lumot sifati |
| **Analoglar** | Ro'yxat, qidiruv, filtrlar, saralash, CSV eksport, ommaviy arxiv/o'chirish, tanlanganlarni qiyosiy tahlilga yuborish |
| **Qo'shish** | Qo'lda kiritish: xaritadan koordinata, hudud medianasi bilan tezkor tekshiruv, "Saqlash va yana qo'shish" (hudud, sana, manba eslab qolinadi) |
| **Import** | Excel'dan nusxa olib qo'yish yoki CSV fayl: ustunlar avtomatik taniladi, xatolar qatorma-qator ko'rsatiladi, kurs cbu.uz dan sana bo'yicha olinadi |
| **Qiyosiy tahlil** | Obyekt → nomzodlar (shu hudud, yaqin shaharlar), tuzatishlar jadvali, joylashuv koeffitsienti, natija; Excel/Word'ga nusxa |
| **Sozlamalar** | Hisob parametrlari, USD kursi, JSON zaxira/tiklash, namuna (sinov) ma'lumot |

## Ma'lumot tuzilmasi (bitta analog)

| Maydon | CSV ustuni | Majburiy | Izoh |
|---|---|---|---|
| `type` | `tur` | ha | `flat` kvartira, `house` hovli uy, `commercial` noturar, `warehouse` ombor, `land` yer |
| `deal` | `narx_turi` | | `offer` taklif (e'lon) yoki `sale` bitim (sotilgan) |
| `region_id` | `viloyat` | ha | fair-valuejs `regions.js` id si |
| `district_id` | `tuman_shahar` | tavsiya | Yaqin shaharlar va hudud indeksi shunga tayanadi |
| `address`, `landmark` | `manzil`, `moljal` | | |
| `lat`, `lng` | `lat`, `lng` | | Bo'lmasa tuman markazi olinadi (taxminiy) |
| `price`, `currency` | `narx`, `valyuta` | ha | `USD` yoki `UZS` |
| `usd_rate` | `kurs` | | Bo'sh bo'lsa — e'lon sanasidagi Markaziy bank kursi |
| `area` | `maydon_m2` | ha | Umumiy maydon |
| `land_area` | `yer_m2` | | Hovli va yer uchun |
| `rooms`, `floor`, `floors_total`, `year_built` | `xonalar`, `qavat`, `qavatlar`, `qurilgan_yil` | | |
| `wall_material`, `condition` | `devor`, `tamir` | | Ta'mir: Juda yaxshi / Yaxshi / Qoniqarli / Qoniqarsiz / Avariya holatda |
| `communications` | `kommunikatsiyalar` | | elektr, gaz, suv, kanalizatsiya, isitish, issiq suv |
| `source`, `url` | `manba`, `havola` | tavsiya | olx.uz, uybor.uz, notarial bitim… |
| `listed_at` | `sana` | tavsiya | E'lon yoki bitim sanasi — bozor sharoiti tuzatishi shundan |
| `title`, `note`, `author` | `nomi`, `izoh`, `kiritgan` | | |

Hisoblanadigan (saqlanmaydigan) qiymatlar: narx USD va so'mda, 1 m² narxi.
Shablon: [`data/analog-shablon.csv`](data/analog-shablon.csv) (`#` bilan boshlangan qatorlar o'qilmaydi).

## Yaqin shahardan analog qanday olinadi

1. **Nomzodlar.** Shu turdagi, tanlangan davrdagi (standart 12 oy) analoglar. Masofa obyekt nuqtasidan
   (yoki tuman markazidan) hisoblanadi.
2. **Darajalar.** *Shu hudud* → *viloyat ichida, radiusda* → *qo'shni viloyat, radiusda*. Radiusdan tashqaridagilar
   faqat alohida belgi bilan ko'rsatiladi.
3. **O'xshashlik.** Maydon farqi, xonalar, ta'mir, masofa, e'lon yoshi va **bozor darajasi farqi** hisobga olinadi.
   Oxirgisi muhim: Parkent uchun 30 km dagi Toshkent shahri kvartirasi masofada yaqin, lekin narxi ikki baravar
   farq qiladi va −60 % tuzatish talab qiladi. Bunday analog Chirchiq yoki Nurafshondagidan pastroq o'ringa tushadi.
4. **Joylashuv koeffitsienti.** `k = L(obyekt hududi) / L(analog hududi)`, bu yerda `L` — shu turdagi analoglarning
   median 1 m² narxi. Tumanda kamida 3 ta analog bo'lsa tuman medianasi olinadi, bo'lmasa viloyatniki.
   `k` ni har bir analog uchun qo'lda o'zgartirish mumkin.
5. **Tuzatishlar** (ketma-ket ko'paytiriladi, fair-valuejs kabi): savdolashish (taklif narxiga −5 %),
   bozor sharoiti `(1 + indeks)^oylar`, joylashuv `k − 1`, maydon `(S analog / S obyekt)^b`,
   ta'mir (eskirish farqi), kommunikatsiyalar (har biri 1 %).
6. **Natija.** Vazn = `1 / (1 + yalpi tuzatish)`; vaznli 1 m² × maydon. Ogohlantirishlar: 3 tadan kam analog,
   variatsiya 20 % dan yuqori, yalpi tuzatish 40 % dan katta, sanasi yo'q analog.

Bu sahifadagi natija **dastlabki**: analoglarni tanlash va tekshirish uchun. Hisobotdagi yakuniy jadval
fair-valuejs dagi "Qiyosiy yondashuv — analoglar" bo'limida tuziladi.

## Tavsiyalar

**Yig'ish**
- Analogni bir marta bazaga kiriting va boshqa baholashlarda qayta ishlating. Har bir yangi baholash
  bazani boyitadi: 3–4 oyda asosiy shaharlar bo'yicha o'z narx indeksingiz paydo bo'ladi.
- Har bir analogda kamida 6 ta maydon bo'lsin: **tur, tuman/shahar, narx + valyuta, maydon, sana, manba/havola**.
  Sanasiz analogni vaqt bo'yicha tuzatib bo'lmaydi, tumansiz analog esa yaqin shaharlar tahliliga kirmaydi.
- Bitim narxlari (notarial, bank garovi, auksion) taklif narxidan qimmatli — ularni `bitim` deb belgilang.
- OLX e'lonlari tez o'chadi: havola bilan birga skrinshot yoki PDF ni umumiy papkada saqlang
  (fayl nomi = analog `#id`). Tekshiruvchi so'rasa, dalil bo'ladi.
- Katta shaharlarda (ayniqsa Toshkentda) aniq koordinata kiriting: tuman markazlari ±5–15 km taxminiy.

**Yaqin shaharlar**
- Tartib: shu tuman/shahar → viloyatdagi o'xshash shaharlar → qo'shni viloyat. Masofa yolg'iz mezon emas.
- Joylashuv tuzatishi ±30 % dan oshsa yoki yalpi tuzatish 40 % dan katta bo'lsa, analogni almashtirgan ma'qul.
- Turlarni aralashtirmang: kvartira, hovli, noturar joy va yer uchun indeks alohida hisoblanadi.

**Sifat**
- Haftada bir marta dashboarddagi "Ma'lumot sifati" ni ko'rib chiqing: takroriylar, chetga chiqqan narxlar
  (±35 %), sanasizlar. 12 oydan eskilarni arxivlang, o'chirmang — trend uchun kerak.
- Bozor indeksini (% oyiga) oyiga bir marta bazadan yangilab, qiyosiy tahlilda ishlating.

**Jamoa uchun**
- Hozir ma'lumot faqat shu brauzerda (`localStorage`) saqlanadi. Jamoa bitta bazada ishlashi uchun keyingi qadam —
  umumiy server bazasi (fair-valuejs dagi server qismi yoki Cloudflare D1). Ungacha: har hafta JSON zaxira oling
  va bitta mas'ul xodim jamoa fayllarini *Sozlamalar → Zaxiradan tiklash → qo'shish* orqali birlashtirsin.
- Keyingi integratsiya: qiyosiy tahlilda tanlangan analoglarni bir tugma bilan fair-valuejs obyektiga o'tkazish.

## Cheklovlar

- Tuman markazlari koordinatalari (`js/centers.js`) taxminiy.
- "Namuna ma'lumot" — sinov uchun to'qima raqamlar, haqiqiy bozor narxi emas; *Sozlamalar*dan bir bosishda o'chadi.
- `.xlsx` to'g'ridan-to'g'ri o'qilmaydi: CSV qilib saqlang yoki jadvalni nusxa olib qo'ying.

## Tuzilishi

```
index.html        — yagona sahifa
css/app.css       — dizayn (fair-valuejs "Studio" ranglari, tungi rejim)
js/regions.js     — viloyat va tumanlar (fair-valuejs dan)
js/centers.js     — tuman/shahar markazlari koordinatalari (taxminiy)
js/store.js       — ombor (localStorage), ma'lumotnomalar, cbu.uz kursi, CSV import/eksport
js/calc.js        — statistika, hudud indeksi, bozor indeksi, qiyosiy tanlash va tuzatishlar
js/charts.js      — SVG grafiklar (tooltip bilan)
js/app.js         — karkas, Dashboard, Analoglar ro'yxati
js/pages.js       — Qo'shish, Import, Qiyosiy tahlil, Sozlamalar
js/demo.js        — namuna (sinov) ma'lumot generatori
js/vendor/leaflet — xarita kutubxonasi
data/analog-shablon.csv — import shabloni
```
