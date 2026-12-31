/* ==========================================================================
   03 — Store: vault, persistence, snapshots, backup, CRUD, event bus
   ========================================================================== */
(function (K) {
  "use strict";

  /* ------------------------------------------------------------------------
     چند کاربر روی یک دستگاه:
     هر پروفایل گاوصندوق و دادهٔ رمزنگاری‌شدهٔ خودش را دارد.
     پروفایل اول برای سازگاری با نسخه‌های قبلی همان کلیدهای قدیمی را نگه می‌دارد.
     ------------------------------------------------------------------------ */
  const K_REG = "karyar.profiles.v1";
  const K_UI = "karyar.ui.v1";
  const K_SESSION = "karyar.session";
  const FIRST_ID = "p1";
  let ACTIVE = FIRST_ID;

  const vaultKeyFor = (id) => (id === FIRST_ID ? "karyar.vault.v1" : "karyar." + id + ".vault");
  const dataKeyFor = (id) => (id === FIRST_ID ? "karyar.data.v1" : "karyar." + id + ".data");
  const snapPrefixFor = (id) => (id === FIRST_ID ? "karyar.snap." : "karyar." + id + ".snap.");
  const vaultKey = () => vaultKeyFor(ACTIVE);
  const dataKey = () => dataKeyFor(ACTIVE);
  const snapPrefix = () => snapPrefixFor(ACTIVE);

  /* ------------------------------ event bus ----------------------------- */
  const handlers = {};
  K.bus = {
    on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); return () => K.bus.off(evt, fn); },
    off(evt, fn) { handlers[evt] = (handlers[evt] || []).filter((f) => f !== fn); },
    emit(evt, data) { (handlers[evt] || []).forEach((f) => { try { f(data); } catch (e) { K.safeLog("bus", e); } }); (handlers["*"] || []).forEach((f) => f(evt, data)); }
  };

  /* ------------------------------- defaults ----------------------------- */
  const CATS = [
    { id: "c_graphic", name: "گرافیک و برندینگ", color: "#8b5cf6", icon: "wand" },
    { id: "c_char", name: "طراحی کاراکتر", color: "#db2777", icon: "sparkle" },
    { id: "c_ads", name: "تبلیغات و کمپین", color: "#d98400", icon: "target" },
    { id: "c_web", name: "سایت و وردپرس", color: "#0b8ce8", icon: "globe" },
    { id: "c_mkt", name: "دیجیتال مارکتینگ", color: "#0d9488", icon: "trend" },
    { id: "c_game", name: "بازی‌سازی", color: "#4f46e5", icon: "gamepad" },
    { id: "c_teach", name: "تدریس و آموزش", color: "#12a150", icon: "cap" },
    { id: "c_inner", name: "داخلی و شخصی", color: "#64748b", icon: "coffee" }
  ];
  const STAGES = [
    { id: "s1", name: "تماس اولیه", color: "#64748b", wip: 0 },
    { id: "s2", name: "مشاوره و برآورد", color: "#0b8ce8", wip: 0 },
    { id: "s3", name: "ارسال پیش‌فاکتور", color: "#8b5cf6", wip: 0 },
    { id: "s4", name: "قرارداد بسته شد", color: "#0d9488", wip: 0 },
    { id: "s5", name: "در حال اجرا", color: "#4f46e5", wip: 3 },
    { id: "s6", name: "بازبینی مشتری", color: "#d98400", wip: 0 },
    { id: "s7", name: "تحویل نهایی", color: "#12a150", wip: 0 },
    { id: "s8", name: "تسویه و بایگانی", color: "#94a3b8", wip: 0 }
  ];
  const GAME_STAGES = [
    { id: "g1", name: "ایده و مفهوم", color: "#64748b", desc: "تعریف ژانر، مخاطب، حلقهٔ اصلی گیم‌پلی، مزیت رقابتی" },
    { id: "g2", name: "سند طراحی (GDD)", color: "#0b8ce8", desc: "مستندسازی مکانیک‌ها، داستان، هنر و فنی" },
    { id: "g3", name: "نمونهٔ اولیه", color: "#8b5cf6", desc: "اثبات حلقهٔ گیم‌پلی با دارایی‌های موقت" },
    { id: "g4", name: "برش عمودی", color: "#d98400", desc: "یک بخش کامل با کیفیت نهایی" },
    { id: "g5", name: "تولید محتوا", color: "#4f46e5", desc: "ساخت مراحل، دارایی‌ها، صدا و سیستم‌ها" },
    { id: "g6", name: "آلفا", color: "#db2777", desc: "همهٔ محتوا حاضر، قابلیت کامل بازی از ابتدا تا انتها" },
    { id: "g7", name: "بتا", color: "#0d9488", desc: "بهینه‌سازی، رفع باگ، تست بازیکن" },
    { id: "g8", name: "طلایی و انتشار", color: "#12a150", desc: "نسخهٔ نهایی، صفحهٔ فروشگاه، بازاریابی" },
    { id: "g9", name: "پشتیبانی زنده", color: "#f59e0b", desc: "آپدیت، رویداد، بازخورد جامعه" }
  ];
  const GAME_STAGE_TASKS = {
    g1: ["تعیین ژانر و پلتفرم هدف", "تحلیل ۳ بازی مشابه", "نوشتن یک‌خطیِ ایده (Elevator Pitch)", "تعریف حلقهٔ اصلی گیم‌پلی (Core Loop)", "تعیین مخاطب هدف", "بررسی امکان‌سنجی زمانی و بودجه"],
    g2: ["نوشتن ساختار سند طراحی (GDD)", "طراحی مکانیک‌های اصلی", "طراحی اقتصاد و پیشرفت", "طراحی سیستم ورودی و کنترل", "طراحی رابط کاربری (UI/UX)", "طراحی صدا و موسیقی", "تعیین مشخصات فنی (موتور بازی)"],
    g3: ["راه‌اندازی پروژه در موتور بازی", "پیاده‌سازی حرکت و کنترل پایه", "پیاده‌سازی حلقهٔ گیم‌پلی", "دارایی‌های موقت (Placeholder)", "تست سریع و پاسخ به سوال «آیا سرگرم‌کننده است؟»"],
    g4: ["ساخت یک مرحله با کیفیت نهایی", "مدل و انیمیشن شخصیت نهایی", "محیط و نورپردازی نمونه", "رابط کاربری نهایی", "صداگذاری نمونه", "اندازه‌گیری کارایی (Performance)"],
    g5: ["تولید تمام مراحل", "تولید دارایی‌های هنری باقی‌مانده", "انیمیشن‌ها و افکت‌ها", "موسیقی و صداگذاری کامل", "پیاده‌سازی سیستم ذخیره و تنظیمات", "بومی‌سازی زبان‌ها"],
    g6: ["بازی کامل از ابتدا تا انتها", "رفع باگ‌های مسدودکننده", "توازن (Balancing) سختی و اقتصاد", "تکمیل دستاوردها و امتیازات", "تست داخلی جامع"],
    g7: ["بهینه‌سازی کارایی", "تست بازیکن گسترده (Playtest)", "رفع باگ‌های بحرانی", "نهایی‌سازی متن‌ها و ترجمه", "آماده‌سازی صفحهٔ فروشگاه", "ساخت تریلر و تصاویر"],
    g8: ["ساخت نسخهٔ نهایی (Gold Build)", "انتشار در فروشگاه‌ها", "کمپین بازاریابی پیش از انتشار", "ارسال به رسانه‌ها و اینفلوئنسرها", "آماده‌سازی پشتیبانی کاربران"],
    g9: ["بررسی بازخورد بازیکنان", "انتشار وصله‌های اصلاحی", "برنامهٔ محتوای آینده", "رویدادهای فصلی", "تحلیل معیارها (Analytics)"]
  };
  const STORE_CHECK = {
    steam: ["ساخت حساب Steamworks", "پرداخت هزینهٔ ۱۰۰ دلاری", "تکمیل صفحهٔ فروشگاه (Capsule, Screenshots)", "ساخت تریلر", "انتخاب برچسب‌ها و دسته‌بندی", "تنظیم قیمت و مناطق", "آپلود Build و تست داخلی", "تعیین تاریخ انتشار", "کمپین Wishlist"],
    play: ["ساخت حساب Google Play Console", "تکمیل فرم Content Rating", "سیاست حفظ حریم خصوصی", "آیکون و اسکرین‌شات‌ها", "آپلود AAB در Internal Testing", "تست بستهٔ Closed Testing (۱۲ تستر، ۱۴ روز)", "تکمیل Data Safety", "انتشار Production"],
    itch: ["ساخت صفحهٔ پروژه", "آپلود فایل‌های اجرایی", "تعیین قیمت یا کمک مالی", "افزودن تصاویر و توضیحات", "انتشار و اشتراک‌گذاری"],
    bazaar: ["ثبت‌نام در توسعه‌دهندگان کافه‌بازار", "آپلود APK", "توضیحات و تصاویر فارسی", "تعیین قیمت ریالی", "بازبینی و انتشار"],
    appstore: ["ساخت حساب Apple Developer", "تکمیل App Store Connect", "اسکرین‌شات‌های همهٔ اندازه‌ها", "تکمیل App Privacy", "ارسال برای بازبینی (Review)", "انتشار"]
  };
  const SEED_HOLIDAYS = [
    { jm: 1, jd: 1, title: "نوروز" }, { jm: 1, jd: 2, title: "نوروز" }, { jm: 1, jd: 3, title: "نوروز" }, { jm: 1, jd: 4, title: "نوروز" },
    { jm: 1, jd: 12, title: "روز جمهوری اسلامی" }, { jm: 1, jd: 13, title: "سیزده‌بدر" },
    { jm: 3, jd: 14, title: "رحلت امام خمینی" }, { jm: 3, jd: 15, title: "قیام ۱۵ خرداد" },
    { jm: 11, jd: 22, title: "پیروزی انقلاب" }, { jm: 12, jd: 29, title: "ملی شدن صنعت نفت" }
  ];

  function defaults() {
    return {
      v: 1,
      meta: { app: "کاریار", created: K.nowISO(), updated: K.nowISO(), rev: 0 },
      profile: {
        name: "", title: "طراح گرافیک، طراح کاراکتر و معلم", email: "", phone: "",
        brand: "", city: "", website: "", hourlyRate: 0, bio: ""
      },
      settings: {
        theme: "light", lockMinutes: 15, currency: "تومان", weekStart: 6, showHolidays: true,
        workStart: "09:00", workEnd: "18:00", pomW: 25, pomS: 5, pomL: 15, pomRounds: 4,
        sound: true, autoSnap: true, snapKeep: 8, deadlineWarn: 3, tz: ["Asia/Tehran", "Europe/London", "America/New_York", "Asia/Tokyo", "Asia/Dubai"],
        dashOrder: ["kpi", "today", "deadlines", "clocks", "pipeline", "calendar", "revenue", "activity"]
      },
      counters: {},
      stages: STAGES.slice(),
      categories: CATS.slice(),
      holidays: SEED_HOLIDAYS.map((h, i) => ({ id: "h" + i, jm: h.jm, jd: h.jd, title: h.title, kind: "solar" })),
      projects: [], tasks: [], subtasks: [], contacts: [], companies: [], interactions: [], deals: [],
      invoices: [], transactions: [], timeLogs: [], classes: [], students: [], attendance: [],
      assets: [], licenses: [], notes: [], snippets: [], events: [], campaigns: [],
      games: [], features: [], bugs: [], sprints: [], playtests: [], builds: [], gameAssets: [], storeChecks: [], designDocs: [],
      subs: [], courses: [], books: [], studyLogs: [], installments: [], recurring: [], budgets: [],
      venues: [], payments: [], services: [], jobs: [], campItems: [],
      focus: [], inbox: [], activity: [], tags: [],
      journal: [], quotes: [], ideas: [],
      __trash: []
    };
  }

  /* ------------------------------ seed data ----------------------------- */
  function seed(d) {
    const t = K.today(), add = K.addDays;
    const cat = (id) => id;
    d.companies = [
      { id: "co1", name: "استودیو رها", field: "بازی‌سازی", phone: "۰۲۱-۸۸۷۷۶۶۵۵", site: "raha.studio", note: "سازندهٔ بازی موبایل" },
      { id: "co2", name: "آژانس تبلیغاتی ایده", field: "تبلیغات", phone: "۰۲۱-۲۲۳۳۴۴۵۵", site: "", note: "کمپین‌های برند" }
    ];
    d.contacts = [
      { id: "p1", name: "سارا محمدی", companyId: "co1", role: "مدیر محصول", phone: "۰۹۱۲۳۴۵۶۷۸۹", email: "sara@raha.studio", tags: ["مشتری", "بازی"], note: "", createdAt: K.nowISO() },
      { id: "p2", name: "رضا کریمی", companyId: "co2", role: "مدیر خلاقیت", phone: "۰۹۳۵۵۵۵۴۴۳۳", email: "reza@idea.agency", tags: ["مشتری", "تبلیغات"], note: "", createdAt: K.nowISO() },
      { id: "p3", name: "علی رضایی", companyId: "", role: "دانشجو", phone: "۰۹۱۲۰۰۰۰۰۰۰", email: "", tags: ["شاگرد"], note: "کلاس طراحی کاراکتر", createdAt: K.nowISO() }
    ];
    d.projects = [
      {
        id: "pr1", title: "طراحی کاراکترهای بازی «رها»", category: "c_char", stage: "s5", clientId: "p1", companyId: "co1",
        price: 42000000, paid: 15000000, start: K.fmtG(add(t, -18)), deadline: K.fmtG(add(t, 9)), priority: "high",
        progress: 55, tags: ["کاراکتر", "بازی", "فوری"], desc: "طراحی ۶ کاراکتر اصلی + شیت چرخشی و حالت‌های احساسی.",
        checklist: [
          { id: "k1", t: "اسکچ اولیه ۶ کاراکتر", done: true }, { id: "k2", t: "تأیید مشتری روی سیلوئت‌ها", done: true },
          { id: "k3", t: "لاین‌آرت نهایی", done: false }, { id: "k4", t: "رنگ‌آمیزی و نورپردازی", done: false },
          { id: "k5", t: "شیت چرخشی ۳۶۰ درجه", done: false }
        ],
        links: [{ t: "برد مرجع", u: "https://www.pinterest.com/" }], createdAt: K.nowISO(), updatedAt: K.nowISO()
      },
      {
        id: "pr2", title: "هویت بصری برند «ایده»", category: "c_graphic", stage: "s6", clientId: "p2", companyId: "co2",
        price: 28000000, paid: 28000000, start: K.fmtG(add(t, -40)), deadline: K.fmtG(add(t, 2)), priority: "med",
        progress: 85, tags: ["لوگو", "برندینگ"], desc: "لوگو، ست اداری، راهنمای برند ۲۴ صفحه‌ای.",
        checklist: [{ id: "k6", t: "لوگو نهایی", done: true }, { id: "k7", t: "ست اداری", done: true }, { id: "k8", t: "راهنمای برند", done: false }],
        links: [], createdAt: K.nowISO(), updatedAt: K.nowISO()
      },
      {
        id: "pr3", title: "سایت فروشگاهی وردپرس + المنتور", category: "c_web", stage: "s5", clientId: "p2", companyId: "co2",
        price: 55000000, paid: 20000000, start: K.fmtG(add(t, -6)), deadline: K.fmtG(add(t, 21)), priority: "high",
        progress: 30, tags: ["وردپرس", "فروشگاه"], desc: "طراحی رابط، پیاده‌سازی المنتور، سئو فنی، آموزش تحویل.",
        checklist: [{ id: "k9", t: "طراحی UI در فیگما", done: true }, { id: "k10", t: "پیاده‌سازی قالب", done: false }, { id: "k11", t: "افزودن محصولات", done: false }, { id: "k12", t: "سئو فنی", done: false }],
        links: [], createdAt: K.nowISO(), updatedAt: K.nowISO()
      },
      {
        id: "pr4", title: "بازی موبایل «سفری در نور»", category: "c_game", stage: "s4", clientId: "", companyId: "",
        price: 0, paid: 0, start: K.fmtG(add(t, -25)), deadline: K.fmtG(add(t, 120)), priority: "high",
        progress: 12, tags: ["بازی شخصی", "اندروید"], desc: "پروژهٔ شخصی: بازی پلتفرمر دوبعدی با تم ایرانی.",
        checklist: [], links: [], createdAt: K.nowISO(), updatedAt: K.nowISO()
      }
    ];
    d.games = [{
      id: "gm1", title: "سفری در نور", engine: "Godot", genre: "پلتفرمر دوبعدی", platforms: ["Android", "Windows"],
      stage: "g2", projectId: "pr4", start: K.fmtG(add(t, -25)), target: K.fmtG(add(t, 120)), progress: 12,
      pitch: "سفری شاعرانه در ایران باستان؛ بازیکن نور را به شهر بازمی‌گرداند.",
      audience: "بازیکنان ۱۲ تا ۳۵ سال، علاقه‌مند به هنر و داستان", monetization: "پرداخت یک‌باره + نسخهٔ ویژه",
      team: "تنها (طراحی، هنر، برنامه‌نویسی)", budget: 0, tags: ["شخصی", "دوبعدی"],
      checklist: (GAME_STAGE_TASKS.g2 || []).map((x, i) => ({ id: "gk" + i, t: x, done: false })),
      createdAt: K.nowISO()
    }];
    d.tasks = [
      { id: "t1", title: "ارسال اسکچ نهایی کاراکترها به سارا", projectId: "pr1", cat: "c_char", due: K.fmtG(t), prio: "high", done: false, group: "امروز", tags: ["کاراکتر"], est: 2, spent: 0, createdAt: K.nowISO() },
      { id: "t2", title: "جلسهٔ بازبینی راهنمای برند", projectId: "pr2", cat: "c_graphic", due: K.fmtG(add(t, 1)), prio: "med", done: false, group: "این هفته", tags: ["جلسه"], est: 1, spent: 0, createdAt: K.nowISO() },
      { id: "t3", title: "آماده‌سازی اسلاید کلاس طراحی کاراکتر", projectId: "", cat: "c_teach", due: K.fmtG(add(t, 2)), prio: "med", done: false, group: "این هفته", tags: ["تدریس"], est: 3, spent: 1, createdAt: K.nowISO() },
      { id: "t4", title: "خرید دامنه برای سایت مشتری", projectId: "pr3", cat: "c_web", due: K.fmtG(add(t, -1)), prio: "high", done: false, group: "عقب‌افتاده", tags: ["وردپرس"], est: 0.5, spent: 0, createdAt: K.nowISO() },
      { id: "t5", title: "بهینه‌سازی سرعت سایت", projectId: "pr3", cat: "c_web", due: K.fmtG(add(t, 5)), prio: "low", done: false, group: "بعداً", tags: [], est: 3, spent: 0, createdAt: K.nowISO() },
      { id: "t6", title: "طراحی بنر کمپین پاییز", projectId: "", cat: "c_ads", due: K.fmtG(add(t, -3)), prio: "med", done: true, group: "", tags: ["بنر"], est: 2, spent: 2.5, doneAt: K.nowISO(), createdAt: K.nowISO() }
    ];
    d.subtasks = [
      { id: "st1", taskId: "t1", t: "خروجی PNG با پس‌زمینهٔ شفاف", done: true },
      { id: "st2", taskId: "t1", t: "آپلود روی درایو مشترک", done: false },
      { id: "st3", taskId: "t3", t: "نمونهٔ کار ۵ هنرمند", done: false }
    ];
    d.deals = [
      { id: "dl1", title: "پروژهٔ انیمیشن تبلیغاتی", contactId: "p2", companyId: "co2", value: 35000000, stage: "پیشنهاد ارسال شد", prob: 60, next: K.fmtG(add(t, 3)), note: "منتظر پاسخ مدیرعامل", createdAt: K.nowISO() },
      { id: "dl2", title: "طراحی UI بازی موبایل", contactId: "p1", companyId: "co1", value: 60000000, stage: "مذاکره", prob: 35, next: K.fmtG(add(t, 7)), note: "", createdAt: K.nowISO() }
    ];
    d.interactions = [
      { id: "in1", contactId: "p1", kind: "جلسه", at: K.fmtG(add(t, -2)) + "T10:30", note: "دربارهٔ سبک بصری کاراکترها صحبت شد. رنگ‌بندی گرم تأیید شد." },
      { id: "in2", contactId: "p2", kind: "تماس", at: K.fmtG(add(t, -5)) + "T16:00", note: "پیگیری تحویل راهنمای برند." }
    ];
    d.invoices = [
      { id: "iv1", no: "1405-001", projectId: "pr1", contactId: "p1", date: K.fmtG(add(t, -20)), due: K.fmtG(add(t, -6)), status: "partial", items: [{ t: "طراحی کاراکتر — مرحلهٔ اول", q: 1, p: 20000000 }], tax: 0, discount: 0, paid: 15000000, note: "۳۰٪ پیش‌پرداخت دریافت شد؛ مانده پس از تحویل لاین‌آرت" },
      { id: "iv2", no: "1405-002", projectId: "pr2", contactId: "p2", date: K.fmtG(add(t, -35)), due: K.fmtG(add(t, -5)), status: "paid", items: [{ t: "هویت بصری کامل", q: 1, p: 28000000 }], tax: 0, discount: 0, paid: 28000000, note: "" },
      { id: "iv3", no: "1405-003", projectId: "pr3", contactId: "p2", date: K.fmtG(add(t, -4)), due: K.fmtG(add(t, 10)), status: "unpaid", items: [{ t: "طراحی رابط سایت — فاز اول", q: 1, p: 18000000 }], tax: 0, discount: 0, paid: 0, note: "سررسید ۱۰ روز دیگر" }
    ];
    d.transactions = [
      { id: "tx1", kind: "in", amount: 15000000, date: K.fmtG(add(t, -6)), cat: "c_char", projectId: "pr1", desc: "پیش‌پرداخت پروژهٔ کاراکتر", method: "کارت" },
      { id: "tx2", kind: "in", amount: 28000000, date: K.fmtG(add(t, -5)), cat: "c_graphic", projectId: "pr2", desc: "تسویهٔ هویت بصری", method: "کارت" },
      { id: "tx3", kind: "out", amount: 4200000, date: K.fmtG(add(t, -9)), cat: "c_game", bcat: "نرم‌افزار", projectId: "", desc: "خرید دارایی و صدا برای بازی", method: "کارت" },
      { id: "tx4", kind: "out", amount: 1800000, date: K.fmtG(add(t, -3)), cat: "c_web", bcat: "نرم‌افزار", projectId: "pr3", desc: "هزینهٔ هاست و دامنه", method: "کارت" },
      { id: "tx5", kind: "out", amount: 1150000, date: K.fmtG(add(t, -12)), cat: "", bcat: "نرم‌افزار", projectId: "", desc: "اشتراک Adobe Creative Cloud", method: "کارت" },
      { id: "tx6", kind: "out", amount: 18000000, date: K.fmtG(add(t, -8)), cat: "", bcat: "اجاره", projectId: "", desc: "اجارهٔ محل کار", method: "انتقال بانکی" },
      { id: "tx7", kind: "out", amount: 850000, date: K.fmtG(add(t, -2)), cat: "", bcat: "قبوض", projectId: "", desc: "اینترنت پرسرعت", method: "درگاه آنلاین" },
      { id: "tx8", kind: "out", amount: 1166667, date: K.fmtG(add(t, -40)), cat: "c_teach", bcat: "آموزش", projectId: "", desc: "شهریهٔ دورهٔ طراحی کاراکتر", method: "کارت" }
    ];

    /* ---- six months of history so charts look realistic from day one ---- */
    const base = K.toJ(t);
    const jDate = function (offset, day) {
      let jm = base.jm + offset, jy = base.jy;
      while (jm < 1) { jm += 12; jy--; }
      while (jm > 12) { jm -= 12; jy++; }
      return K.fmtG(K.toG(jy, jm, Math.min(day, K.jMonthLen(jy, jm))));
    };
    const history = [
      { o: -1, inc: 38000000, iDesc: "پروژهٔ بستهٔ گرافیک فروشگاه", iCat: "c_graphic", out: [["اجاره", 18000000], ["نرم‌افزار", 2400000], ["قبوض", 1900000], ["شخصی", 4200000]] },
      { o: -2, inc: 26500000, iDesc: "طراحی رابط اپلیکیشن", iCat: "c_web", out: [["اجاره", 18000000], ["نرم‌افزار", 2100000], ["تبلیغات و بازاریابی", 3500000]] },
      { o: -3, inc: 52000000, iDesc: "پروژهٔ کمپین تبلیغاتی", iCat: "c_ads", out: [["اجاره", 18000000], ["تجهیزات", 6500000], ["نرم‌افزار", 2400000], ["قبوض", 2100000]] },
      { o: -4, inc: 21500000, iDesc: "تدریس و کارگاه طراحی", iCat: "c_teach", out: [["اجاره", 18000000], ["نرم‌افزار", 2400000], ["آموزش", 1800000]] },
      { o: -5, inc: 44000000, iDesc: "طراحی کاراکتر پروژهٔ سفارشی", iCat: "c_char", out: [["اجاره", 18000000], ["نرم‌افزار", 2600000], ["قبوض", 2300000], ["شخصی", 3800000]] },
      { o: -6, inc: 31000000, iDesc: "پیاده‌سازی سایت شرکتی", iCat: "c_web", out: [["اجاره", 18000000], ["نرم‌افزار", 2200000], ["تبلیغات و بازاریابی", 2800000]] }
    ];
    history.forEach((h, hi) => {
      d.transactions.push({ id: "txh" + hi + "a", kind: "in", amount: h.inc, date: jDate(h.o, 16), cat: h.iCat, projectId: "", desc: h.iDesc, method: "کارت" });
      h.out.forEach((o2, oi) => {
        d.transactions.push({ id: "txh" + hi + "b" + oi, kind: "out", amount: o2[1], date: jDate(h.o, 5 + oi), cat: "", bcat: o2[0], projectId: "", desc: o2[0] + " — هزینهٔ ماهانه", method: o2[0] === "اجاره" ? "انتقال بانکی" : "کارت" });
      });
    });
    d.timeLogs = [
      { id: "tl1", projectId: "pr1", taskId: "t1", start: add(t, -1).toISOString(), end: new Date(add(t, -1).getTime() + 9000000).toISOString(), mins: 150, note: "لاین‌آرت کاراکتر ۳ و ۴" },
      { id: "tl2", projectId: "pr3", taskId: "", start: add(t, -2).toISOString(), end: new Date(add(t, -2).getTime() + 7200000).toISOString(), mins: 120, note: "طراحی هدر و منو" },
      { id: "tl3", projectId: "pr1", taskId: "", start: add(t, -4).toISOString(), end: new Date(add(t, -4).getTime() + 5400000).toISOString(), mins: 90, note: "بازبینی مشتری" }
    ];
    d.classes = [
      { id: "cl1", title: "طراحی کاراکتر — مقدماتی", weekday: 1, time: "17:00", dur: 90, venueId: "v2", place: "آنلاین", price: 2500000, students: ["s1", "s2"], color: "#db2777", note: "۱۲ جلسه" },
      { id: "cl2", title: "نرم‌افزار فتوشاپ — کارگاه", weekday: 3, time: "18:30", dur: 120, venueId: "v3", place: "آموزشگاه", price: 3000000, students: ["s1"], color: "#8b5cf6", note: "" },
      { id: "cl3", title: "مبانی گرافیک — دبیرستان", weekday: 0, time: "10:00", dur: 90, venueId: "v1", place: "دبیرستان نمونه", price: 0, students: [], color: "#0b8ce8", note: "ساعتی — قرارداد مدرسه" }
    ];
    d.venues = [
      { id: "v1", name: "دبیرستان نمونهٔ شهید بهشتی", kind: "مدرسه", address: "خیابان آزادی، پلاک ۱۲۰", contact: "آقای موسوی (معاون)", phone: "۰۲۱-۶۶۵۵۴۴۳۳", rate: 450000, rateKind: "ساعتی", note: "کلاس‌های فوق‌برنامه هفتگی" },
      { id: "v2", name: "آنلاین (اسکای‌روم)", kind: "آنلاین", address: "", contact: "—", phone: "", rate: 0, rateKind: "—", note: "جلسات از راه دور" },
      { id: "v3", name: "آموزشگاه هنر و رسانه", kind: "آموزشگاه", address: "میدان ولیعصر، طبقهٔ سوم", contact: "خانم رستمی", phone: "۰۲۱-۸۸۹۹۷۷۶۶", rate: 35, rateKind: "درصدی", note: "۳۵٪ سهم آموزشگاه" },
      { id: "v4", name: "هنرستان کاردانش پویا", kind: "مدرسه", address: "بلوار کشاورز، پلاک ۴۵", contact: "خانم اکبری", phone: "۰۲۱-۷۷۸۸۹۹۰۰", rate: 500000, rateKind: "ساعتی", note: "ترم دوم شروع نشده" }
    ];
    d.students = [
      { id: "s1", name: "علی رضایی", contactId: "p3", classId: "cl1", phone: "۰۹۱۲۰۰۰۰۰۰۰", fee: 2500000, paid: 1250000, start: K.fmtG(add(t, -30)), note: "" },
      { id: "s2", name: "مینا احمدی", classId: "cl1", phone: "۰۹۱۲۰۰۰۰۰۰۱", fee: 2500000, paid: 2500000, start: K.fmtG(add(t, -28)), note: "" },
      { id: "s3", name: "سارا نوری", classId: "cl2", phone: "۰۹۱۲۰۰۰۰۰۰۲", fee: 3000000, paid: 1500000, start: K.fmtG(add(t, -20)), note: "قسطی — ۲ پرداخت" }
    ];
    d.payments = [
      { id: "pay1", studentId: "s1", classId: "cl1", amount: 1250000, date: K.fmtG(add(t, -30)), method: "کارت", note: "پیش‌پرداخت" },
      { id: "pay2", studentId: "s2", classId: "cl1", amount: 2500000, date: K.fmtG(add(t, -28)), method: "کارت", note: "تسویهٔ کامل" },
      { id: "pay3", studentId: "s3", classId: "cl2", amount: 1500000, date: K.fmtG(add(t, -20)), method: "نقدی", note: "قسط اول" }
    ];
    d.attendance = [
      { id: "at1", classId: "cl1", date: K.fmtG(add(t, -7)), present: ["s1", "s2"], note: "جلسهٔ ۳" },
      { id: "at2", classId: "cl1", date: K.fmtG(add(t, -14)), present: ["s1"], note: "جلسهٔ ۲" },
      { id: "at3", classId: "cl2", date: K.fmtG(add(t, -10)), present: ["s1"], note: "" }
    ];

    /* ---- service catalog for an internet cafe + computer services shop ---- */
    d.services = [
      { id: "sv1", name: "ثبت‌نام آزمون‌های سراسری", cat: "ثبت‌نام و خدمات دولتی", price: 150000, mins: 20, active: true, note: "کنکور، ارشد، استخدامی" },
      { id: "sv2", name: "ثبت‌نام سهام عدالت / یارانه", cat: "ثبت‌نام و خدمات دولتی", price: 80000, mins: 15, active: true, note: "" },
      { id: "sv3", name: "خدمات پلیس +۱۰ و نوبت‌دهی", cat: "ثبت‌نام و خدمات دولتی", price: 120000, mins: 25, active: true, note: "" },
      { id: "sv4", name: "ثبت‌نام کارت سوخت / مدارک خودرو", cat: "ثبت‌نام و خدمات دولتی", price: 100000, mins: 20, active: true, note: "" },
      { id: "sv5", name: "چاپ و پرینت (هر برگ)", cat: "چاپ و اسکن", price: 5000, mins: 2, active: true, note: "رنگی ۱۵٬۰۰۰" },
      { id: "sv6", name: "اسکن و کپی مدارک", cat: "چاپ و اسکن", price: 10000, mins: 5, active: true, note: "" },
      { id: "sv7", name: "لمینت و صحافی", cat: "چاپ و اسکن", price: 40000, mins: 10, active: true, note: "" },
      { id: "sv8", name: "عکس پرسنلی و پاسپورتی", cat: "چاپ و اسکن", price: 90000, mins: 15, active: true, note: "۶ قطعه" },
      { id: "sv9", name: "نصب ویندوز و درایور", cat: "خدمات کامپیوتری", price: 450000, mins: 90, active: true, note: "با نرم‌افزارهای پایه" },
      { id: "sv10", name: "ریکاوری اطلاعات", cat: "خدمات کامپیوتری", price: 800000, mins: 120, active: true, note: "هارد و فلش" },
      { id: "sv11", name: "ویروس‌کشی و بهینه‌سازی", cat: "خدمات کامپیوتری", price: 300000, mins: 60, active: true, note: "" },
      { id: "sv12", name: "ارتقای رم / تعویض هارد", cat: "خدمات کامپیوتری", price: 250000, mins: 45, active: true, note: "اجرت، بدون قطعه" },
      { id: "sv13", name: "نصب پرینتر و شبکه", cat: "خدمات کامپیوتری", price: 350000, mins: 60, active: true, note: "" },
      { id: "sv14", name: "تایپ و صفحه‌آرایی", cat: "تایپ و اداری", price: 60000, mins: 30, active: true, note: "هر صفحه" },
      { id: "sv15", name: "تنظیم قرارداد و فرم اداری", cat: "تایپ و اداری", price: 150000, mins: 30, active: true, note: "" },
      { id: "sv16", name: "طراحی کارت ویزیت", cat: "طراحی و چاپ", price: 900000, mins: 120, active: true, note: "" },
      { id: "sv17", name: "طراحی تراکت و بنر", cat: "طراحی و چاپ", price: 1200000, mins: 150, active: true, note: "" },
      { id: "sv18", name: "پشتیبانی ماهانهٔ سیستم", cat: "خدمات کامپیوتری", price: 1500000, mins: 0, active: true, note: "قرارداد ماهانه" }
    ];
    d.jobs = [
      {
        id: "jb1", no: "1405-001", title: "نصب ویندوز + آفیس", contactId: "p3", customer: "علی رضایی", phone: "۰۹۱۲۰۰۰۰۰۰۰",
        items: [{ sid: "sv9", name: "نصب ویندوز و درایور", qty: 1, price: 450000 }, { sid: "sv11", name: "ویروس‌کشی و بهینه‌سازی", qty: 1, price: 300000 }],
        device: "لپ‌تاپ ایسوس VivoBook", serial: "SN-8842", issue: "سیستم بالا نمی‌آید، سرعت بسیار کم",
        status: "ready", priority: "high", received: K.fmtG(add(t, -2)), due: K.fmtG(t), delivered: "",
        total: 750000, paid: 0, warranty: K.fmtG(add(t, 28)), techNote: "هارد سالم است؛ رم به ۸ گیگ ارتقا داده شد", createdAt: K.nowISO()
      },
      {
        id: "jb2", no: "1405-002", title: "ثبت‌نام کنکور", contactId: "", customer: "خانم کریمی", phone: "۰۹۳۵۰۰۰۰۰۰۰",
        items: [{ sid: "sv1", name: "ثبت‌نام آزمون‌های سراسری", qty: 1, price: 150000 }],
        device: "", serial: "", issue: "مدارک را آورده، عکس اسکن شده لازم است",
        status: "delivered", priority: "med", received: K.fmtG(add(t, -1)), due: K.fmtG(add(t, -1)), delivered: K.fmtG(add(t, -1)),
        total: 150000, paid: 150000, warranty: "", techNote: "کد پیگیری به مشتری تحویل شد", createdAt: K.nowISO()
      },
      {
        id: "jb3", no: "1405-003", title: "ریکاوری اطلاعات فلش", contactId: "", customer: "آقای صادقی", phone: "۰۹۱۲۰۰۰۰۰۰۵",
        items: [{ sid: "sv10", name: "ریکاوری اطلاعات", qty: 1, price: 800000 }],
        device: "فلش SanDisk 32GB", serial: "", issue: "فایل‌ها پاک شده، نیاز فوری",
        status: "progress", priority: "high", received: K.fmtG(t), due: K.fmtG(add(t, 2)), delivered: "",
        total: 800000, paid: 400000, warranty: "", techNote: "در حال اسکن با نرم‌افزار بازیابی", createdAt: K.nowISO()
      },
      {
        id: "jb4", no: "1405-004", title: "چاپ و صحافی پایان‌نامه", contactId: "", customer: "خانم مرادی", phone: "۰۹۱۲۰۰۰۰۰۰۷",
        items: [{ sid: "sv5", name: "چاپ و پرینت (هر برگ)", qty: 120, price: 5000 }, { sid: "sv7", name: "لمینت و صحافی", qty: 1, price: 40000 }],
        device: "", serial: "", issue: "چاپ رنگی جلد + صحافی فنر",
        status: "received", priority: "med", received: K.fmtG(t), due: K.fmtG(add(t, 1)), delivered: "",
        total: 640000, paid: 0, warranty: "", techNote: "", createdAt: K.nowISO()
      }
    ];
    d.tags = ["کاراکتر", "بازی", "وردپرس", "بنر", "لوگو", "جلسه", "تدریس", "فوری", "ایده", "چک‌لیست"];
    d.licenses = [
      { id: "lc1", name: "Adobe Creative Cloud", vendor: "Adobe", key: "XXXX-XXXX-XXXX", seats: 1, start: K.fmtG(add(t, -200)), end: K.fmtG(add(t, 22)), price: 12000000, autoRenew: true, note: "سالانه" },
      { id: "lc2", name: "قالب المنتور Pro", vendor: "Elementor", key: "", seats: 1, start: K.fmtG(add(t, -300)), end: K.fmtG(add(t, 5)), price: 4500000, autoRenew: false, note: "روی ۳ سایت" },
      { id: "lc3", name: "پلاگین ACF Pro", vendor: "WP Engine", key: "", seats: 1, start: K.fmtG(add(t, -100)), end: K.fmtG(add(t, 260)), price: 3200000, autoRenew: true, note: "" }
    ];
    d.assets = [
      { id: "as1", name: "فونت وزیرمتن", kind: "فونت", path: "", license: "SIL OFL", note: "آزاد برای استفادهٔ تجاری" },
      { id: "as2", name: "پکیج بافت دست‌ساز", kind: "بافت", path: "", license: "شخصی", note: "۴۰ بافت ۴K" },
      { id: "as3", name: "اسپرایت‌شیت شخصیت‌ها", kind: "اسپرایت", path: "", license: "پروژهٔ رها", note: "" }
    ];
    d.events = [
      { id: "ev1", title: "جلسهٔ بازبینی با استودیو رها", date: K.fmtG(add(t, 1)), time: "11:00", kind: "meeting", projectId: "pr1", note: "آنلاین" },
      { id: "ev2", title: "مهلت تحویل راهنمای برند", date: K.fmtG(add(t, 2)), time: "18:00", kind: "deadline", projectId: "pr2", note: "" },
      { id: "ev3", title: "کلاس طراحی کاراکتر", date: K.fmtG(add(t, 2)), time: "17:00", kind: "class", projectId: "", note: "جلسهٔ ۵" }
    ];
    d.notes = [
      { id: "nt1", title: "چک‌لیست تحویل پروژهٔ گرافیک", body: "۱. خروجی PNG و PSD\n۲. نسخهٔ کم‌حجم برای وب\n۳. فایل فونت و لایسنس\n۴. راهنمای استفاده", tags: ["چک‌لیست"], pinned: true, createdAt: K.nowISO() },
      { id: "nt2", title: "ایده‌های کاراکتر", body: "• کاراکتر بر اساس نگارگری ایرانی\n• موجود افسانه‌ای با الهام از سیمرغ\n• رنگ‌بندی بر پایهٔ مینیاتور", tags: ["ایده", "کاراکتر"], pinned: false, createdAt: K.nowISO() }
    ];
    d.snippets = [
      { id: "sp1", title: "CSS ریست پایه", lang: "css", body: "*,*::before,*::after{box-sizing:border-box}\nbody{margin:0;font-family:system-ui}", tags: ["وب"] },
      { id: "sp2", title: "چیدمان فلکس مرکز", lang: "css", body: ".c{display:flex;align-items:center;justify-content:center}", tags: ["وب"] }
    ];
    d.campaigns = [
      {
        id: "cp1", title: "کمپین پاییز — شبکه‌های اجتماعی", cat: "c_ads", clientId: "p2", projectId: "",
        start: K.fmtG(add(t, -5)), end: K.fmtG(add(t, 20)), budget: 12000000, spend: 3000000, status: "active",
        channels: ["اینستاگرام", "تلگرام"], note: "۱۲ پست + ۴ ریلز",
        goal: "افزایش آگاهی از برند و جذب سرنخ فروش",
        audience: "صاحبان کسب‌وکار کوچک، ۲۵ تا ۴۵ سال، تهران و شهرهای بزرگ",
        message: "برند شما deserves یک هویت حرفه‌ای",
        offer: "۲۰٪ تخفیف روی بستهٔ هویت بصری تا پایان آبان",
        cta: "برای مشاورهٔ رایگان پیام بدهید",
        kpi: { impressions: 250000, clicks: 6000, leads: 120, sales: 8 },
        actual: { impressions: 84000, clicks: 2100, leads: 31, sales: 2 },
        alloc: { "اینستاگرام": 7000000, "تلگرام": 3000000, "گوگل ادز": 2000000 }
      }
    ];
    d.campItems = [
      { id: "ci1", campaignId: "cp1", date: K.fmtG(add(t, -5)), channel: "اینستاگرام", format: "پست", title: "معرفی خدمات و نمونه‌کار", status: "published", owner: "", link: "", note: "" },
      { id: "ci2", campaignId: "cp1", date: K.fmtG(add(t, -2)), channel: "اینستاگرام", format: "ریلز", title: "قبل و بعد طراحی لوگو", status: "published", owner: "", link: "", note: "بازخورد خوب" },
      { id: "ci3", campaignId: "cp1", date: K.fmtG(add(t, 1)), channel: "تلگرام", format: "پست", title: "معرفی بستهٔ هویت بصری", status: "inprogress", owner: "", link: "", note: "" },
      { id: "ci4", campaignId: "cp1", date: K.fmtG(add(t, 3)), channel: "اینستاگرام", format: "استوری", title: "نظرسنجی: کدام لوگو؟", status: "todo", owner: "", link: "", note: "" },
      { id: "ci5", campaignId: "cp1", date: K.fmtG(add(t, 6)), channel: "گوگل ادز", format: "تبلیغ متنی", title: "کمپین جست‌وجوی «طراحی لوگو»", status: "todo", owner: "", link: "", note: "" },
      { id: "ci6", campaignId: "cp1", date: K.fmtG(add(t, 9)), channel: "اینستاگرام", format: "ریلز", title: "پشت صحنهٔ طراحی کاراکتر", status: "backlog", owner: "", link: "", note: "" },
      { id: "ci7", campaignId: "cp1", date: K.fmtG(add(t, 14)), channel: "تلگرام", format: "پست", title: "یادآوری پایان تخفیف", status: "backlog", owner: "", link: "", note: "" }
    ];
    d.features = [
      { id: "ft1", gameId: "gm1", title: "سیستم پرش و دوبل‌جامپ", prio: "must", points: 5, status: "inprogress", note: "" },
      { id: "ft2", gameId: "gm1", title: "منوی اصلی و تنظیمات", prio: "should", points: 3, status: "todo", note: "" },
      { id: "ft3", gameId: "gm1", title: "ذخیرهٔ خودکار پیشرفت", prio: "must", points: 3, status: "todo", note: "" },
      { id: "ft4", gameId: "gm1", title: "دستاوردها", prio: "could", points: 8, status: "backlog", note: "" }
    ];
    d.bugs = [
      { id: "bg1", gameId: "gm1", title: "شخصیت از لبهٔ سکو رد می‌شود", sev: "high", repro: "پرش روی سکوی باریک", status: "open", note: "" },
      { id: "bg2", gameId: "gm1", title: "صدا پس از توقف بازی قطع نمی‌شود", sev: "low", repro: "Pause در حین موسیقی", status: "open", note: "" }
    ];
    d.builds = [
      { id: "bd1", gameId: "gm1", ver: "0.1.0", platform: "Windows", date: K.fmtG(add(t, -12)), size: "48MB", note: "نمونهٔ اولیهٔ حلقهٔ گیم‌پلی" }
    ];
    d.playtests = [
      { id: "pt1", gameId: "gm1", date: K.fmtG(add(t, -10)), players: 4, good: "کنترل‌ها روان بود؛ حس پرش خوب.", bad: "سختی مرحلهٔ دوم زیاد بود.", action: "کاهش تعداد دشمن در مرحلهٔ ۲" }
    ];
    d.designDocs = [
      { id: "dd1", gameId: "gm1", title: "سند طراحی بازی (GDD) — ساختار", body: "# ۱. خلاصهٔ اجرایی\n# ۲. ژانر و پلتفرم\n# ۳. حلقهٔ اصلی گیم‌پلی\n# ۴. مکانیک‌ها\n# ۵. داستان و شخصیت‌ها\n# ۶. هنر و سبک بصری\n# ۷. صدا و موسیقی\n# ۸. رابط کاربری\n# ۹. اقتصاد و پیشرفت\n# ۱۰. مشخصات فنی\n# ۱۱. زمان‌بندی و منابع\n# ۱۲. ریسک‌ها", tags: ["GDD"], createdAt: K.nowISO() }
    ];
    d.gameAssets = [
      { id: "ga1", gameId: "gm1", name: "کاراکتر اصلی — آریا", kind: "شخصیت", stage: "lineart", progress: 45, frames: 0, note: "طراحی سه‌نما انجام شد" },
      { id: "ga2", gameId: "gm1", name: "اسپرایت دشمن — سایه", kind: "شخصیت", stage: "sketch", progress: 15, frames: 0, note: "" },
      { id: "ga3", gameId: "gm1", name: "مجموعهٔ تایل زمین", kind: "محیط", stage: "final", progress: 100, frames: 0, note: "۳۲ تایل" },
      { id: "ga4", gameId: "gm1", name: "موسیقی منوی اصلی", kind: "صدا", stage: "concept", progress: 0, frames: 0, note: "" }
    ];
    d.tags = ["کاراکتر", "بازی", "وردپرس", "بنر", "لوگو", "جلسه", "تدریس", "فوری", "ایده", "چک‌لیست"];

    /* ---- subscriptions ---- */
    d.subs = [
      { id: "sb1", name: "Adobe Creative Cloud", provider: "Adobe", cat: "نرم‌افزار", cycle: "monthly", price: 1150000, start: K.fmtG(add(t, -400)), next: K.fmtG(add(t, 12)), auto: true, method: "کارت", account: "sina@example.com", status: "active", remind: 5, note: "فتوشاپ، ایلاستریتور، پریمیر" },
      { id: "sb2", name: "ChatGPT Plus", provider: "OpenAI", cat: "ابزار هوش مصنوعی", cycle: "monthly", price: 950000, start: K.fmtG(add(t, -200)), next: K.fmtG(add(t, 4)), auto: true, method: "کارت", account: "sina@example.com", status: "active", remind: 3, note: "" },
      { id: "sb3", name: "هاست و دامنهٔ سایت", provider: "ایران‌سرور", cat: "میزبانی", cycle: "yearly", price: 4200000, start: K.fmtG(add(t, -330)), next: K.fmtG(add(t, 35)), auto: false, method: "درگاه آنلاین", account: "", status: "active", remind: 14, note: "۲ سایت روی یک هاست" },
      { id: "sb4", name: "اشتراک موسیقی و صدا", provider: "Epidemic Sound", cat: "سرگرمی", cycle: "yearly", price: 2600000, start: K.fmtG(add(t, -150)), next: K.fmtG(add(t, 210)), auto: false, method: "کارت", account: "", status: "active", remind: 10, note: "برای موسیقی بازی‌ها" }
    ];

    /* ---- learning ---- */
    d.courses = [
      { id: "cs1", title: "طراحی کاراکتر حرفه‌ای", provider: "آموزشگاه آنلاین", cat: "طراحی کاراکتر", hours: 24, done: 15, start: K.fmtG(add(t, -40)), target: K.fmtG(add(t, 25)), price: 3500000, status: "active", rating: 5, skills: "آناتومی، حالت‌های احساسی، شیت چرخشی", link: "", note: "مدرک پایان دوره" },
      { id: "cs2", title: "بازی‌سازی با Godot 4", provider: "Udemy", cat: "بازی‌سازی", hours: 32, done: 6, start: K.fmtG(add(t, -14)), target: K.fmtG(add(t, 60)), price: 1200000, status: "active", rating: 4, skills: "GDScript، فیزیک، انیمیشن دوبعدی", link: "", note: "" },
      { id: "cs3", title: "دیجیتال مارکتینگ و تبلیغات", provider: "یوتیوب", cat: "مارکتینگ", hours: 12, done: 12, start: K.fmtG(add(t, -90)), target: K.fmtG(add(t, -20)), price: 0, status: "done", rating: 4, skills: "کمپین، سئو، تولید محتوا", link: "", note: "" }
    ];
    d.books = [
      { id: "bk1", title: "خاطرات یک بازی‌ساز", author: "—", cat: "بازی‌سازی", pages: 320, current: 145, format: "PDF", start: K.fmtG(add(t, -21)), finish: "", status: "active", rating: 5, takeaways: "تجربه‌های واقعی از تولید بازی مستقل", quote: "" },
      { id: "bk2", title: "اصول طراحی گرافیک", author: "—", cat: "طراحی", pages: 260, current: 260, format: "چاپی", start: K.fmtG(add(t, -120)), finish: K.fmtG(add(t, -60)), status: "done", rating: 5, takeaways: "سلسله‌مراتب بصری، رنگ، تایپوگرافی", quote: "" },
      { id: "bk3", title: "عادت‌های اتمی", author: "جیمز کلیر", cat: "توسعه فردی", pages: 280, current: 88, format: "صوتی", start: K.fmtG(add(t, -12)), finish: "", status: "active", rating: 5, takeaways: "ساختن سیستم به‌جای هدف‌گذاری", quote: "هر روز ۱٪ بهتر" }
    ];
    d.studyLogs = [
      { id: "sl1", refType: "course", refId: "cs1", date: K.fmtG(add(t, -1)), minutes: 75, pages: 0, note: "تمرین حالت‌های احساسی" },
      { id: "sl2", refType: "book", refId: "bk3", date: K.fmtG(add(t, -1)), minutes: 40, pages: 18, note: "" },
      { id: "sl3", refType: "course", refId: "cs2", date: K.fmtG(add(t, -3)), minutes: 110, pages: 0, note: "پیاده‌سازی حرکت بازیکن" }
    ];

    /* ---- installments & recurring ---- */
    d.installments = [
      {
        id: "in_1", title: "خرید لپ‌تاپ کاری", creditor: "فروشگاه رایان", total: 96000000, down: 24000000,
        count: 12, cycle: "monthly", start: K.fmtG(add(t, -90)), cat: "تجهیزات", status: "active", note: "بدون سود",
        paid: [
          { n: 1, due: K.fmtG(add(t, -90)), amount: 6000000, paidAt: K.fmtG(add(t, -90)) },
          { n: 2, due: K.fmtG(add(t, -60)), amount: 6000000, paidAt: K.fmtG(add(t, -60)) },
          { n: 3, due: K.fmtG(add(t, -30)), amount: 6000000, paidAt: K.fmtG(add(t, -30)) }
        ]
      },
      {
        id: "in_2", title: "دورهٔ طراحی کاراکتر (قسطی)", creditor: "آموزشگاه آنلاین", total: 3500000, down: 0,
        count: 3, cycle: "monthly", start: K.fmtG(add(t, -40)), cat: "آموزش", status: "active", note: "",
        paid: [{ n: 1, due: K.fmtG(add(t, -40)), amount: 1166667, paidAt: K.fmtG(add(t, -40)) }]
      }
    ];
    d.recurring = [
      { id: "rc1", title: "اجارهٔ محل کار", amount: 18000000, cycle: "monthly", next: K.fmtG(add(t, 8)), cat: "اجاره", auto: true, method: "انتقال بانکی", note: "" },
      { id: "rc2", title: "اینترنت پرسرعت", amount: 850000, cycle: "monthly", next: K.fmtG(add(t, 3)), cat: "قبوض", auto: false, method: "درگاه آنلاین", note: "" },
      { id: "rc3", title: "قبض برق و گاز", amount: 1200000, cycle: "monthly", next: K.fmtG(add(t, 11)), cat: "قبوض", auto: false, method: "درگاه آنلاین", note: "میانگین" },
      { id: "rc4", title: "بیمهٔ تأمین اجتماعی", amount: 3200000, cycle: "monthly", next: K.fmtG(add(t, 16)), cat: "بیمه", auto: true, method: "انتقال بانکی", note: "" }
    ];
    d.budgets = [
      { id: "bg_1", cat: "نرم‌افزار", amount: 3000000, note: "" },
      { id: "bg_2", cat: "تجهیزات", amount: 8000000, note: "" },
      { id: "bg_3", cat: "تبلیغات و بازاریابی", amount: 5000000, note: "برای کمپین‌ها" },
      { id: "bg_4", cat: "آموزش", amount: 2000000, note: "" },
      { id: "bg_5", cat: "اجاره", amount: 18000000, note: "" },
      { id: "bg_6", cat: "قبوض", amount: 2500000, note: "" },
      { id: "bg_7", cat: "شخصی", amount: 6000000, note: "" }
    ];
    return d;
  }

  /* -------------------------------- state -------------------------------- */
  const S = { dek: null, data: null, unlocked: false, dirty: false, saveTimer: null, lastSave: 0 };

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { K.toast("خطا در دسترسی به حافظهٔ مرورگر: " + e.message, "err"); }
    return null;
  }

  /* فاز ۳ — محدودیت تلاش ورود (rate limit محلی با تأخیر تصاعدی) */
  const AUTH_GUARD = "karyar.auth.guard";
  function guardState() {
    try { const g = JSON.parse(ls(AUTH_GUARD) || "null"); return g && typeof g === "object" ? { fails: Number(g.fails) || 0, until: Number(g.until) || 0 } : { fails: 0, until: 0 }; }
    catch (e) { return { fails: 0, until: 0 }; }
  }
  function guardSave(g) { ls(AUTH_GUARD, JSON.stringify(g)); }
  function guardCheck() {
    const g = guardState();
    const left = Math.ceil((g.until - Date.now()) / 1000);
    if (left > 0) throw new Error("rate-limited:" + left);
  }
  function guardFail() {
    const g = guardState();
    g.fails = (g.fails || 0) + 1;
    if (g.fails >= 5) {
      const step = Math.min(300, 5 * Math.pow(2, g.fails - 5));
      g.until = Date.now() + step * 1000;
    }
    guardSave(g);
  }
  function guardReset() { ls(AUTH_GUARD, null); }

  /* -------------------------------- vault -------------------------------- */
  const store = {
    get data() { return S.data; },
    get unlocked() { return S.unlocked; },
    set data(v) { S.data = v; },
    get lastSave() { return S.lastSave; },

    hasVault() { return !!ls(vaultKey()); },
    vaultKey() { return vaultKey(); },
    dataKey() { return dataKey(); },
    vaultMeta() { try { return JSON.parse(ls(vaultKey())); } catch (e) { return null; } },

    async create(password, opts) {
      opts = opts || {};
      if (!K.crypto.available()) throw new Error("nsubtle");
      const salt = new Uint8Array(16); window.crypto.getRandomValues(salt);
      const kekKey = await K.crypto.kek(password, salt);
      const dek = await K.crypto.newDEK();
      const wrapped = await K.crypto.wrap(kekKey, dek);
      const vault = {
        v: 1, app: "کاریار", created: K.nowISO(), iter: K.crypto.ITER,
        salt: K.crypto.sha ? btoa(String.fromCharCode.apply(null, salt)) : "",
        hint: opts.hint || "", wrap: wrapped, rec: null
      };
      const code = K.crypto.recoveryCode();
      const rsalt = new Uint8Array(16); window.crypto.getRandomValues(rsalt);
      const rkek = await K.crypto.kek(code.replace(/-/g, ""), rsalt);
      vault.rec = { salt: btoa(String.fromCharCode.apply(null, rsalt)), wrap: await K.crypto.wrap(rkek, dek) };
      ls(vaultKey(), JSON.stringify(vault));

      let data = (opts && opts.data) ? Object.assign(defaults(), K.pure.validate.clean(opts.data)) : defaults();
      if (opts.seed !== false && !(opts && opts.data)) seed(data);
      guardReset();
      S.dek = dek; S.data = data; S.unlocked = true;
      await store.save(true);
      return { code: code };
    },

    async unlock(password) {
      guardCheck();
      const vault = store.vaultMeta();
      if (!vault) throw new Error("no-vault");
      const salt = Uint8Array.from(atob(vault.salt), (c) => c.charCodeAt(0));
      const kekKey = await K.crypto.kek(password, salt, vault.iter);
      let dek;
      try { dek = await K.crypto.unwrap(kekKey, vault.wrap); }
      catch (e) { guardFail(); throw new Error("bad-password"); }
      const blob = ls(dataKey());
      let data;
      if (!blob) { data = defaults(); if (K.$("#seed-on-restore")) { } }
      else {
        try { data = await K.crypto.decrypt(dek, JSON.parse(blob)); }
        catch (e) { throw new Error("corrupt"); }
      }
      const base = defaults();
      data = Object.assign(base, K.pure.validate.clean(data));
      guardReset();
      S.dek = dek; S.data = data; S.unlocked = true;
      S.lastSave = Date.now();
      return true;
    },

    async unlockWithRecovery(code) {
      guardCheck();
      const vault = store.vaultMeta();
      if (!vault || !vault.rec) throw new Error("no-recovery");
      const salt = Uint8Array.from(atob(vault.rec.salt), (c) => c.charCodeAt(0));
      const kekKey = await K.crypto.kek(String(code).toUpperCase().replace(/[^A-Z0-9]/g, ""), salt, vault.iter);
      let dek;
      try { dek = await K.crypto.unwrap(kekKey, vault.rec.wrap); } catch (e) { guardFail(); throw new Error("bad-code"); }
      const blob = ls(dataKey());
      const data = blob ? await K.crypto.decrypt(dek, JSON.parse(blob)) : defaults();
      guardReset();
      S.dek = dek; S.data = Object.assign(defaults(), K.pure.validate.clean(data)); S.unlocked = true;
      return true;
    },

    async changePassword(oldPw, newPw) {
      const vault = store.vaultMeta();
      const salt = Uint8Array.from(atob(vault.salt), (c) => c.charCodeAt(0));
      const kekKey = await K.crypto.kek(oldPw, salt, vault.iter);
      await K.crypto.unwrap(kekKey, vault.wrap).catch(() => { throw new Error("bad-password"); });
      const nsalt = new Uint8Array(16); window.crypto.getRandomValues(nsalt);
      const nkek = await K.crypto.kek(newPw, nsalt);
      vault.salt = btoa(String.fromCharCode.apply(null, nsalt));
      vault.iter = K.crypto.ITER;
      vault.wrap = await K.crypto.wrap(nkek, S.dek);
      vault.updated = K.nowISO();
      ls(vaultKey(), JSON.stringify(vault));
      await store.save(true);
    },

    async regenerateRecovery() {
      const vault = store.vaultMeta();
      const code = K.crypto.recoveryCode();
      const rsalt = new Uint8Array(16); window.crypto.getRandomValues(rsalt);
      const rkek = await K.crypto.kek(code.replace(/-/g, ""), rsalt);
      vault.rec = { salt: btoa(String.fromCharCode.apply(null, rsalt)), wrap: await K.crypto.wrap(rkek, S.dek) };
      ls(vaultKey(), JSON.stringify(vault));
      return code;
    },

    lock() { S.dek = null; S.data = null; S.unlocked = false; K.bus.emit("locked"); },

    /* ------------------------------ saving ------------------------------- */
    async save(force) {
      if (!S.unlocked || !S.data || !S.dek) return;
      if (!force && !S.dirty) return;
      S.data.meta.updated = K.nowISO();
      S.data.meta.rev = (S.data.meta.rev || 0) + 1;
      try {
        const blob = await K.crypto.encrypt(S.dek, S.data);
        ls(dataKey(), JSON.stringify(blob));
        S.dirty = false; S.lastSave = Date.now();
        K.bus.emit("saved", S.lastSave);
      } catch (e) {
        K.toast("ذخیره‌سازی ناموفق بود: " + e.message, "err");
      }
    },
    touch() {
      if (!S.unlocked) return;
      S.dirty = true;
      clearTimeout(S.saveTimer);
      S.saveTimer = setTimeout(() => store.save(), 700);
      K.bus.emit("dirty");
    },
    async flush() { clearTimeout(S.saveTimer); await store.save(true); },

    /* ---------------------------- snapshots ------------------------------ */
    async snapshot(label) {
      if (!S.unlocked || !S.dek) return;
      if (S.data.settings.autoSnap === false && !label) return;
      try {
        const blob = await K.crypto.encrypt(S.dek, S.data);
        const key = snapPrefix() + Date.now();
        ls(key, JSON.stringify({ at: K.nowISO(), label: label || "خودکار", blob: blob }));
        const keys = store.snapKeys();
        const keep = S.data.settings.snapKeep || 8;
        keys.slice(keep).forEach((k) => ls(k, null));
      } catch (e) { }
    },
    snapKeys() {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(snapPrefix()) === 0) out.push(k);
      }
      return out.sort().reverse();
    },
    snapList() {
      return store.snapKeys().map((k) => {
        let m = {};
        try { m = JSON.parse(ls(k)); } catch (e) { }
        const ts = +k.slice(snapPrefix().length);
        return { key: k, ts: ts, at: m.at || new Date(ts).toISOString(), label: m.label || "خودکار", size: (ls(k) || "").length };
      });
    },
    async restoreSnap(key) {
      const raw = JSON.parse(ls(key));
      const data = await K.crypto.decrypt(S.dek, raw.blob);
      await store.snapshot("پیش از بازیابی");
      S.data = Object.assign(defaults(), data);
      await store.save(true);
      K.bus.emit("reloaded");
    },

    /* ------------------------------ backup ------------------------------- */
    async exportEncrypted(password) {
      const salt = new Uint8Array(16); window.crypto.getRandomValues(salt);
      const kek = await K.crypto.kek(password, salt);
      const dek = await K.crypto.newDEK();
      const payload = { magic: "KARYAR-BACKUP", v: 1, at: K.nowISO(), app: "کاریار", iter: K.crypto.ITER, salt: btoa(String.fromCharCode.apply(null, salt)), wrap: await K.crypto.wrap(kek, dek), data: await K.crypto.encrypt(dek, S.data) };
      return JSON.stringify(payload, null, 1);
    },
    async importEncrypted(text, password) {
      const p = JSON.parse(text);
      if (p.magic !== "KARYAR-BACKUP") throw new Error("bad-file");
      const salt = Uint8Array.from(atob(p.salt), (c) => c.charCodeAt(0));
      const kek = await K.crypto.kek(password, salt, p.iter || K.crypto.ITER);
      let dek; try { dek = await K.crypto.unwrap(kek, p.wrap); } catch (e) { throw new Error("bad-password"); }
      const data = await K.crypto.decrypt(dek, p.data);
      /* فاز ۳: اعتبارسنجی و پاک‌سازی دادهٔ رمزگشایی‌شده */
      const v = K.pure.validate.importData({ data: data });
      if (!v.ok) throw new Error("bad-file");
      return v.data;
    },
    async applyImport(data) {
      await store.snapshot("پیش از بازیابی بک‌آپ");
      const v = K.pure.validate.importData({ data: data });
      const safe = v.ok ? v.data : {};
      S.data = Object.assign(defaults(), safe);
      await store.save(true);
      K.bus.emit("reloaded");
    },

    /* -------------------------------- CRUD ------------------------------- */
    /* طراحی: رکورد حذف‌شده از مجموعه بیرون می‌رود و به __trash منتقل می‌شود.
       این‌طور هیچ کدِ دیگری لازم نیست بداند «حذف نرم» وجود دارد. */
    col(name) { return S.data[name] || (S.data[name] = []); },
    trashArr() { return S.data.__trash || (S.data.__trash = []); },
    get(name, id) { return store.col(name).find((x) => x.id === id) || null; },
    /* getAny => حتی رکورد داخل سطل بازیافت. برای بازیابی. */
    getAny(name, id) { return store.trashArr().find((x) => x.col === name && x.rec.id === id) || null; },
    insert(name, obj) {
      const o = Object.assign({ id: K.uid(name), createdAt: K.nowISO(), updatedAt: K.nowISO(), version: 1 }, obj);
      store.col(name).unshift(o);
      store.log("ایجاد", name, o.id, o.title || o.name || o.no || "");
      store.touch();
      K.bus.emit("change:" + name, o);
      return o;
    },
    update(name, id, patch) {
      const o = store.get(name, id);
      if (!o) return null;
      Object.assign(o, patch, { updatedAt: K.nowISO(), version: Number(o.version || 1) + 1 });
      store.touch();
      K.bus.emit("change:" + name, o);
      return o;
    },
    /* حذف نرم — به سطل بازیافت می‌رود. */
    remove(name, id) {
      const arr = store.col(name);
      const i = arr.findIndex((x) => x.id === id);
      if (i < 0) return false;
      const o = arr.splice(i, 1)[0];
      store.trashArr().unshift({ col: name, rec: o, deletedAt: K.nowISO(), deleted_at: K.nowISO() });
      /* سطل بازیافت بی‌نهایت رشد نکند — سقف ۵۰۰ مورد */
      const ta = store.trashArr();
      if (ta.length > 500) ta.length = 500;
      store.log("حذف", name, id, o.title || o.name || o.no || "");
      store.touch();
      K.bus.emit("change:" + name, null);
      return true;
    },
    /* بازیابی از سطل بازیافت. */
    restore(name, id) {
      const ta = store.trashArr();
      const i = ta.findIndex((x) => x.col === name && x.rec.id === id);
      if (i < 0) return false;
      const entry = ta.splice(i, 1)[0];
      const o = entry.rec;
      o.updatedAt = K.nowISO();
      store.col(name).unshift(o);
      store.log("بازیابی", name, id, o.title || o.name || o.no || "");
      store.touch();
      K.bus.emit("change:" + name, o);
      return true;
    },
    /* حذف دائمی — برگشت‌ناپذیر. */
    purge(name, id) {
      const ta = store.trashArr();
      const i = ta.findIndex((x) => x.col === name && x.rec.id === id);
      if (i < 0) return false;
      const o = ta.splice(i, 1)[0].rec;
      store.log("حذف دائمی", name, id, o.title || o.name || o.no || "");
      store.touch();
      K.bus.emit("change:" + name, null);
      return true;
    },
    /* فهرست همه‌ی موارد سطل بازیافت. */
    trashItems() { return store.trashArr().slice(); },
    trashCount() { return store.trashArr().length; },
    /* خالی کردن کامل سطل بازیافت. */
    emptyTrash() {
      const n = store.trashArr().length;
      if (!n) return 0;
      S.data.__trash = [];
      store.log("خالی کردن سطل", "trash", "", K.fa(n) + " مورد");
      store.touch();
      return n;
    },
    nextNo(prefix) {
      const y = K.toJ(new Date()).jy;
      /* شماره‌های زنده + شماره‌های داخل سطل بازیافت → شماره‌ی تکراری صادر نمی‌شود. */
      const live = store.col("invoices").filter((x) => (x.no || "").indexOf(String(y)) === 0);
      const dead = store.trashArr().filter((x) => x.col === "invoices" && (x.rec.no || "").indexOf(String(y)) === 0);
      const n = String(live.length + dead.length + 1).padStart(3, "0");
      return y + "-" + n;
    },
    log(action, col, id, title) {
      S.data.activity.unshift({ id: K.uid("a"), action: action, col: col, ref: id, title: title || "", at: K.nowISO() });
      if (S.data.activity.length > 600) S.data.activity.length = 600;
    },

    /* ------------------------------ helpers ------------------------------ */
    cat(id) { return store.col("categories").find((c) => c.id === id) || null; },
    stage(id) { return store.col("stages").find((c) => c.id === id) || null; },
    project(id) { return store.get("projects", id); },
    contact(id) { return store.get("contacts", id); },
    game(id) { return store.get("games", id); },
    /* کپی خوانا از کل داده (برای خروجی پرتابل / همگام‌سازی / پشتیبان) */
    raw() { return S.data ? JSON.parse(JSON.stringify(S.data)) : null; },
    /* وقتی قفل است هم باید جواب بدهد (مثلاً برای دیالوگ بازیابی روی صفحهٔ قفل) */
    settings() { return S.data ? S.data.settings : (S.lockedSettings || (S.lockedSettings = defaults().settings)); },
    profile() { return S.data.profile; },
    setSetting(k, v) { S.data.settings[k] = v; store.touch(); K.bus.emit("settings"); },
    tagList() {
      const s = new Set(S.data.tags || []);
      ["tasks", "projects"].forEach((c) => store.col(c).forEach((x) => (x.tags || []).forEach((t) => s.add(t))));
      return Array.from(s).filter(Boolean).sort();
    },
    addTag(t) { if (t && !S.data.tags.includes(t)) { S.data.tags.push(t); store.touch(); } },

    /* --------------------------- UI preferences --------------------------- */
    ui() { try { return JSON.parse(ls(K_UI)) || {}; } catch (e) { return {}; } },
    setUI(k, v) { const u = store.ui(); u[k] = v; ls(K_UI, JSON.stringify(u)); },

    /* ------------------------------ profiles ------------------------------ */
    registry() {
      let r = null;
      try { r = JSON.parse(ls(K_REG) || "null"); } catch (e) { r = null; }
      if (!r || !Array.isArray(r.list) || !r.list.length) {
        r = { v: 1, active: FIRST_ID, list: [{ id: FIRST_ID, name: "کاربر اصلی", color: "#4f46e5", created: K.nowISO(), lastUsed: K.nowISO() }] };
        ls(K_REG, JSON.stringify(r));
      }
      if (!r.list.some((p) => p.id === r.active)) r.active = r.list[0].id;
      ACTIVE = r.active;
      return r;
    },
    activeProfile() { const r = store.registry(); return r.list.find((p) => p.id === r.active) || r.list[0]; },
    activeId() { return store.registry().active; },
    setActiveProfile(id) {
      const r = store.registry();
      const p = r.list.find((x) => x.id === id); if (!p) return false;
      r.active = id; p.lastUsed = K.nowISO();
      ls(K_REG, JSON.stringify(r)); ACTIVE = id;
      return true;
    },
    /* ساخت گاوصندوق برای یک پروفایل، بدون دست‌زدن به نشست فعلی */
    async provision(id, password) {
      if (!K.crypto.available()) throw new Error("nsubtle");
      const salt = new Uint8Array(16); window.crypto.getRandomValues(salt);
      const kekKey = await K.crypto.kek(password, salt);
      const dek = await K.crypto.newDEK();
      const wrapped = await K.crypto.wrap(kekKey, dek);
      const vault = {
        v: 1, app: "کاریار", created: K.nowISO(), iter: K.crypto.ITER,
        salt: btoa(String.fromCharCode.apply(null, salt)), hint: "", wrap: wrapped, rec: null
      };
      const code = K.crypto.recoveryCode();
      const rsalt = new Uint8Array(16); window.crypto.getRandomValues(rsalt);
      const rkek = await K.crypto.kek(code.replace(/-/g, ""), rsalt);
      vault.rec = { salt: btoa(String.fromCharCode.apply(null, rsalt)), wrap: await K.crypto.wrap(rkek, dek) };
      ls(vaultKeyFor(id), JSON.stringify(vault));
      ls(dataKeyFor(id), JSON.stringify(await K.crypto.encrypt(dek, defaults())));
      return code;
    },
    async addProfile(name, password) {
      const r = store.registry();
      const n = r.list.reduce((m, p) => Math.max(m, parseInt(String(p.id).slice(1), 10) || 0), 0) + 1;
      const id = "p" + n;
      const colors = ["#4f46e5", "#0d9488", "#db2777", "#d98400", "#0b8ce8", "#8b5cf6"];
      const rec = {
        id, name: String(name || "").trim() || ("کاربر " + K.fa(n)),
        color: colors[n % colors.length], created: K.nowISO(), lastUsed: ""
      };
      const code = await store.provision(id, password);
      r.list.push(rec);
      ls(K_REG, JSON.stringify(r));
      return { profile: rec, code: code };
    },
    renameProfile(id, name) {
      const r = store.registry();
      const p = r.list.find((x) => x.id === id); if (!p) return false;
      p.name = String(name || "").trim() || p.name;
      ls(K_REG, JSON.stringify(r));
      return true;
    },
    deleteProfile(id) {
      const r = store.registry();
      if (r.list.length <= 1) return { ok: false, reason: "last" };
      ls(vaultKeyFor(id), null);
      ls(dataKeyFor(id), null);
      const pre = snapPrefixFor(id);
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(pre) === 0) kill.push(k); }
      kill.forEach((k) => ls(k, null));
      r.list = r.list.filter((p) => p.id !== id);
      if (r.active === id) r.active = r.list[0].id;
      ls(K_REG, JSON.stringify(r));
      ACTIVE = r.active;
      return { ok: true, active: r.active };
    },

    wipe() { ls(dataKey(), null); store.snapKeys().forEach((k) => ls(k, null)); },
    destroy() {
      const r = store.registry();
      if (r.list.length <= 1) {
        ls(vaultKey(), null); ls(dataKey(), null);
        store.snapKeys().forEach((k) => ls(k, null));
        ls(K_REG, null);
      } else { store.deleteProfile(ACTIVE); }
      ls(K_UI, null);
    },
    storageInfo() {
      let total = 0;
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf("karyar.") === 0) total += (ls(k) || "").length; }
      return { bytes: total, kb: (total / 1024).toFixed(1), vault: !!store.hasVault() };
    },
    /* فاز ۳: وضعیت محدودیت تلاش ورود (برای تست و نمایش) */
    authGuard() { const g = guardState(); return { fails: g.fails, waitSec: Math.max(0, Math.ceil((g.until - Date.now()) / 1000)) }; },
    resetAuthGuard() { guardReset(); }
  };

  K.store = store;
  try { store.registry(); } catch (e) { }
  K.defaults = defaults;
  K.seedFn = seed;
  K.GAME_STAGES = GAME_STAGES;
  K.GAME_STAGE_TASKS = GAME_STAGE_TASKS;
  K.STORE_CHECK = STORE_CHECK;
  K.LS = { K_UI: K_UI, vaultKey: vaultKey, dataKey: dataKey };
})(window.K);
