/*
 * Qiyos — umumiy baza API (Cloudflare Worker).
 *
 * Yozuvlar D1 da (env.DB, `records` jadvali), rasmlar R2 da (env.PHOTOS, `photos/<id>/full|thumb`).
 * Worker faqat /api/* ga javob beradi (wrangler.jsonc → assets.run_worker_first), qolgani statik fayllar.
 *
 * Ko'rish (GET) ochiq — fair-valuejs boshqa domendan ham oladi (CORS: *).
 * Yozish (POST/PATCH/PUT/DELETE) — `X-Qiyos-Key` sarlavhasida umumiy kalit bilan; kalit Worker secret: ACCESS_KEY.
 *
 *   GET    /api                              — qisqa ma'lumot (kalit o'rnatilganmi, rasm ombori ulanganmi)
 *   GET    /api/auth                         — kalitni tekshirish
 *   GET    /api/summary                      — har bo'limda yozuvlar soni va tumanlar bo'yicha soni (kirish sahifasi)
 *   GET    /api/<bo'lim>/records?since=REV   — o'zgarganlar (REV dan keyin): { records, deleted, rev, head, more }
 *   GET    /api/<bo'lim>/records/<id>
 *   POST   /api/<bo'lim>/records             — { records: [...] } (100 tagacha) → server id beradi
 *   PATCH  /api/<bo'lim>/records             — { items: [{ id, changes }] } (100 tagacha)
 *   PATCH  /api/<bo'lim>/records/<id>        — { changes }
 *   DELETE /api/<bo'lim>/records?ids=1,2,3   yoki  DELETE /api/<bo'lim>/records/<id>
 *   GET    /api/<bo'lim>/fv[?ids=&category=&region_id=&district_id=&deal=&status=&from=&to=&usd_rate=]
 *                                            — fair-valuejs uchun: { source, site, exported_at, items }
 *   GET    /api/<bo'lim>/fv/<id>             — bitta yozuv (yozuv sahifasidagi "fair-valuejs uchun" bilan bir xil)
 *   GET    /api/photos/<id>/<full|thumb>     — rasm
 *   PUT    /api/photos/<id>/<full|thumb>     — rasm yuklash (image/jpeg, png yoki webp; 8 MB gacha)
 *   DELETE /api/photos/<id>                  — rasmni o'chirish
 *
 * <bo'lim>: realestate (yoki mulk), vehicles (yoki texnika).
 */
import { use, SITES } from './domains.js';

const ALIAS = { mulk: 'realestate', texnika: 'vehicles' };
const PHOTO_ID = /^p_[a-z0-9]{4,32}$/;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PAGE = 1000;
const MAX_BATCH = 100;

class HttpError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (!url.pathname.startsWith('/api/') && url.pathname !== '/api') return new Response('Topilmadi', { status: 404 });
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
        }
        let res;
        try {
            res = await route(request, env, url);
        } catch (err) {
            if (!(err instanceof HttpError)) console.error(err);
            res = json({ error: err instanceof HttpError ? err.message : 'Server xatosi: ' + err.message }, err.status || 500);
        }
        if (request.method === 'GET') res.headers.set('Access-Control-Allow-Origin', '*');
        return res;
    }
};

async function route(req, env, url) {
    const p = url.pathname.split('/').filter(Boolean).slice(1); // "api" dan keyingilar
    const m = req.method;
    if (!p.length) {
        need(m, 'GET');
        return json({ app: 'qiyos', sites: SITES, write: Boolean(env.ACCESS_KEY), photos: Boolean(env.PHOTOS) });
    }
    if (p[0] === 'auth') { need(m, 'GET'); await auth(req, env); return json({ ok: true }); }
    if (p[0] === 'photos') return photos(req, env, p.slice(1));

    await ensure(env);
    if (p[0] === 'summary') { need(m, 'GET'); return json(await summary(env)); }

    const site = ALIAS[p[0]] || p[0];
    if (!SITES.includes(site)) throw new HttpError(404, 'Bunday bo\'lim yo\'q: ' + p[0]);

    if (p[1] === 'records' && p.length === 2) {
        if (m === 'GET') return json(await list(env, site, int(url.searchParams.get('since')) || 0));
        await auth(req, env);
        if (m === 'POST') {
            const b = await body(req);
            return json(await create(env, site, Array.isArray(b.records) ? b.records : b.record ? [b.record] : []), 201);
        }
        if (m === 'PATCH') return json(await patch(env, site, (await body(req)).items || []));
        if (m === 'DELETE') return json(await remove(env, site, ids(url.searchParams.get('ids'))));
        throw new HttpError(405, 'Bu usul qo\'llanmaydi');
    }
    if (p[1] === 'records' && p.length === 3) {
        const id = int(p[2]);
        if (m === 'GET') return json(await one(env, site, id));
        await auth(req, env);
        if (m === 'PATCH') {
            const res = await patch(env, site, [{ id, changes: (await body(req)).changes }]);
            if (!res.records.length) throw new HttpError(404, 'Yozuv #' + id + ' topilmadi (o\'chirilgan bo\'lishi mumkin).');
            return json({ record: res.records[0] });
        }
        if (m === 'DELETE') return json(await remove(env, site, [id]));
        throw new HttpError(405, 'Bu usul qo\'llanmaydi');
    }
    if (p[1] === 'fv') {
        need(m, 'GET');
        const usd = Number(url.searchParams.get('usd_rate')) || null;
        if (p.length === 3) {
            const a = await one(env, site, int(p[2]));
            return json(use(site, usd).D.toFV(a));
        }
        return json(await fv(env, site, url.searchParams, usd));
    }
    throw new HttpError(404, 'Topilmadi');
}

/* ------------------------------------------------------------------ */
/* Yordamchilar                                                         */
/* ------------------------------------------------------------------ */

function json(data, status) {
    return new Response(JSON.stringify(data), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
function need(method, allowed) { if (method !== allowed) throw new HttpError(405, 'Bu usul qo\'llanmaydi'); }
function int(v) { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; }
function ids(v) { return String(v || '').split(',').map(int).filter(Boolean); }
async function body(req) {
    if (Number(req.headers.get('content-length') || 0) > 4 * 1024 * 1024) throw new HttpError(413, 'So\'rov juda katta (4 MB dan ko\'p).');
    try { return (await req.json()) || {}; } catch (e) { throw new HttpError(400, 'So\'rov JSON emas.'); }
}
const sha = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
async function auth(req, env) {
    if (!env.ACCESS_KEY) throw new HttpError(503, 'Serverda yozish kaliti (ACCESS_KEY) o\'rnatilmagan.');
    const key = req.headers.get('X-Qiyos-Key') || '';
    const [a, b] = await Promise.all([sha(key), sha(env.ACCESS_KEY)]);
    if (!key || !crypto.subtle.timingSafeEqual(a, b)) throw new HttpError(401, 'Kalit noto\'g\'ri yoki kiritilmagan (Sozlamalar → Umumiy baza).');
}

/* ------------------------------------------------------------------ */
/* Yozuvlar (D1)                                                        */
/* ------------------------------------------------------------------ */

// Jadval birinchi so'rovda o'zi yaratiladi (yangi baza, preview va lokal sinov uchun migratsiya shart emas).
// rev — bo'lim ichida har o'zgarishda +1: brauzer "since=rev" bilan faqat o'zgarganlarini oladi.
// O'chirilgan yozuv qatori qoladi (deleted = 1): boshqa brauzerlar o'chganini bilib oladi, id qayta berilmaydi.
let ready = null;
function ensure(env) {
    if (!env.DB) throw new HttpError(503, 'Baza (D1) ulanmagan.');
    ready = ready || env.DB.batch([
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS records (
            site TEXT NOT NULL, id INTEGER NOT NULL, rev INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0,
            data TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (site, id))`),
        env.DB.prepare('CREATE INDEX IF NOT EXISTS records_site_rev ON records (site, rev)')
    ]).catch((err) => { ready = null; throw err; });
    return ready;
}
const NEXT_ID = '(SELECT COALESCE(MAX(id), 0) + 1 FROM records WHERE site = ?1)';
const NEXT_REV = '(SELECT COALESCE(MAX(rev), 0) + 1 FROM records WHERE site = ?1)';

function row(r) { return Object.assign(JSON.parse(r.data), { id: r.id, created_at: r.created_at, updated_at: r.updated_at }); }
function iso(v, fallback) { return typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) && !isNaN(Date.parse(v)) ? v : fallback; }
/** Brauzerdagi AB.Store.clean bilan bir xil tozalash: noma'lum maydonlar tashlanadi, raqamlar raqamga aylanadi. */
function clean(AB, rec) {
    const out = AB.Store.clean(rec && typeof rec === 'object' ? rec : {});
    out.photos = out.photos.filter((x) => PHOTO_ID.test(x));
    return out;
}

async function list(env, site, since) {
    const [page, head] = await env.DB.batch([
        env.DB.prepare('SELECT id, rev, deleted, data, created_at, updated_at FROM records WHERE site = ? AND rev > ? ORDER BY rev LIMIT ?').bind(site, since, PAGE),
        env.DB.prepare('SELECT COALESCE(MAX(rev), 0) AS head FROM records WHERE site = ?').bind(site)
    ]);
    const rows = page.results, top = head.results[0].head;
    // Brauzer bazadagidan "oldinda" — baza almashgan: hammasini qaytadan olish kerak.
    if (since > top) return { reset: true, head: top, rev: 0, records: [], deleted: [], more: false };
    return {
        records: rows.filter((r) => !r.deleted).map(row),
        deleted: rows.filter((r) => r.deleted).map((r) => r.id),
        rev: rows.length ? rows[rows.length - 1].rev : since,
        head: top,
        more: rows.length === PAGE
    };
}

async function one(env, site, id) {
    const r = id && await env.DB.prepare('SELECT id, data, created_at, updated_at FROM records WHERE site = ? AND id = ? AND deleted = 0').bind(site, id).first();
    if (!r) throw new HttpError(404, 'Yozuv #' + id + ' topilmadi.');
    return row(r);
}

async function create(env, site, input) {
    if (!input.length) throw new HttpError(400, 'Yozuv berilmagan.');
    if (input.length > MAX_BATCH) throw new HttpError(413, 'Bir so\'rovda ' + MAX_BATCH + ' tadan ko\'p yozuv bo\'lmasin.');
    const now = new Date().toISOString(), AB = use(site);
    const rows = input.map((r) => ({ data: clean(AB, r), created_at: iso(r && r.created_at, now) }));
    const res = await env.DB.batch(rows.map((r) => env.DB.prepare(
        `INSERT INTO records (site, id, rev, deleted, data, created_at, updated_at) VALUES (?1, ${NEXT_ID}, ${NEXT_REV}, 0, ?2, ?3, ?4) RETURNING id`
    ).bind(site, JSON.stringify(r.data), r.created_at, now)));
    return { records: rows.map((r, i) => Object.assign({}, r.data, { id: res[i].results[0].id, created_at: r.created_at, updated_at: now })) };
}

/** Faqat berilgan maydonlar o'zgaradi (qolganlari bazadagidek) — ikki kishi bir vaqtda turli maydonni tahrirlasa, ikkalasi ham saqlanadi. */
async function patch(env, site, items) {
    items = items.filter((x) => x && int(x.id) && x.changes && typeof x.changes === 'object');
    if (!items.length) throw new HttpError(400, 'O\'zgarish berilmagan.');
    if (items.length > MAX_BATCH) throw new HttpError(413, 'Bir so\'rovda ' + MAX_BATCH + ' tadan ko\'p yozuv bo\'lmasin.');
    const cur = (await env.DB.prepare('SELECT id, data, created_at FROM records WHERE site = ?1 AND deleted = 0 AND id IN (SELECT value FROM json_each(?2))')
        .bind(site, JSON.stringify(items.map((x) => int(x.id)))).all()).results;
    const byId = new Map(cur.map((r) => [r.id, r]));
    const now = new Date().toISOString(), AB = use(site), out = [];
    const stmts = [];
    items.forEach((x) => {
        const r = byId.get(int(x.id));
        if (!r) return;
        const data = clean(AB, Object.assign(JSON.parse(r.data), x.changes));
        out.push(Object.assign({}, data, { id: r.id, created_at: r.created_at, updated_at: now }));
        stmts.push(env.DB.prepare(`UPDATE records SET data = ?3, updated_at = ?4, rev = ${NEXT_REV} WHERE site = ?1 AND id = ?2`).bind(site, r.id, JSON.stringify(data), now));
    });
    if (stmts.length) await env.DB.batch(stmts);
    return { records: out, missing: items.map((x) => int(x.id)).filter((id) => !byId.has(id)) };
}

async function remove(env, site, list) {
    if (!list.length) throw new HttpError(400, 'Yozuv raqami berilmagan.');
    const cur = (await env.DB.prepare('SELECT id, data FROM records WHERE site = ?1 AND deleted = 0 AND id IN (SELECT value FROM json_each(?2))')
        .bind(site, JSON.stringify(list)).all()).results;
    if (!cur.length) return { deleted: [] };
    const now = new Date().toISOString();
    // Har qatorga alohida rev (sahifalab olishda bir xil rev chegarada yo'qolmasin).
    await env.DB.batch(cur.map((r) => env.DB.prepare(`UPDATE records SET deleted = 1, updated_at = ?3, rev = ${NEXT_REV} WHERE site = ?1 AND id = ?2`).bind(site, r.id, now)));
    const keys = [];
    cur.forEach((r) => (JSON.parse(r.data).photos || []).forEach((p) => { if (PHOTO_ID.test(p)) keys.push('photos/' + p + '/full', 'photos/' + p + '/thumb'); }));
    if (keys.length && env.PHOTOS) {
        for (let i = 0; i < keys.length; i += 1000) await env.PHOTOS.delete(keys.slice(i, i + 1000));
    }
    return { deleted: cur.map((r) => r.id) };
}

async function summary(env) {
    const rows = (await env.DB.prepare("SELECT site, json_extract(data, '$.district_id') AS d, COUNT(*) AS n FROM records WHERE deleted = 0 GROUP BY site, d").all()).results;
    const out = {};
    SITES.forEach((s) => { out[s] = { count: 0, by: {} }; });
    rows.forEach((r) => {
        if (!out[r.site]) return;
        out[r.site].count += r.n;
        if (r.d) out[r.site].by[r.d] = r.n;
    });
    return out;
}

/** fair-valuejs uchun: katalogdagi "fair-valuejs (JSON)" eksporti bilan bir xil ko'rinish. */
async function fv(env, site, q, usd) {
    const rows = (await env.DB.prepare('SELECT id, data, created_at, updated_at FROM records WHERE site = ? AND deleted = 0').bind(site).all()).results.map(row);
    const pick = ids(q.get('ids')), status = q.get('status') || 'active';
    const eq = (key, v) => (a) => !v || String(a[key]) === String(v);
    const list = rows
        .filter((a) => !pick.length || pick.includes(a.id))
        .filter((a) => status === 'all' || (status === 'archived' ? a.status === 'archived' : a.status !== 'archived'))
        .filter(eq('category', q.get('category'))).filter(eq('region_id', q.get('region_id'))).filter(eq('district_id', q.get('district_id'))).filter(eq('deal', q.get('deal')))
        .filter((a) => !q.get('from') || (a.listed_at && a.listed_at >= q.get('from')))
        .filter((a) => !q.get('to') || (a.listed_at && a.listed_at <= q.get('to')))
        .sort((a, b) => String(b.listed_at || '').localeCompare(String(a.listed_at || '')) || b.id - a.id);
    const AB = use(site, usd);
    return { source: 'analog-bazasi', site, exported_at: new Date().toISOString(), items: list.map(AB.D.toFV) };
}

/* ------------------------------------------------------------------ */
/* Rasmlar (R2)                                                         */
/* ------------------------------------------------------------------ */

async function photos(req, env, p) {
    const id = p[0], size = p[1], m = req.method;
    if (!PHOTO_ID.test(id || '') || (size && size !== 'full' && size !== 'thumb') || p.length > 2) throw new HttpError(404, 'Rasm topilmadi.');
    if (!env.PHOTOS) throw new HttpError(503, 'Rasm ombori (R2) ulanmagan.');
    if (m === 'GET' && size) {
        const obj = await env.PHOTOS.get('photos/' + id + '/' + size);
        if (!obj) throw new HttpError(404, 'Rasm topilmadi.');
        return new Response(obj.body, { headers: {
            'Content-Type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'image/jpeg',
            'Cache-Control': 'public, max-age=31536000, immutable', ETag: obj.httpEtag
        } });
    }
    await auth(req, env);
    if (m === 'PUT' && size) {
        const type = (req.headers.get('content-type') || '').split(';')[0].trim();
        if (!PHOTO_TYPES.includes(type)) throw new HttpError(415, 'Faqat JPEG, PNG yoki WebP rasm.');
        const buf = await req.arrayBuffer();
        if (!buf.byteLength) throw new HttpError(400, 'Rasm bo\'sh.');
        if (buf.byteLength > 8 * 1024 * 1024) throw new HttpError(413, 'Rasm 8 MB dan katta.');
        await env.PHOTOS.put('photos/' + id + '/' + size, buf, { httpMetadata: { contentType: type } });
        return json({ ok: true, id, size }, 201);
    }
    if (m === 'DELETE' && !size) {
        await env.PHOTOS.delete(['photos/' + id + '/full', 'photos/' + id + '/thumb']);
        return json({ ok: true });
    }
    throw new HttpError(405, 'Bu usul qo\'llanmaydi');
}
