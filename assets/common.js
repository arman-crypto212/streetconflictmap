// Общий код всех страниц: тексты на двух языках, меню, вход, хранение заявок
const T = {
  kk: {
    other: "Русский",
    nav: { index: "Карта", submit: "Өтінім беру", cabinet: "Жеке кабинет", assistant: "ЖИ көмекшісі" },
    login: "Кіру", logout: "Шығу",
    none: "Көрсетілмеген",
    proto: "Бұл прототип. Нәтижені адам тексеруі керек.",
    status: { conflict: "Қақтығыс", warning: "Ескерту", unverified: "Тексеру керек", no_conflicts_found: "Қақтығыс жоқ" },
    // Главная
    homeTitle: "Қызылорда: қалалық жұмыстар картасы",
    homeSub: "Жұмыс аймақтары, қақтығыстар және тексерілмеген өтінімдер.",
    homeCta: "Өтінім беру",
    statTotal: "Барлық өтінім", statConflict: "Қақтығыстар", statReview: "Тексеру керек",
    mapHint: "Шеңбер — жұмыстың әсер ету аймағы. Түсі өтінім мәртебесін көрсетеді.",
    unlocatedTitle: "Координаты табылмаған өтінімдер:",
    localNote: "Өтінімдер ортақ картада барлық қолданушыларға көрінеді.",
    notShared: "Назар аударыңыз: ортақ база (Upstash Redis) қосылмаған. Өтінімдер уақытша сақталады және басқаларға көрінбеуі мүмкін.",
    loadErr: "Өтінімдерді жүктеу мүмкін болмады. Бетті жаңартыңыз.",
    mine: "Менікі",
    formTitle: "Өтінімді тексеріп, картада белгілеңіз",
    formHint: "Өрістерді қажет болса түзетіңіз. Жұмыс орнын картаны басып белгілеңіз — нүкте барлығына көрінеді.",
    geoFound: "Орын мекенжай бойынша шамамен табылды. Тексеріңіз, қажет болса картаны басып жылжытыңыз.",
    geoMissing: "Орын автоматты табылмады. Картаны басып, өзіңіз белгілеңіз.",
    pointSet: "Орын белгіленді ✓",
    needPoint: "Картада жұмыс орнын белгілеңіз.",
    badDates: "Аяқталу күні басталуынан ерте болмауы керек.",
    manual: "Қолмен толтыру",
    manualHint: "ЖИ жауап бермесе, өтінімді қолмен толтырып жіберуге болады.",
    submitBtn: "Өтінім беру", sendingApp: "Жіберілуде…",
    publicNote: "Өтінім барлық қолданушыларға көрінеді — жеке деректерді жазбаңыз.",
    liveConflict: "Бұл орын мен мерзімде басқа өтініммен қақтығыс бар: ",
    liveOk: "Белгіленген орында басқа жұмыстармен қиылысу табылмады.",
    saveErr: { coords: "Картада орынды белгілеңіз.", dates: "Күндерді тексеріңіз.", limit: "Өтінім тым көп. Кейінірек қайталаңыз.", full: "Базада орын жоқ.", other: "Өтінімді жіберу мүмкін болмады. Қайталап көріңіз." },
    // Вход
    authTitle: "Кіру немесе тіркелу",
    authHint: "Email енгізіңіз — поштаға 6 таңбалы код келеді. Жаңа қолданушы бірінші кірген кезде тіркеледі.",
    emailLabel: "Email", emailPh: "name@example.com", sendCode: "Код алу",
    codeLabel: "Поштадан келген код", codePh: "6 таңбалы код", verifyCode: "Кіру",
    codeSent: "Код жіберілді: ", changeEmail: "Басқа email", resend: "Қайта жіберу",
    sending: "Жіберіліп жатыр…", checking: "Тексеріліп жатыр…",
    loggedAs: "Сіз кірдіңіз: ", toCabinet: "Кабинетке өту",
    guestBtn: "Қонақ ретінде кіру", guestHint: "Демо-режим: поштасыз бірден кіру.",
    orEmail: "немесе email арқылы", demoCode: "Демо-режим, сіздің кодыңыз: ", demoNoEmail: "Хат жіберілмеді — кодты осы жерден алыңыз.",
    needAuth: "Бұл бетті көру үшін кіріңіз.",
    // Подача заявки
    submitTitle: "Жаңа өтінім",
    submitSub: "Өтінімді еркін мәтінмен жазыңыз — жүйе ұйымды, мекенжайды, мерзімді және жұмыс түрін өзі анықтайды.",
    label: "Өтінім мәтіні", go: "Талдау", wait: "Талданып жатыр…",
    examples: "Мысалдар:",
    privacy: "Жеке деректерді енгізбеңіз. Мәтін талдау үшін Google Gemini сервисіне жіберіледі.",
    resultTitle: "Талдау нәтижесі", review: "Адам тексеруі керек", fine: "Негізгі деректер табылды",
    notes: "Ескертулер (орыс тілінде)",
    save: "Кабинетке сақтау", discard: "Болдырмау", saved: "Өтінім жіберілді және ортақ картада көрінеді.",
    openCabinet: "Кабинетте ашу", openMap: "Картадан көру", conflictWith: "Қақтығыс өтінімдермен: ",
    err: { text: "Өтінім мәтінін енгізіңіз.", limit: "Сұраулар тым көп. Біраздан кейін қайталаңыз.", other: "Талдау мүмкін болмады. Қайталап көріңіз." },
    // Кабинет
    cabTitle: "Жеке кабинет", cabMine: "Менің өтінімдерім",
    cabEmpty: "Сізде әзірге өтінім жоқ.", cabFirst: "Бірінші өтінімді беру",
    details: "Толығырақ", remove: "Жою", removeAsk: "Өтінімді жою керек пе?",
    added: "Қосылған күні: ",
    // Ассистент
    aiTitle: "ЖИ көмекшісі", aiHint: "Картадағы өтінімдер мен қақтығыстар туралы сұрақ қойыңыз.",
    aiPh: "Мысалы: Абай көшесінде қақтығыс бар ма?", aiSend: "Жіберу", you: "Сіз", ai: "ЖИ",
    aiEmpty: "Әзірге өтінім жоқ — алдымен өтінім беріңіз.",
    f: { organization: "Ұйым", work_type_label: "Жұмыс түрі", work_category: "Санат", city: "Қала", location_text: "Орны", start_date: "Басталуы", end_date: "Аяқталуы", urgency: "Шұғылдығы", schedule_flexibility: "Кестенің икемділігі", estimated_radius_m: "Әсер ету радиусы, м" },
    v: { road_repair: "Жол жөндеу", water_supply: "Су құбыры", sewage: "Кәріз", heating: "Жылу желісі", electricity_telecom: "Электр және байланыс", landscaping: "Көгалдандыру", other: "Басқа", emergency: "Апаттық", planned: "Жоспарлы", cosmetic: "Косметикалық", rigid: "Қатаң", moderate: "Орташа", flexible: "Икемді" },
    ex: [["Апат", "Абай және Сәтпаев көшелерінің қиылысында су құбыры жарылды. Жұмысты ертең бастаймыз, дүйсенбіде аяқтаймыз."], ["Толық емес", "Мектеп жанындағы жолды жөндеу керек."], ["Көктем", "Көктемде ауладағы ағаштарды отырғызу, Байқоңыр қаласы."]],
  },
  ru: {
    other: "Қазақша",
    nav: { index: "Карта", submit: "Подать заявку", cabinet: "Личный кабинет", assistant: "ИИ-ассистент" },
    login: "Войти", logout: "Выйти",
    none: "Не указано",
    proto: "Это прототип. Результат должен проверить человек.",
    status: { conflict: "Конфликт", warning: "Предупреждение", unverified: "Нужна проверка", no_conflicts_found: "Конфликтов нет" },
    homeTitle: "Кызылорда: карта городских работ",
    homeSub: "Зоны работ, конфликты и заявки, которые нужно проверить.",
    homeCta: "Подать заявку",
    statTotal: "Всего заявок", statConflict: "Конфликты", statReview: "Нужна проверка",
    mapHint: "Круг — зона влияния работ. Цвет показывает статус заявки.",
    unlocatedTitle: "Заявки без координат:",
    localNote: "Заявки видны всем пользователям на общей карте.",
    notShared: "Внимание: общая база (Upstash Redis) не подключена. Заявки хранятся временно и могут быть не видны другим.",
    loadErr: "Не удалось загрузить заявки. Обновите страницу.",
    mine: "Моя",
    formTitle: "Проверьте заявку и отметьте место на карте",
    formHint: "Исправьте поля, если нужно. Нажмите на карту, чтобы отметить место работ — точку увидят все.",
    geoFound: "Место найдено по адресу приблизительно. Проверьте и при необходимости передвиньте нажатием на карту.",
    geoMissing: "Место не найдено автоматически. Отметьте его на карте сами.",
    pointSet: "Место отмечено ✓",
    needPoint: "Отметьте место работ на карте.",
    badDates: "Дата окончания не может быть раньше начала.",
    manual: "Заполнить вручную",
    manualHint: "Если ИИ не ответил, заявку можно заполнить и отправить вручную.",
    submitBtn: "Подать заявку", sendingApp: "Отправляем…",
    publicNote: "Заявку увидят все пользователи — не указывайте персональные данные.",
    liveConflict: "Конфликт по месту и срокам с заявками: ",
    liveOk: "Пересечений с другими работами в отмеченном месте не найдено.",
    saveErr: { coords: "Отметьте место на карте.", dates: "Проверьте даты.", limit: "Слишком много заявок. Повторите позже.", full: "В базе нет места.", other: "Не удалось отправить заявку. Попробуйте ещё раз." },
    authTitle: "Вход и регистрация",
    authHint: "Введите email — на почту придёт 6-значный код. Новый пользователь регистрируется при первом входе.",
    emailLabel: "Email", emailPh: "name@example.com", sendCode: "Получить код",
    codeLabel: "Код из письма", codePh: "6-значный код", verifyCode: "Войти",
    codeSent: "Код отправлен на ", changeEmail: "Другой email", resend: "Отправить ещё раз",
    sending: "Отправляем…", checking: "Проверяем…",
    loggedAs: "Вы вошли как: ", toCabinet: "Перейти в кабинет",
    guestBtn: "Войти как гость", guestHint: "Демо-режим: вход сразу, без почты.",
    orEmail: "или по email", demoCode: "Демо-режим, ваш код: ", demoNoEmail: "Письмо не отправлено — используйте код отсюда.",
    needAuth: "Войдите, чтобы открыть эту страницу.",
    submitTitle: "Новая заявка",
    submitSub: "Опишите работы обычным текстом — система сама найдёт организацию, адрес, сроки и вид работ.",
    label: "Текст заявки", go: "Разобрать", wait: "Разбираем…",
    examples: "Примеры:",
    privacy: "Не вводите персональные данные. Текст отправляется на разбор в сервис Google Gemini.",
    resultTitle: "Результат разбора", review: "Нужна проверка человеком", fine: "Основные данные найдены",
    notes: "Замечания",
    save: "Сохранить в кабинет", discard: "Отменить", saved: "Заявка отправлена и видна на общей карте.",
    openCabinet: "Открыть в кабинете", openMap: "Показать на карте", conflictWith: "Конфликт с заявками: ",
    err: { text: "Введите текст заявки.", limit: "Слишком много запросов. Повторите чуть позже.", other: "Разобрать не удалось. Попробуйте ещё раз." },
    cabTitle: "Личный кабинет", cabMine: "Мои заявки",
    cabEmpty: "У вас пока нет заявок.", cabFirst: "Подать первую заявку",
    details: "Подробнее", remove: "Удалить", removeAsk: "Удалить заявку?",
    added: "Добавлена: ",
    aiTitle: "ИИ-ассистент", aiHint: "Задайте вопрос по текущим заявкам и конфликтам в Кызылорде.",
    aiPh: "Например: Есть ли конфликты на улице Абая?", aiSend: "Отправить", you: "Вы", ai: "ИИ",
    aiEmpty: "Заявок пока нет — сначала подайте заявку.",
    f: { organization: "Организация", work_type_label: "Вид работ", work_category: "Категория", city: "Город", location_text: "Место", start_date: "Начало", end_date: "Окончание", urgency: "Срочность", schedule_flexibility: "Гибкость графика", estimated_radius_m: "Радиус влияния, м" },
    v: { road_repair: "Ремонт дороги", water_supply: "Водоснабжение", sewage: "Канализация", heating: "Теплосеть", electricity_telecom: "Электричество и связь", landscaping: "Благоустройство", other: "Другое", emergency: "Аварийные", planned: "Плановые", cosmetic: "Косметические", rigid: "Жёсткий", moderate: "Умеренный", flexible: "Гибкий" },
    ex: [["Авария", "Прорвало трубу водопровода на пересечении улиц Абая и Сатпаева. Начинаем работы завтра, закончим в понедельник."], ["Неполная", "Нужно отремонтировать дорогу возле школы."], ["Весной", "Озеленение двора где-то весной."]],
  },
};

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined && text !== null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

// Безопасная работа с localStorage (в приватном режиме может быть недоступен)
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// ---------- Язык ----------
let lang = store.get("sw_lang", "kk") === "ru" ? "ru" : "kk";
const t = () => T[lang];
const langListeners = [];
function onLang(fn) { langListeners.push(fn); }
function toggleLang() {
  lang = lang === "kk" ? "ru" : "kk";
  store.set("sw_lang", lang);
  applyTexts();
  langListeners.forEach((fn) => fn());
}
// Элементы с data-t="ключ" получают текст, data-ph="ключ" — подсказку в поле
function applyTexts() {
  document.documentElement.lang = lang;
  const pick = (path) => path.split(".").reduce((o, k) => (o ? o[k] : undefined), t());
  document.querySelectorAll("[data-t]").forEach((n) => { const v = pick(n.dataset.t); if (v !== undefined) n.textContent = v; });
  document.querySelectorAll("[data-ph]").forEach((n) => { const v = pick(n.dataset.ph); if (v !== undefined) n.placeholder = v; });
  renderTopbar();
}

// ---------- Вход ----------
// Сама сессия хранится в HttpOnly-cookie: скрипты страницы её не видят и не могут украсть.
// В localStorage лежат только email и срок — чтобы сразу показать меню, не дожидаясь сервера.
// Решение «пускать или нет» всегда принимает сервер.
store.del("sw_token"); // старый токен из прошлой версии больше не нужен
function getEmail() { return store.get("sw_email", ""); }
function isLoggedIn() {
  const exp = Number(store.get("sw_exp", 0));
  return Boolean(getEmail()) && exp * 1000 > Date.now();
}
function setSession(info) {
  store.set("sw_email", info.email);
  store.set("sw_exp", String(info.exp || 0));
  store.set("sw_guest", info.guest ? "1" : "0");
}
function clearSession() { store.del("sw_email"); store.del("sw_exp"); store.del("sw_guest"); }
function goLogin() {
  clearSession();
  location.replace("/login?next=" + encodeURIComponent(location.pathname));
}
async function logout() {
  try { await fetch("/api/auth/logout", { method: "POST", headers: authHeaders(), body: "{}" }); } catch {}
  clearSession();
  location.href = "/";
}
// Cookie отправляется браузером сам; заголовок JSON нужен для защиты от CSRF
function authHeaders() { return { "Content-Type": "application/json" }; }
// Спросить сервер, действует ли сессия; обновляет данные для меню
// Один запрос на страницу, даже если спрашивают несколько раз
let sessionCheck = null;
function checkSession() { return (sessionCheck ||= fetchSession()); }
async function fetchSession() {
  try {
    const r = await fetch("/api/auth/me", { cache: "no-store" });
    if (r.status === 401) { clearSession(); return null; }
    if (!r.ok) return undefined; // сервер недоступен — не выкидываем пользователя
    const info = await r.json();
    setSession(info);
    return info;
  } catch { return undefined; }
}
// Страницы только для вошедших. Сразу пускает по сохранённым данным,
// а в фоне сверяется с сервером: если сессия недействительна — на /login.
function requireAuth() {
  if (!isLoggedIn()) { goLogin(); return false; }
  checkSession().then((info) => { if (info === null) goLogin(); });
  return true;
}
// Ответ API 401 — сессия закончилась или отозвана
function handleUnauthorized(r) {
  if (r.status === 401) { goLogin(); return true; }
  return false;
}

// ---------- Заявки (общая база на сервере) ----------
// Ответ: { apps: [{ application, status, mine, created_at }], conflicts, shared }
async function fetchApps() {
  const r = await fetch("/api/applications", { cache: "no-store" });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(d?.error || "HTTP " + r.status);
  return d;
}
async function deleteApp(id) {
  const r = await fetch("/api/applications?id=" + encodeURIComponent(id), { method: "DELETE", headers: authHeaders(), body: "{}" });
  if (handleUnauthorized(r)) return false;
  if (!r.ok) throw new Error("HTTP " + r.status);
  return true;
}
// Карта OpenStreetMap; null, если библиотека карты не загрузилась
const KYZYLORDA = [44.8528, 65.5092];
function makeMap(id, zoom = 13) {
  if (!window.L) { $(id).replaceChildren(el("p", "Карта не загрузилась / Карта жүктелмеді", "error")); return null; }
  const map = L.map(id).setView(KYZYLORDA, zoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  return map;
}
const hasPoint = (c) => c && Number.isFinite(c.lat) && Number.isFinite(c.lon) && c.precision !== "city_only";

// ---------- Отображение ----------
const STATUS_COLOR = { conflict: "#dc2626", warning: "#d97706", unverified: "#64748b", no_conflicts_found: "#16a34a" };
function statusBadge(status) {
  return el("span", t().status[status] || status, "badge st-" + status);
}
function fieldValue(key, value) {
  if (["work_category", "urgency", "schedule_flexibility"].includes(key)) value = t().v[value] || value;
  if (value === null || value === undefined || value === "" || value === "Не указано") return t().none;
  return String(value);
}
// Таблица полей заявки и замечания
function appDetails(app) {
  const frag = document.createDocumentFragment();
  const dl = document.createElement("dl");
  for (const [key, name] of Object.entries(t().f)) dl.append(el("dt", name), el("dd", fieldValue(key, app[key])));
  frag.append(dl);
  if (app.ambiguities?.length) {
    const ul = document.createElement("ul");
    ul.append(...app.ambiguities.map((a) => el("li", a)));
    frag.append(el("h3", t().notes), ul);
  }
  return frag;
}
function dateRange(app) {
  const s = app.start_date || "?", e = app.end_date || "?";
  return s === "?" && e === "?" ? t().none : `${s} — ${e}`;
}

// ---------- Шапка с меню ----------
const PAGES = [["index", "/"], ["submit", "/submit"], ["cabinet", "/cabinet"], ["assistant", "/assistant"]];
function currentPage() { return document.body.dataset.page || "index"; }
function renderTopbar() {
  let bar = document.querySelector(".topbar");
  if (!bar) {
    bar = el("header", null, "topbar");
    document.body.prepend(bar);
  }
  const inner = el("div", null, "topbar-in");
  const brand = el("a", null, "brand");
  brand.href = "/";
  brand.append("StreetWorks ", el("span", "AI"));
  const nav = el("nav", null, "nav");
  for (const [id, href] of PAGES) {
    const a = el("a", t().nav[id]);
    a.href = href;
    if (id === currentPage()) { a.className = "active"; a.setAttribute("aria-current", "page"); }
    nav.append(a);
  }
  const right = el("div", null, "topbar-right");
  const langBtn = el("button", t().other);
  langBtn.onclick = toggleLang;
  right.append(langBtn);
  if (isLoggedIn()) {
    const chip = el("span", getEmail(), "user-chip");
    chip.title = getEmail();
    const out = el("button", t().logout);
    out.onclick = logout;
    right.append(chip, out);
  } else if (currentPage() !== "login") {
    const a = el("a", t().login, "btn primary");
    a.href = "/login";
    right.append(a);
  }
  inner.append(brand, nav, right);
  bar.replaceChildren(inner);
}

document.addEventListener("DOMContentLoaded", () => {
  applyTexts();
  // Меню показывает актуальное состояние: если сессия на сервере закончилась — «Войти»
  if (isLoggedIn()) checkSession().then(renderTopbar);
});
