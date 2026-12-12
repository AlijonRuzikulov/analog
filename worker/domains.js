/*
 * Saytning o'z skriptlari Worker ichida: yozuvni tozalash (AB.Store.clean) va fair-valuejs ko'rinishi (AB.D.toFV)
 * brauzerdagi bilan aynan bir xil bo'lishi uchun ikki marta yozilmaydi.
 * Tartib muhim: har bir domen fayli AB.D ni o'zgartiradi, shuning uchun ko'chmas mulk domeni darhol saqlab qo'yiladi.
 */
import './window.js';
import '../js/regions.js';
import '../js/centers.js';
import '../js/store.js';
import '../js/calc.js';
import '../js/ui.js'; // AB.F — sarlavhadagi raqamlar formati (D.title)
import '../js/domain-realestate.js';
import './keep-realestate.js';
import '../js/domain-vehicles.js';

const AB = globalThis.AB;
AB.DOMAINS.vehicles = AB.D;

/** Bo'limni tanlaydi: undan keyingi sinxron kod shu bo'lim qoidalari bilan ishlaydi (await dan oldin ishlating). */
export function use(site, usdRate) {
    AB.D = AB.DOMAINS[site];
    AB.Store.data = { analogs: [], rates: {}, settings: { usd_rate: usdRate > 0 ? usdRate : null } };
    return AB;
}

export const SITES = Object.keys(AB.DOMAINS);
