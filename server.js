// .env faylidan sozlamalarni o'qiydi (lokal dev uchun).
// Render'da .env yo'q — u yerda env o'zgaruvchilar dashboard'dan keladi, dotenv jim o'tadi.
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

// Lokal dev: ba'zi tarmoqlarda tizim DNS'i MongoDB Atlas SRV yozuvini topa olmaydi.
// DNS_OVERRIDE="8.8.8.8,1.1.1.1" berilsa shu serverlar ishlatiladi (prod'da berilmaydi).
if (process.env.DNS_OVERRIDE) require('dns').setServers(process.env.DNS_OVERRIDE.split(','));

const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const { connectDB } = require('./src/config/db');
const { errorHandler } = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;
// So'rov satri ODDIY parser bilan: ?status[$regex]=... obyektga aylanib Mongo so'roviga
// operator bo'lib tushardi (filtrni chetlab o'tish, ReDoS). Ichma-ich parametr ishlatilmaydi.
app.set('query parser', 'simple');

if (!process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET env variable not set — using insecure default!');
}

// ── Security headers ──────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // CDN resources (Lucide, fonts) need this off
  // X-Frame-Options: SAMEORIGIN Mini App'ni web.telegram.org ichida oq
  // ekran qilardi (iframe). O'rniga frame-ancestors: faqat o'zimiz va
  // Telegram veb-versiyasi joylay oladi — begona saytdan clickjacking yo'q.
  frameguard: false
}));
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy',
    "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org");
  next();
});
app.set('trust proxy', 1);

// ── Body & cookies ────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ── Static files ──────────────────────────────────────────────────
// Render'da /app/data persistent disk sifatida ulangan (render.yaml) — bor bo'lsa undan foydalanamiz,
// aks holda (lokal dev) loyiha ichidagi uploads/ papkasi ishlatiladi.
const UPLOADS_DIR = fs.existsSync('/app/data') ? '/app/data/uploads' : path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, 'public'), {
  etag: false,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      // HTML — hech qachon keshlamasin, har safar server dan olsin
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    } else if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
      // CSS/JS — har safar Last-Modified bilan tekshiriladi (o'zgarmagan bo'lsa
      // 304, fayl qayta yuklanmaydi). Ilgari max-age=3600 edi: deploy'dan keyin
      // bir soatgacha eski menyu/stil ko'rinardi (2026-10-22 jonli topildi).
      res.setHeader('Cache-Control', 'public, no-cache');
    } else if (filePath.endsWith('.woff2')) {
      // Shrift fayli o'zgarmaydi (o'zgarsa nomi bilan birga) — bir yil keshda
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }
}));

// ── Health check (UptimeRobot / keep-alive) ────────────────────────
// commit — qaysi versiya jonli ekanini tashqaridan tekshirish uchun
// (Render RENDER_GIT_COMMIT ni o'zi qo'yadi). Push != deploy.
app.get('/ping', (req, res) => res.json({
  ok: true, ts: Date.now(),
  commit: (process.env.RENDER_GIT_COMMIT || '').slice(0, 7)
}));

// ── Public route: restaurant list for waiter login ─────────────────
const Restaurant = require('./src/models/Restaurant');
app.get('/api/restaurants/list', async (req, res, next) => {
  try {
    const list = await Restaurant.find({ active: true }, 'id name location');
    res.json(list.map(r => ({ id: r.id, name: r.name, location: r.location })));
  } catch (err) { next(err); }
});

// ── Public certificate (ulashiladigan havola, auth talab qilinmaydi) ─
app.get('/api/cert/:id', async (req, res, next) => {
  try {
    const r = await Restaurant.findOne({ 'testResults.id': req.params.id }, 'name testResults');
    const result = r?.testResults?.find(t => t.id === req.params.id);
    if (!result || !result.hasCertificate) return res.status(404).json({ error: 'Sertifikat topilmadi' });
    res.json({
      waiterName: result.waiterName,
      restaurantName: r.name,
      score: result.score,
      date: result.date,
      easyScore: result.easyScore, easyTotal: result.easyTotal,
      mediumScore: result.mediumScore, mediumTotal: result.mediumTotal,
      hardScore: result.hardScore, hardTotal: result.hardTotal,
      certNo: 'RO-' + String(result.id).replace(/-/g, '').slice(0, 8).toUpperCase()
    });
  } catch (err) { next(err); }
});
app.get('/cert/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'cert.html')));

// ── Trening videolar (GridFS'dan striming, Range bilan) ───────────
const mongooseLib = require('mongoose');
app.get('/media/training/:id', async (req, res, next) => {
  try {
    let oid;
    try { oid = new mongooseLib.mongo.ObjectId(req.params.id); } catch { return res.status(404).end(); }
    const bucket = new mongooseLib.mongo.GridFSBucket(mongooseLib.connection.db, { bucketName: 'trainingVideos' });
    const files = await bucket.find({ _id: oid }).toArray();
    if (!files.length) return res.status(404).end();
    const size = files[0].length;

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      let start = range[1] ? parseInt(range[1]) : 0;
      let end = range[2] ? parseInt(range[2]) : size - 1;
      if (start >= size) { res.status(416).setHeader('Content-Range', `bytes */${size}`); return res.end(); }
      end = Math.min(end, size - 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
      res.setHeader('Content-Length', end - start + 1);
      bucket.openDownloadStream(oid, { start, end: end + 1 }).on('error', next).pipe(res);
    } else {
      res.setHeader('Content-Length', size);
      bucket.openDownloadStream(oid).on('error', next).pipe(res);
    }
  } catch (err) { next(err); }
});

// ── API routes ─────────────────────────────────────────────────────
app.use('/api', require('./src/utils/perf').middleware);   // so'rov vaqti (xotirada) — GET /api/agency/perf
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/super', require('./src/routes/super'));
app.use('/api/restaurant', require('./src/routes/restaurant'));
app.use('/api/recruitment', require('./src/routes/recruitment'));
app.use('/api/hh', require('./src/routes/hh'));                  // hh.uz rasmiy API (OAuth, rezyume qidiruvi)
app.use('/api/agency', require('./src/routes/agency'));          // Bugun sahifasi, menyu sanoqlari
app.use('/api/shortlists', require('./src/routes/shortlists'));
app.use('/api/vacancies', require('./src/routes/vacancies'));
app.use('/api/ext', require('./src/routes/ext'));              // tashqi vakansiyalar: yig'ish, kutish ro'yxati, qo'shish
app.use('/api/sift', require('./src/routes/sift'));            // panel "Saralash": arizalar vakansiya bo'yicha, faktlar bilan guruhlangan
app.use('/api/screen', require('./src/routes/screen'));
app.use('/api/media', require('./src/routes/media'));          // videotanishuv oqimi (imzolangan havola)        // AI saralash: ariza x vakansiya baho, bitta javob
app.use('/api/tg', require('./src/routes/telegram'));
app.use('/api/clients', require('./src/routes/clients'));
app.use('/api/chats', require('./src/routes/chats'));
app.use('/api/ma', require('./src/routes/miniapp'));
app.use('/api/filial', require('./src/routes/filial'));    // TalentHub HR: filial rahbari sahifasi (/filial.html)
app.use('/api/hr', require('./src/routes/hr'));            // TalentHub HR: kompyuterdagi panel (/hr.html)
app.use('/api/cand', require('./src/routes/candidate'));
app.use('/api/anketa', require('./src/routes/anketa'));     // nomzod anketasi (Mini App, initData)
app.use('/api/surveys', require('./src/routes/surveys'));   // anketa havolasi va natijasi (panel)
app.use('/api/cron', require('./src/routes/cron'));
app.use('/api/muqova', require('./src/routes/muqova'));     // panel "Muqova": nomzodlarni bittadan ko'rish
app.use('/api/public', require('./src/routes/publicMarket'));   // ochiq maosh tahlili (/maosh.html)
app.use('/api/pay', require('./src/routes/payments'));      // Payme/Click serveri chaqiradi
app.use('/api/billing', require('./src/routes/billing'));  // panel: buyurtmalar, qo'lda tasdiqlash         // rejali vazifalar (GitHub Actions, CRON_SECRET)
app.use('/api/waiter', require('./src/routes/waiter'));

// ── Global error handler ───────────────────────────────────────────
app.use(errorHandler);

// Fon ishlaridagi (bildirishnoma, AI, webhook) tutilmagan xatolar ham
// egasiga boradi — ilgari faqat konsolda qolardi. Jarayon to'xtatilmaydi:
// bitta yiqilgan bildirishnoma uchun server qayta ishga tushmasin.
process.on('unhandledRejection', err => {
  console.error('[UNHANDLED]', err);
  require('./src/services/alert').report('unhandledRejection', err);
});

// ── Start ──────────────────────────────────────────────────────────
async function startServer() {
  let retries = 5;
  while (retries > 0) {
    try {
      await connectDB();
      break;
    } catch (err) {
      retries--;
      console.error(`MongoDB ulanish xatosi (${5 - retries}/5):`, err.message);
      if (retries === 0) {
        console.error('MongoDB ga ulanib bo\'lmadi. MONGODB_URI ni tekshiring!');
        process.exit(1);
      }
      await new Promise(r => setTimeout(r, 3000));
    }
  }

  app.listen(PORT, () => {
    console.log('✦ Tarnov Restaurant Platform');
    console.log(`✦ Running on http://localhost:${PORT}`);
    console.log(`✦ ENV: ${process.env.NODE_ENV || 'development'}`);
  });

  // Telegram webhook'ini tekshirib, kerak bo'lsa qayta ro'yxatdan
  // o'tkazamiz. allowed_updates Telegram tomonida saqlanadi: koddagi
  // ro'yxat o'zgarsa ham, setWebhook qayta chaqirilmaguncha eskisi
  // amal qiladi. Bir marta shu sabab inline tugmalar jim turgan edi.
  // Kichik ma'lumot ko'chirishlari (takror xavfsiz)
  require('./src/services/migrations').run().catch(e => console.error('✦ Ko\'chirish xatosi:', e.message));
  // AI ovozi kaliti ishlayaptimi — natija logda "[TTS]" (services/tts)
  require('./src/services/tts').selfCheck().catch(() => {});

  // Suhbat eslatmalari va "keldimi?" (services/interviews). Soatlik GitHub
  // cron'i kech qoladi (34 daqiqagacha) — "2 soat oldin" eslatmasi uchun
  // yaramaydi. Server UptimeRobot bilan uyg'oq, shuning uchun ichki taymer.
  // Har xabar oldidan bayroq atomik qo'yiladi — takror yuborilmaydi.
  const ivSvc = require('./src/services/interviews');
  // Har qadam alohida: biri yiqilsa qolganlari ishlaydi; xato egasiga (alert — o'zi siqadi).
  // Qo'riqchi: bitta so'rov osilib qolsa (Mongo javob bermadi) ivBusy abadiy true bo'lib,
  // HAMMA taymer to'xtardi — 10 daqiqadan oshsa qayta ochiladi va xabar beriladi.
  const STEPS = [
    ['IV', () => ivSvc.tick()],
    ['PS', () => require('./src/services/prescreen').tick()],    // arizadan keyingi tekshiruv eslatmasi
    ['TZ', () => require('./src/services/tuzat').tick()],         // anketasini tuzatib, "Tayyor"ni bosmay yopganlar
    ['REK', () => require('./src/services/rekruter').tick()],     // AI rekruter: javobsizga bitta eslatma
    ['LAY', () => require('./src/services/laylo').tick()],        // Laylo eslatmalari: vaqti yoki kutilgan javobi kelganda o'zi yozadi
    ['JP', () => require('./src/services/jobPost').tick()],      // kanalga e'lon / "Yopildi"
    ['FIL', () => require('./src/services/hrBranch').tick()],      // TalentHub HR: filial rahbariga suhbatlar va ishga chiqqanlar
    ['PL', () => require('./src/services/placements').tick()],   // ishga olingandan keyin 1/7/30-kun
    ['SH', () => require('./src/services/shifts').tick()],       // smena bozori
    ['SLA', () => require('./src/services/slaAlert').tick()],    // "HR 24 soatda qo'ng'iroq qiladi"
    ['AIS', () => require('./src/services/aiScreen').tick()],    // AI saralash: yangi arizalarni baholash (+ avtomatik bajarish)
    ['WT', () => require('./src/services/lookCheck').waitTick()],    // javobsiz ariza: holat xabari (Restaurant.waitNotice yoqilgan bo'lsa)
    ['LK', () => require('./src/services/lookCheck').tick()],    // "Hali ish qidiryapsizmi?" (14 kunda bir)
    ['WR', () => require('./src/services/weekly').tick()],       // haftalik hisobot, dushanba ertalab
    ['VK', () => require('./src/services/vacancyRefresh').tick()], // vakansiya yashirinishidan oldin: "hali ochiqmi?"
    ['LP', () => require('./src/services/leadPitch').tick()],      // agentlikka har kuni 10–12: "Bugungi takliflar" (tashqi ish beruvchilar)
    ['DB', () => require('./src/services/dbHealth').tick()],       // baza xotirasi va disk — soatiga; chegaraga yaqinlashsa ogohlantirish
    // Ruscha nusxa chala qolgan vakansiyalar (AI kvotasi) — soatiga. Kutilmaydi: AI so'rovlari eslatmalarni kechiktirmasin
    ['RU', () => { require('./src/services/vacancy').ruTick().catch(e => console.error('[RU] tick:', e.message)); }],
    // Tashqi vakansiya manbada hali ochiqmi (3 soatda 15 ta). Kutilmaydi: tarmoq so'rovlari boshqa qadamlarni to'smasin
    ['EXT', () => { require('./src/services/extVacancies').refreshTick().catch(e => console.error('[EXT] tick:', e.message)); }],
    // Avtomatik joylash yoqilgan agentlik: har kuni ertalab yangi e'lonlar yig'iladi va tayyorlari o'zi qo'shiladi
    ['EXTA', () => { require('./src/services/extVacancies').autoTick().catch(e => console.error('[EXTA] tick:', e.message)); }]
  ];
  const alertSvc = require('./src/services/alert');
  let ivBusy = 0;
  setInterval(async () => {
    if (ivBusy && Date.now() - ivBusy < 10 * 60e3) return;
    if (ivBusy) alertSvc.report('taymer', 'Oldingi tick 10 daqiqadan beri tugamadi — qayta ishga tushirildi');
    const mine = ivBusy = Date.now();
    try {
      for (const [k, fn] of STEPS) {
        try { await fn(); }
        catch (e) { console.error(`[${k}] tick:`, e.message); alertSvc.report('tick:' + k, e); }
      }
    } finally { if (ivBusy === mine) ivBusy = 0; }
  }, 2 * 60 * 1000);

  const tgSvc = require('./src/services/telegram');
  if (process.env.APP_URL) {
    const r = await tgSvc.ensureWebhook(process.env.APP_URL);
    if (r.action === 'none')  console.log('✦ Telegram webhook: joyida');
    else if (r.ok)            console.log(`✦ Telegram webhook: ${r.action}`);
    else if (r.action !== 'skip') console.error('✦ Telegram webhook xatosi:', r.error);
  } else {
    console.log('✦ Telegram webhook: APP_URL yo\'q, tekshirilmadi');
  }
  // Bot profili (nom, tavsif, buyruqlar) — faqat farq qilganini yozadi
  require('./src/services/botProfile').apply()
    .then(r => console.log('✦ Bot profili:', r.skipped ? 'token yo\'q' : (r.changed.join(', ') || 'joyida')))
    .catch(e => console.error('✦ Bot profili xatosi:', e.message));
}

startServer();
