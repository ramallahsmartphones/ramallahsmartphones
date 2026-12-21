(function(){
  "use strict";

  // ---------- المظهر (نمط سامسونج One UI): فاتح / داكن / تلقائي + اللون الأساسي — يُحفظ على كل جهاز ----------
  const UI_THEME_KEY = 'ui-theme', UI_ACCENT_KEY = 'ui-accent', UI_DARK_KEY = 'ui-dark', UI_HAPTIC_KEY = 'ui-haptic';
  function uiGet(k, d){ try{ return localStorage.getItem(k) || d; }catch(e){ return d; } }
  function applyUiTheme(){
    const pref = uiGet(UI_THEME_KEY, 'auto');
    const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const root = document.documentElement;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    root.setAttribute('data-accent', uiGet(UI_ACCENT_KEY, 'blue'));
    root.setAttribute('data-dark', uiGet(UI_DARK_KEY, 'black'));
    const m = document.querySelector('meta[name="theme-color"]');
    if(m) m.setAttribute('content', dark ? (uiGet(UI_DARK_KEY, 'black') === 'black' ? '#000000' : '#2f2420') : '#f2f2f2');
  }
  applyUiTheme();
  try{ window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyUiTheme); }catch(e){}
  // اهتزاز خفيف عند اللمس مثل سامسونج (يعمل على أندرويد، ويمكن إيقافه من الإعدادات)
  function hapticOn(){ try{ return localStorage.getItem(UI_HAPTIC_KEY) !== 'off'; }catch(e){ return true; } }
  document.addEventListener('click', (e) => {
    try{
      if(!hapticOn() || !navigator.vibrate) return;
      const t = e.target.closest && e.target.closest('button,[data-nav],.tabbtn,.qs-tile,.qs-pill,[data-opencustomer],input[type=checkbox],label.su-toggle');
      if(t) navigator.vibrate(t.matches && t.matches('input[type=checkbox],label.su-toggle') ? 14 : 8);
    }catch(err){}
  }, true);
  function uiThemeCard(){
    const t = uiGet(UI_THEME_KEY, 'auto'), a = uiGet(UI_ACCENT_KEY, 'blue'), dk = uiGet(UI_DARK_KEY, 'black'), hp = hapticOn() ? 'on' : 'off';
    const hb = (k, l) => '<button data-uihaptic="' + k + '" class="' + (hp === k ? 'on' : '') + '">' + l + '</button>';
    const db = (k, l) => '<button data-uidark="' + k + '" class="' + (dk === k ? 'on' : '') + '">' + l + '</button>';
    const tb = (k, l) => '<button data-uitheme="' + k + '" class="' + (t === k ? 'on' : '') + '">' + l + '</button>';
    const ab = (k, l) => '<button data-uiaccent="' + k + '" class="' + (a === k ? 'on' : '') + '">' + l + '</button>';
    return '<div class="card"><div class="card-head"><h2>المظهر</h2></div>' +
      '<div class="seg">' + tb('auto', 'تلقائي') + tb('light', 'فاتح') + tb('dark', 'داكن') + '</div>' +
      '<div class="card-head" style="margin-top:14px"><h2 style="font-size:15px">لون الوضع الداكن</h2></div>' +
      '<div class="seg">' + db('black', 'أسود سامسونج') + db('warm', 'بني دافئ') + '</div>' +
      '<div class="card-head" style="margin-top:14px"><h2 style="font-size:15px">الاهتزاز عند اللمس</h2></div>' +
      '<div class="seg">' + hb('on', 'تشغيل') + hb('off', 'إيقاف') + '</div>' +
      '<p class="hint tip">«تلقائي» يتبع إعداد الهاتف. هذا الاختيار خاص بهذا الجهاز فقط.</p>' +
      '<div class="card-head" style="margin-top:14px"><h2 style="font-size:15px">اللون الأساسي</h2></div>' +
      '<div class="seg">' + ab('blue', 'أزرق') + ab('orange', 'برتقالي') + '</div></div>';
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-uitheme],[data-uiaccent],[data-uidark],[data-uihaptic]');
    if(!t) return;
    try{
      if(t.dataset.uitheme) localStorage.setItem(UI_THEME_KEY, t.dataset.uitheme);
      if(t.dataset.uiaccent) localStorage.setItem(UI_ACCENT_KEY, t.dataset.uiaccent);
      if(t.dataset.uidark) localStorage.setItem(UI_DARK_KEY, t.dataset.uidark);
      if(t.dataset.uihaptic) localStorage.setItem(UI_HAPTIC_KEY, t.dataset.uihaptic);
    }catch(err){}
    applyUiTheme(); render();
  });
  // على الهاتف: جداول العملاء/المبيعات/المقبوضات تُعرض كبطاقات (تسميات الأعمدة تُنسخ من رأس الجدول)
  function decorateTables(){
    if(!(currentTab === 'customers' || currentTab === 'purchases' || currentTab === 'payments')) return;
    document.querySelectorAll('#tabContent table').forEach(tbl => {
      const heads = Array.from(tbl.querySelectorAll('thead th')).map(th => (th.textContent || '').trim());
      if(!heads.length) return;
      tbl.classList.add('cardify');
      tbl.querySelectorAll('tbody tr').forEach(tr => {
        Array.from(tr.children).forEach((td, i) => {
          const h = heads[i] || '';
          if(h) td.setAttribute('data-label', h); else td.classList.add('act');
        });
      });
    });
  }

  const STORAGE_KEY = "ledger-data";

  let state = { customers: [], purchases: [], payments: [], history: [], accounts:[], supplierTx:[], inventory:[], cheques:[], suppliers:[], settings: { overdueDays: 45, currency: "₪", showCurrency: true, wrapCells: false } };
  let ready = false;
  let currentTab = "home";
  let search = { customers:"" };
  let statFilter = "all";
  let statShowPaid = false;   // الافتراضي: الحسابات غير المسددة فقط (عليهم دفعات)
  let custStatus = 'pending';
  let sortDesc = true;
  let reportsSubTab = "statistics";
  let saveStatus = 'ok'; // 'ok' | 'error'

  // ---------- Firebase (real account + live sync across devices) ----------
  const firebaseConfig = {
    apiKey: "AIzaSyDMP_YZPO6U0kPfm0J945GebFpi7QRsjFw",
    authDomain: "ramallahsmartphones-b665d.firebaseapp.com",
    projectId: "ramallahsmartphones-b665d",
    storageBucket: "ramallahsmartphones-b665d.firebasestorage.app",
    messagingSenderId: "293481377053",
    appId: "1:293481377053:web:55dbf210d9bf5f86c6c5f4"
  };
  firebase.initializeApp(firebaseConfig);
  const fbAuth = firebase.auth();
  const db = firebase.firestore();
  try{ db.enablePersistence({ synchronizeTabs: true }).catch(()=>{}); }catch(e){}

  let firestoreUnsub = null;
  // آخر نسخة معروفة من كل عنصر كما هي على السيرفر (id -> data)، تُحدَّث من onSnapshot
  // وتُستخدم في saveData() لمعرفة أي عنصر يحتاج إنشاء/تحديث/حذف فعلياً بدل إعادة كتابة كل شيء.
  const COLS = ['customers','purchases','payments','history','accounts','supplierTx','inventory','cheques','suppliers'];
  let synced = {}; COLS.forEach(c=>synced[c]={});

  // ---------- TOTP authenticator (Google Authenticator / Microsoft Authenticator / Authy compatible) ----------
  const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  function base32Encode(bytes){
    let bits = "", out = "";
    for(const b of bytes) bits += b.toString(2).padStart(8,"0");
    for(let i=0;i+5<=bits.length;i+=5) out += BASE32_ALPHABET[parseInt(bits.substr(i,5),2)];
    const rem = bits.length % 5;
    if(rem) out += BASE32_ALPHABET[parseInt(bits.substr(bits.length-rem).padEnd(5,"0"),2)];
    return out;
  }
  function base32Decode(str){
    str = str.toUpperCase().replace(/[^A-Z2-7]/g,"");
    let bits = "";
    for(const c of str) bits += BASE32_ALPHABET.indexOf(c).toString(2).padStart(5,"0");
    const bytes = [];
    for(let i=0;i+8<=bits.length;i+=8) bytes.push(parseInt(bits.substr(i,8),2));
    return new Uint8Array(bytes);
  }
  function generateTotpSecret(){
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    return base32Encode(bytes);
  }
  async function totpCodeAt(secretBase32, atMs, step, digits){
    step = step || 30; digits = digits || 6;
    const key = base32Decode(secretBase32);
    const counter = Math.floor(Math.floor(atMs/1000)/step);
    const counterBuf = new ArrayBuffer(8);
    new DataView(counterBuf).setUint32(4, counter, false);
    const cryptoKey = await crypto.subtle.importKey("raw", key, {name:"HMAC", hash:"SHA-1"}, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, counterBuf));
    const offset = sig[sig.length-1] & 0xf;
    const binCode = ((sig[offset]&0x7f)<<24) | ((sig[offset+1]&0xff)<<16) | ((sig[offset+2]&0xff)<<8) | (sig[offset+3]&0xff);
    const otp = binCode % Math.pow(10, digits);
    return String(otp).padStart(digits, "0");
  }
  async function verifyTotp(secretBase32, code){
    code = String(code).trim();
    const now = Date.now();
    for(let w=-1; w<=1; w++){
      const candidate = await totpCodeAt(secretBase32, now + w*30000);
      if(candidate === code) return true;
    }
    return false;
  }

  function translateAuthError(code){
    const map = {
      'auth/email-already-in-use': 'هذا البريد مستخدم مسبقاً — جرّب تسجيل الدخول بدلاً من إنشاء حساب جديد',
      'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة',
      'auth/weak-password': 'كلمة المرور ضعيفة، استخدم ٦ أحرف على الأقل',
      'auth/user-not-found': 'لا يوجد حساب بهذا البريد',
      'auth/wrong-password': 'كلمة المرور غير صحيحة',
      'auth/invalid-credential': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
      'auth/network-request-failed': 'تعذر الاتصال بالإنترنت، تحقق من الاتصال وحاول مرة أخرى',
      'auth/too-many-requests': 'محاولات كثيرة جداً، حاول لاحقاً',
      'auth/missing-password': 'الرجاء إدخال كلمة المرور',
      'auth/unauthorized-domain': 'هذا النطاق غير مصرّح به: أضفه في Firebase ← Authentication ← Settings ← Authorized domains',
      'auth/operation-not-allowed': 'فعّل مزوّد Google من Firebase ← Authentication ← Sign-in method',
      'auth/account-exists-with-different-credential': 'هذا البريد مسجّل بطريقة دخول أخرى — ادخل بكلمة المرور أولاً',
    };
    return map[code] || ('حدث خطأ: ' + code);
  }

  // ---------- Google sign-in via Google Identity Services (no pop-up hand-over problems on phones) ----------
  const GOOGLE_CLIENT_ID = "293481377053-9lcepgia3bskaku01jj74i7nol94ebok.apps.googleusercontent.com";
  function loadGsi(){
    if(window.google && google.accounts && google.accounts.id) return Promise.resolve();
    return new Promise((res, rej)=>{
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
      s.onload = res; s.onerror = ()=>rej(new Error('gsi')); document.head.appendChild(s);
    });
  }
  async function initGoogleSignIn(){
    const box = document.getElementById('googleGsi'); if(!box) return;
    try{ await loadGsi(); }catch(e){ box.innerHTML = '<p class="hint" style="color:var(--bad)">تعذّر تحميل خدمة Google — تحقق من الاتصال بالإنترنت</p>'; return; }
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (resp)=>{
        const show = (m)=>{ const el = document.getElementById('authError'); if(el) el.textContent = m; else showToast(m); };
        let cred; try{ cred = firebase.auth.GoogleAuthProvider.credential(resp.credential); }catch(e){ show('تعذّر قراءة رمز Google'); return; }
        fbAuth.signInWithCredential(cred).catch(err=>{
          show(err.code === 'auth/invalid-credential' ? 'رفض Firebase رمز Google — تأكد من تفعيل Google في Authentication ومن معرّف العميل' : translateAuthError(err.code));
        });
      },
      auto_select: false, cancel_on_tap_outside: true
    });
    google.accounts.id.renderButton(box, { theme:'outline', size:'large', text:'signin_with', shape:'pill', locale:'ar', width: Math.min(300, box.clientWidth || 300) });
  }
  // ---------- login: Google only. Google verifies you with fingerprint/face/PIN on the phone or a "was it you?" prompt ----------
  const ALLOWED_EMAILS = ['ramallahsmartphones@gmail.com'];
  let googleBusy2 = false;
  function googlePopupSignIn(forceLogin){
    if(googleBusy2) return; googleBusy2 = true;
    const errEl = document.getElementById('authError'); if(errEl) errEl.textContent = '';
    const prov = new firebase.auth.GoogleAuthProvider();
    prov.setCustomParameters(forceLogin ? { prompt: 'login' } : { prompt: 'select_account' });   // 'login' = Google asks you to verify again every time
    fbAuth.signInWithPopup(prov).catch(err=>{
      if(err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment'){ fbAuth.signInWithRedirect(prov); return; }
      if(errEl) errEl.textContent = (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request')
        ? 'أُغلقت نافذة Google قبل إتمام الدخول — حاول مرة أخرى' : translateAuthError(err.code);
    }).finally(()=>{ googleBusy2 = false; });
  }
  function renderGoogleGate(){
    appEl.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="brand-mark" style="margin:0 auto 14px">أ</div>
          <h1 style="text-align:center;margin:0 0 4px">مكة للهواتف الذكية</h1>
          <p class="hint" style="text-align:center;margin-bottom:16px">الدخول بحساب Google فقط. يتحقق Google منك ببصمة الوجه أو الإصبع أو الرقم السري على هاتفك، أو برسالة «هل أنت من دخل؟» تصل إلى هاتفك.</p>
          <p id="authError" class="hint" style="color:var(--bad);min-height:16px;margin-bottom:10px;text-align:center"></p>
          <div id="googleGsi" style="display:flex;justify-content:center;min-height:44px"></div>
          <button class="btn btn-primary" id="googleVerifyBtn" style="width:100%;margin-top:12px">دخول مع تأكيد الهوية على الهاتف</button>
        </div>
      </div>`;
    initGoogleSignIn();
    document.getElementById('googleVerifyBtn').addEventListener('click', ()=>googlePopupSignIn(true));
  }

  // ---------- every sale also creates its purchase from the supplier (supplier, cost, product and date come from the sale) ----------
  function syncSalePurchases(){
    if(!state.supplierTx) return false;
    let changed = false;
    const bySale = {}; state.supplierTx.forEach(t=>{ if(t.auto && t.saleId) bySale[t.saleId] = t; });
    const live = new Set();
    state.purchases.forEach(p=>{
      if(!p.autoPurchase) return; live.add(p.id);
      const sup = (p.supplier||'').trim(), cost = Number(p.cost)||0, t = bySale[p.id];
      if(sup && cost > 0){
        const want = { supplier: sup, type: 'purchase', amount: cost, date: p.date, notes: p.productName || '', auto: true, saleId: p.id };
        if(!t){ state.supplierTx.push(Object.assign({ id: uid('stx') }, want)); changed = true; }
        else if(['supplier','amount','date','notes'].some(k=>t[k] !== want[k])){ Object.assign(t, want); changed = true; }
      } else if(t){ state.supplierTx = state.supplierTx.filter(x=>x !== t); changed = true; }
    });
    const stale = state.supplierTx.filter(t=>t.auto && t.saleId && !live.has(t.saleId));
    if(stale.length){ state.supplierTx = state.supplierTx.filter(t=>stale.indexOf(t) < 0); changed = true; }
    return changed;
  }

  // ---------- PDF (hand-built, no library): one JPEG per A4 page ----------
  function buildPdf(pages){
    const enc = new TextEncoder(), chunks = [], offsets = []; let pos = 0;
    const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; chunks.push(u); pos += u.length; };
    const start = n => { offsets[n] = pos; push(n + ' 0 obj\n'); };
    const n = pages.length, PW = 595, PH = 842;
    push('%PDF-1.4\n');
    start(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    start(2); push('<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map((_,i)=>(5+3*i) + ' 0 R').join(' ') + '] >>\nendobj\n');
    pages.forEach((p,i)=>{
      const ih = p.h * PW / p.w;
      start(3+3*i); push('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n'); push(p.jpeg); push('\nendstream\nendobj\n');
      const c = 'q ' + PW + ' 0 0 ' + ih.toFixed(2) + ' 0 ' + (PH - ih).toFixed(2) + ' cm /Im' + i + ' Do Q';
      start(4+3*i); push('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream\nendobj\n');
      start(5+3*i); push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im' + i + ' ' + (3+3*i) + ' 0 R >> >> /Contents ' + (4+3*i) + ' 0 R >>\nendobj\n');
    });
    const total = 2 + 3*n, xref = pos;
    push('xref\n0 ' + (total+1) + '\n0000000000 65535 f \n');
    for(let k = 1; k <= total; k++) push(String(offsets[k]).padStart(10,'0') + ' 00000 n \n');
    push('trailer\n<< /Size ' + (total+1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(chunks, { type: 'application/pdf' });
  }
  // cuts the tall capture into A4-shaped pages, preferring to cut between table rows
  function canvasToPdf(canvas, cuts, frames, opts){
    const W = canvas.width, H = canvas.height, pageH = Math.floor(W * 842 / 595), pages = [], sc = frames ? frames.sc : 1;
    const dark = !!(opts && opts.dark), panels = (opts && opts.panels) || [], prefer = (opts && opts.prefer) || [];
    const inPanel = (yy)=>panels.find(p=>yy > p.y + 3 && yy < p.y + p.h - 3);
    const M = Math.round(W * (dark ? 0.02 : 0.035));      // plain white margin above and below the content of EVERY page (the golden frame does not run through it)
    const secs = ((frames && frames.boxes) || []).filter(b=>b.headBottom > 0);
    const inBody = (yy)=>secs.find(b=>yy > b.headBottom + 3 && yy < b.y + b.h - 3);
    let y = 0, guard = 0;
    while(y < H - 1 && guard++ < 300){
      const sec = inBody(y), headH = sec ? Math.round(sec.headBottom - sec.y) : 0, topM = M;
      let cap = pageH - headH - topM - M, end = Math.min(H, y + cap);
      if(H - y <= pageH - headH - topM - M) end = H;                               // the rest fits on this page
      else if(end < H){ const okP = prefer.filter(c=>c <= end && c > y + cap * 0.5), ok = okP.length ? okP : cuts.filter(c=>c <= end && c > y + cap * 0.5); if(ok.length) end = Math.floor(Math.max.apply(null, ok)); }
      if(end <= y) end = Math.min(H, y + cap);
      const bottomM = M, bodyTop = topM + headH, bodyBottom = bodyTop + (end - y);
      const part = document.createElement('canvas'); part.width = W; part.height = dark ? pageH : bodyBottom + bottomM;
      const ctx = part.getContext('2d'); ctx.fillStyle = dark ? ((opts && opts.bg) || '#2f2420') : '#fffdf8'; ctx.fillRect(0, 0, W, part.height);
      if(sec) ctx.drawImage(canvas, 0, Math.round(sec.y), W, headH, 0, topM, W, headH);   // repeat the column headings of a table that continues here
      ctx.drawImage(canvas, 0, y, W, end - y, 0, bodyTop, W, end - y);
      const endSec = end < H ? inBody(end) : null;                             // the page ends inside a table: close its frame
      if(endSec){ ctx.strokeStyle = '#16283f'; ctx.lineWidth = 2 * sc; ctx.beginPath(); ctx.moveTo(endSec.x, bodyBottom - sc); ctx.lineTo(endSec.x + endSec.w, bodyBottom - sc); ctx.stroke(); }
      if(dark){                                                                   // a panel split across pages: close it with rounded corners on both pages, like in the app
        const sp = inPanel(y), ep = end < H ? inPanel(end) : null, r = 28 * ((opts && opts.sc) || 1), lw = (opts && opts.sc) || 1;
        const cap_ = (p, yy, top)=>{
          ctx.save();
          const sh = ()=>{ if(top){ ctx.moveTo(p.x, yy + r); ctx.arcTo(p.x, yy, p.x + r, yy, r); ctx.lineTo(p.x + p.w - r, yy); ctx.arcTo(p.x + p.w, yy, p.x + p.w, yy + r, r); }
                           else { ctx.moveTo(p.x, yy - r); ctx.arcTo(p.x, yy, p.x + r, yy, r); ctx.lineTo(p.x + p.w - r, yy); ctx.arcTo(p.x + p.w, yy, p.x + p.w, yy - r, r); } };
          ctx.beginPath(); ctx.rect(p.x - lw, top ? yy - lw : yy - r, p.w + 2 * lw, r + lw);       // black out the square corner outside the arc
          sh(); ctx.lineTo(p.x + p.w, top ? yy + r : yy - r); ctx.closePath();
          ctx.fillStyle = (opts && opts.bg) || '#2f2420'; ctx.fill('evenodd');
          ctx.beginPath(); sh(); ctx.strokeStyle = (opts && opts.edge) || '#604d43'; ctx.lineWidth = lw; ctx.stroke();
          ctx.restore();
        };
        if(sp) cap_(sp, topM, true);
        if(ep) cap_(ep, bodyBottom, false);
      }
      const bin = atob(part.toDataURL('image/jpeg', 0.92).split(',')[1]), bytes = new Uint8Array(bin.length);
      for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      pages.push({ jpeg: bytes, w: W, h: part.height }); y = end;
    }
    return buildPdf(pages);
  }
  async function sharePdf(title, blob, filename){
    const safe = (filename||title||'كشف').replace(/[\\/:*?"<>|]/g,'').trim() || 'كشف';
    const file = new File([blob], safe + '.pdf', { type: 'application/pdf' });
    if(navigator.canShare && navigator.canShare({ files:[file] })){
      try{ await navigator.share({ title, files:[file] }); return; }
      catch(e){ if(e && e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(()=>URL.revokeObjectURL(url), 4000);
    showToast('تم تنزيل ملف PDF لتشاركه يدوياً');
  }
  function renderAuthGate(mode){
    if(location.hash !== '#legacy'){ renderGoogleGate(); return; }   // old email/password form stays reachable only with #legacy (emergency)
    mode = mode || 'login';
    appEl.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="brand-mark" style="margin:0 auto 14px">أ</div>
          <h1 style="text-align:center;margin:0 0 4px">مكة للهواتف الذكية</h1>
          <p class="hint" style="text-align:center;margin-bottom:20px">${mode==='signup' ? 'أنشئ حساباً جديداً للبدء' : 'سجّل الدخول للمتابعة من أي جهاز'}</p>
          <div class="field" style="margin-bottom:12px"><label>البريد الإلكتروني</label><input type="email" id="auth_email" autocomplete="username"></div>
          <div class="field" style="margin-bottom:10px"><label>كلمة المرور</label><input type="password" id="auth_pass" autocomplete="${mode==='signup'?'new-password':'current-password'}"></div>
          <p id="authError" class="hint" style="color:var(--bad);min-height:16px;margin-bottom:10px"></p>
          <button class="btn btn-primary" id="auth_submit_btn" style="width:100%">${mode==='signup' ? 'إنشاء الحساب' : 'دخول'}</button>
          <p class="hint" style="text-align:center;margin:12px 0 8px">أو</p>
          <div id="googleGsi" style="display:flex;justify-content:center;min-height:44px"></div>
          <p class="hint" style="text-align:center;margin-top:8px"><a href="#" id="googleBtn" style="color:var(--muted);text-decoration:underline">طريقة بديلة لدخول Google</a></p>
          <p class="hint" style="text-align:center;margin-top:16px">
            ${mode==='signup' ? 'لديك حساب مسبقاً؟ ' : 'ليس لديك حساب؟ '}
            <a href="#" id="switchMode" style="color:var(--brass);font-weight:700;text-decoration:none">${mode==='signup' ? 'سجّل الدخول' : 'أنشئ حساباً جديداً'}</a>
          </p>
          ${mode==='login' ? '<p class="hint" style="text-align:center;margin-top:4px"><a href="#" id="forgotPass" style="color:var(--muted);text-decoration:underline">نسيت كلمة المرور؟</a></p>' : ''}
        </div>
      </div>
    `;
    document.getElementById("switchMode").addEventListener("click",(e)=>{ e.preventDefault(); renderAuthGate(mode==='signup'?'login':'signup'); });
    const submit = () => {
      const email = document.getElementById("auth_email").value.trim();
      const pass = document.getElementById("auth_pass").value;
      const errEl = document.getElementById("authError");
      errEl.textContent = "";
      if(!email || !pass){ errEl.textContent = "الرجاء تعبئة كل الحقول"; return; }
      const action = mode==='signup'
        ? fbAuth.createUserWithEmailAndPassword(email, pass)
        : fbAuth.signInWithEmailAndPassword(email, pass);
      action.catch(err => { errEl.textContent = translateAuthError(err.code); });
    };
    document.getElementById("auth_submit_btn").addEventListener("click", submit);
    initGoogleSignIn();
    let googleBusy = false;
    document.getElementById("googleBtn").addEventListener("click", (ev)=>{
      ev.preventDefault(); if(googleBusy) return; googleBusy = true;
      const errEl = document.getElementById("authError"); errEl.textContent = "";
      const prov = new firebase.auth.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
      fbAuth.signInWithPopup(prov).catch(err=>{
        if(err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment'){ fbAuth.signInWithRedirect(prov); return; }
        if(err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request'){ errEl.textContent = 'أُغلقت نافذة Google قبل إتمام الدخول — حاول مرة أخرى'; return; }
        errEl.textContent = err.code === 'auth/account-exists-with-different-credential' ? 'هذا البريد مسجّل بطريقة دخول أخرى، سجّل بها أولاً' : translateAuthError(err.code);
      }).finally(()=>{ googleBusy = false; });
    });
    document.getElementById("auth_pass").addEventListener("keydown",(e)=>{ if(e.key==="Enter") submit(); });
    const forgot = document.getElementById("forgotPass");
    if(forgot){
      forgot.addEventListener("click",(e)=>{
        e.preventDefault();
        const email = document.getElementById("auth_email").value.trim();
        if(!email){ document.getElementById("authError").textContent = "اكتب بريدك الإلكتروني أولاً ثم اضغط الرابط"; return; }
        fbAuth.sendPasswordResetEmail(email)
          .then(()=>showToast("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك"))
          .catch(err=>{ document.getElementById("authError").textContent = translateAuthError(err.code); });
      });
    }
  }

  function attachFirestoreListener(uid){
    if(firestoreUnsub) firestoreUnsub();
    const base = db.collection('ledgers').doc(uid);
    const got = { settings:false }; COLS.forEach(c=>got[c]=false);
    let docExisted = false;

    function checkReady(){
      if(Object.values(got).every(Boolean)){
        if(!ready && !docExisted){
          // حساب جديد كلياً: لا مستند إعدادات ولا أي عنصر بأي مجموعة فرعية
          ready = true;
          offerLocalDataImportThenSave();
        } else {
          ready = true;
          saveStatus = 'ok';
          render();
        }
      }
    }
    function onErr(err){
      console.error(err);
      saveStatus = 'error';
      ready = true;
      render();
    }

    const unsubs = [];
    unsubs.push(base.onSnapshot((snap) => {
      if(snap.exists){
        docExisted = true;
        state.settings = Object.assign({overdueDays:45, currency:"₪", showCurrency:true, wrapCells:false}, (snap.data()||{}).settings || {});
      }
      got.settings = true; checkReady();
    }, onErr));

    COLS.forEach(name=>{
      unsubs.push(base.collection(name).onSnapshot((snap) => {
        if(snap.size > 0) docExisted = true;
        const map = {};
        const items = snap.docs.map(d=>{ map[d.id] = d.data(); return d.data(); });
        state[name] = items;
        synced[name] = map;
        got[name] = true; checkReady();
      }, onErr));
    });

    firestoreUnsub = () => unsubs.forEach(fn=>fn());
  }

  // ---------- ترحيل تلقائي لمرة واحدة: من المستند القديم (كل شيء بحقل واحد) إلى مجموعات فرعية ----------
  async function migrateOldDocIfNeeded(uid){
    const base = db.collection('ledgers').doc(uid);
    let snap;
    try{ snap = await base.get(); }catch(e){ console.error(e); return; } // بلا إنترنت: لا نحاول الترحيل الآن، سيُعاد المحاولة بجلسة لاحقة
    if(!snap.exists) return; // حساب جديد كلياً، لا يوجد شيء لترحيله
    const data = snap.data();
    const hasOldArrays = Array.isArray(data.customers) || Array.isArray(data.purchases) || Array.isArray(data.payments) || Array.isArray(data.history);
    if(!hasOldArrays) return; // تم الترحيل مسبقاً (أو حساب جديد بالتصميم الجديد أصلاً)

    async function copyArray(name, arr){
      const items = (arr || []).filter(x=>x && x.id);
      for(let i=0;i<items.length;i+=400){
        const batch = db.batch();
        items.slice(i,i+400).forEach(item=> batch.set(base.collection(name).doc(item.id), item));
        await batch.commit();
      }
    }
    try{
      await copyArray('customers', data.customers);
      await copyArray('purchases', data.purchases);
      await copyArray('payments', data.payments);
      await copyArray('history', data.history);
      // بعد التأكد من نجاح نسخ كل شيء للمجموعات الفرعية، نستبدل المستند الرئيسي
      // بالإعدادات فقط (set بدون merge لحذف الحقول القديمة الضخمة نهائياً)
      await base.set({ settings: data.settings || {} });
    }catch(e){
      console.error('migration failed, will retry next session', e);
      // لا نحذف أي شيء من المستند القديم إذا فشل الترحيل — البيانات القديمة تبقى سليمة كما هي
    }
  }

  function offerLocalDataImportThenSave(){
    // brand-new account: offer to import any data previously stored on this device/browser
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(raw){
        const parsed = JSON.parse(raw);
        const has = (parsed.customers&&parsed.customers.length) || (parsed.purchases&&parsed.purchases.length) || (parsed.payments&&parsed.payments.length);
        if(has && confirm('وجدنا بيانات محفوظة سابقاً على هذا الجهاز، هل تريد استيرادها لهذا الحساب الجديد؟')){
          state.customers = parsed.customers || [];
          state.purchases = parsed.purchases || [];
          state.payments = parsed.payments || [];
          state.settings = Object.assign({overdueDays:45, currency:"₪", showCurrency:true, wrapCells:false}, parsed.settings || {});
          state.history = parsed.history || [];
        }
      }
    }catch(e){ /* ignore */ }
    saveData();
    render();
  }

  // ---------- TOTP login gate (second step, only for accounts with Authenticator enabled) ----------
  let totpVerified = false;
  function renderTotpLoginGate(uid, secret){
    appEl.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="brand-mark" style="margin:0 auto 14px">أ</div>
          <h1 style="text-align:center;margin:0 0 4px">التحقق بخطوتين</h1>
          <p class="hint" style="text-align:center;margin-bottom:20px">أدخل الرمز المكوّن من ٦ أرقام من تطبيق المصادقة (Authenticator) على جهازك</p>
          <div class="field" style="margin-bottom:12px">
            <label>رمز التحقق</label>
            <input type="text" id="totpLoginCode" maxlength="6" inputmode="numeric" dir="ltr" style="text-align:center;letter-spacing:4px;font-size:20px">
          </div>
          <p id="totpLoginError" class="hint" style="color:var(--bad);min-height:16px;margin-bottom:10px"></p>
          <button class="btn btn-primary" id="totpLoginSubmit" style="width:100%">تأكيد</button>
          <p class="hint" style="text-align:center;margin-top:16px"><a href="#" id="totpCancel" style="color:var(--muted);text-decoration:underline">تسجيل الخروج</a></p>
        </div>
      </div>`;
    const submit = async () => {
      const code = document.getElementById("totpLoginCode").value.trim();
      const errEl = document.getElementById("totpLoginError");
      if(!/^\d{6}$/.test(code)){ errEl.textContent = "أدخل رمزاً من ٦ أرقام"; return; }
      const ok = await verifyTotp(secret, code);
      if(!ok){ errEl.textContent = "الرمز غير صحيح، تأكد من ضبط الوقت في جهازك"; return; }
      totpVerified = true;
      await migrateOldDocIfNeeded(uid);
      attachFirestoreListener(uid);
      startHardSessionTimer();
    };
    document.getElementById("totpLoginSubmit").addEventListener("click", submit);
    document.getElementById("totpLoginCode").addEventListener("keydown",(e)=>{ if(e.key==="Enter") submit(); });
    document.getElementById("totpCancel").addEventListener("click",(e)=>{ e.preventDefault(); fbAuth.signOut(); });
  }

  function renderTotpEnrollGate(uid, email){
    const secret = generateTotpSecret();
    appEl.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card">
          <div class="brand-mark" style="margin:0 auto 14px">أ</div>
          <h1 style="text-align:center;margin:0 0 4px">تفعيل التحقق بخطوتين</h1>
          <p class="hint" style="text-align:center;margin-bottom:14px">الدخول بحساب Google يتطلب تطبيق المصادقة. افتح Google Authenticator واختر "إدخال المفتاح يدوياً" وأدخل المفتاح التالي:</p>
          <div class="field" style="margin-bottom:12px">
            <label>المفتاح السري</label>
            <input type="text" readonly value="${secret}" dir="ltr" style="font-family:monospace;letter-spacing:1px;text-align:center" onclick="this.select()">
          </div>
          <div class="field" style="margin-bottom:12px">
            <label>رمز التحقق (٦ أرقام)</label>
            <input type="text" id="totpEnrollCode" maxlength="6" inputmode="numeric" dir="ltr" style="text-align:center;letter-spacing:4px;font-size:20px">
          </div>
          <p id="totpEnrollError" class="hint" style="color:var(--bad);min-height:16px;margin-bottom:10px"></p>
          <button class="btn btn-primary" id="totpEnrollSubmit" style="width:100%">تفعيل ودخول</button>
          <p class="hint" style="text-align:center;margin-top:16px"><a href="#" id="totpEnrollCancel" style="color:var(--muted);text-decoration:underline">تسجيل الخروج</a></p>
        </div>
      </div>`;
    const submit = async () => {
      const code = document.getElementById("totpEnrollCode").value.trim();
      const errEl = document.getElementById("totpEnrollError");
      if(!/^\d{6}$/.test(code)){ errEl.textContent = "أدخل رمزاً من ٦ أرقام"; return; }
      if(!(await verifyTotp(secret, code))){ errEl.textContent = "الرمز غير صحيح، تأكد من ضبط الوقت في جهازك"; return; }
      try{
        await db.collection('ledgers').doc(uid).set({ settings: { totpEnabled: true, totpSecret: secret } }, { merge: true });
      }catch(e){ errEl.textContent = "تعذّر حفظ الإعداد، تحقق من الاتصال"; return; }
      totpVerified = true;
      await migrateOldDocIfNeeded(uid);
      attachFirestoreListener(uid);
      startHardSessionTimer();
    };
    document.getElementById("totpEnrollSubmit").addEventListener("click", submit);
    document.getElementById("totpEnrollCode").addEventListener("keydown",(e)=>{ if(e.key==="Enter") submit(); });
    document.getElementById("totpEnrollCancel").addEventListener("click",(e)=>{ e.preventDefault(); fbAuth.signOut(); });
  }

  fbAuth.getRedirectResult().catch(err=>{ showToast(translateAuthError(err.code)); });
  fbAuth.onAuthStateChanged((user) => {
    if(user){
      db.collection('ledgers').doc(user.uid).get().then((snap)=>{
        const settings = (snap.exists && snap.data().settings) || {};        const isGoogle = user.providerData.some(p=>p.providerId==='google.com');
        { const gp = user.providerData.find(p=>p.providerId==='google.com');
          if(gp && ALLOWED_EMAILS.indexOf((gp.email||'').toLowerCase()) < 0){ fbAuth.signOut(); showToast('هذا الحساب غير مصرّح له بالدخول'); return; } }
        if(false){   // in-app authenticator gate removed: Google does the verification
          renderTotpLoginGate(user.uid, settings.totpSecret);        } else if(false){
          renderTotpEnrollGate(user.uid, user.email);
        } else {
          totpVerified = true;
          migrateOldDocIfNeeded(user.uid).then(()=>{
            attachFirestoreListener(user.uid);
            startHardSessionTimer();
          });
        }
      }).catch(()=>{
        // offline or read error: don't lock the account out, proceed normally
        totpVerified = true;
        attachFirestoreListener(user.uid);
        startHardSessionTimer();
      });
    } else {
      if(firestoreUnsub){ firestoreUnsub(); firestoreUnsub = null; }
      stopHardSessionTimer();
      totpVerified = false;
      incomeListUnlocked = false;
      ready = false;
      renderAuthGate('login');
    }
  });

    const INACTIVITY_LIMIT_MS = 10 * 60 * 1000;
  const MAX_SESSION_MS = 30 * 60 * 1000;
  const SESSION_START_KEY = 'authSessionStartAt';
  const LAST_ACTIVE_KEY = 'authLastActiveAt';
  let sessionTimer = null, activityBound = false, lastActivityWrite = 0;
  function markActivity(){
    if(!sessionTimer) return;
    const now = Date.now();
    if(now - lastActivityWrite < 1000) return;
    lastActivityWrite = now;
    localStorage.setItem(LAST_ACTIVE_KEY, String(now));
  }
  function checkSession(){
    const now = Date.now();
    const start = parseInt(localStorage.getItem(SESSION_START_KEY), 10);
    const last = parseInt(localStorage.getItem(LAST_ACTIVE_KEY), 10);
    if(start && now - start >= MAX_SESSION_MS){ fbAuth.signOut(); showToast("انتهت الجلسة بعد ٣٠ دقيقة من الاستخدام"); return; }
    if(last && now - last >= INACTIVITY_LIMIT_MS){ fbAuth.signOut(); showToast("تم تسجيل الخروج لعدم النشاط ١٠ دقائق"); }
  }
  function startHardSessionTimer(){
    if(sessionTimer) clearInterval(sessionTimer);
    const now = Date.now();
    if(!parseInt(localStorage.getItem(SESSION_START_KEY), 10)) localStorage.setItem(SESSION_START_KEY, String(now));
    if(!parseInt(localStorage.getItem(LAST_ACTIVE_KEY), 10)) localStorage.setItem(LAST_ACTIVE_KEY, String(now));
    if(!activityBound){
      ['click','keydown','touchstart','scroll','mousemove','input'].forEach(ev=>window.addEventListener(ev, markActivity, {passive:true, capture:true}));
      activityBound = true;
    }
    sessionTimer = setInterval(checkSession, 15000);
    checkSession();
  }
  function stopHardSessionTimer(){
    if(sessionTimer){ clearInterval(sessionTimer); sessionTimer = null; }
    localStorage.removeItem(SESSION_START_KEY);
    localStorage.removeItem(LAST_ACTIVE_KEY);
  }

  const appEl = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  function showToast(msg){ toastEl.textContent = msg; toastEl.classList.add("show"); setTimeout(()=>toastEl.classList.remove("show"), 2200); }

  // ---------- generic share-to-outside-apps helper (WhatsApp, etc.) ----------
  async function shareText(title, text){
    if(navigator.share){
      try{ await navigator.share({ title, text }); return; }
      catch(e){ if(e && e.name === 'AbortError') return; /* fall through to clipboard on other errors */ }
    }
    try{
      await navigator.clipboard.writeText(text);
      showToast("لا تتوفر مشاركة مباشرة على هذا الجهاز — تم نسخ النص لتشاركه يدوياً");
    }catch(e){
      showToast("تعذّرت المشاركة على هذا الجهاز");
    }
  }

  // ---------- render a title + lines of text into a PNG image (for sharing as an image) ----------
  async function textToImageBlob(title, lines){
    try{ if(document.fonts && document.fonts.ready) await document.fonts.ready; }catch(e){}
    const width = 720;
    const lineHeight = 30;
    const padding = 26;
    const titleHeight = 46;
    const height = padding*2 + titleHeight + Math.max(1,lines.length)*lineHeight;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0,0,width,height);
    ctx.fillStyle = '#16283f';
    ctx.fillRect(0,0,width,6);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#16283f';
    ctx.font = "bold 22px system-ui, 'Noto Sans Arabic', Arial, sans-serif";
    ctx.fillText(title, width-padding, padding+6);
    ctx.strokeStyle = '#ddd3ba';
    ctx.beginPath();
    ctx.moveTo(padding, padding+titleHeight-8);
    ctx.lineTo(width-padding, padding+titleHeight-8);
    ctx.stroke();
    ctx.font = "15px system-ui, 'Noto Sans Arabic', Arial, sans-serif";
    ctx.fillStyle = '#1c2430';
    let y = padding + titleHeight;
    for(const line of lines){
      ctx.fillText(line, width-padding, y);
      y += lineHeight;
    }
    return new Promise(resolve=> canvas.toBlob(resolve, 'image/png'));
  }

  // ---------- share a PNG blob as a file with other apps outside the system ----------
  async function shareBlob(title, blob, filename){
    const safeName = (filename||title||'مشاركة').replace(/[\\/:*?"<>|]/g,'').trim() || 'مشاركة';
    const file = new File([blob], safeName + '.png', {type:'image/png'});
    if(navigator.canShare && navigator.canShare({files:[file]})){
      try{ await navigator.share({ title, files:[file] }); return; }
      catch(e){ if(e && e.name === 'AbortError') return; }
    }
    if(navigator.share){
      try{ await navigator.share({ title }); return; }
      catch(e){ if(e && e.name === 'AbortError') return; }
    }
    // fallback: download the image so it can be shared manually
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = safeName + '.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url), 4000);
    showToast("لا تتوفر مشاركة مباشرة على هذا الجهاز — تم تنزيل الصورة لتشاركها يدوياً");
  }

  // ---------- share a title + lines of text as a plain generated image ----------
  async function shareImage(title, lines, filename){
    let blob;
    try{ blob = await textToImageBlob(title, lines); }
    catch(e){ showToast("تعذّر إنشاء صورة المشاركة"); return; }
    if(!blob){ showToast("تعذّر إنشاء صورة المشاركة"); return; }
    await shareBlob(title, blob, filename);
  }

  // ---------- temporarily remove height caps / scrollbars so a full capture includes every row, ----------
  // even when the content is longer than the box normally shows on screen (restored right after).
  function expandScrollAreas(root){
    const targets = [root, ...root.querySelectorAll('.table-wrap, .diff-box')];
    const saved = targets.map(el=>({ el, maxHeight: el.style.maxHeight, overflow: el.style.overflow, overflowY: el.style.overflowY, height: el.style.height }));
    targets.forEach(el=>{ el.style.maxHeight = 'none'; el.style.overflow = 'visible'; el.style.overflowY = 'visible'; el.style.height = 'auto'; });
    return () => saved.forEach(s=>{ s.el.style.maxHeight = s.maxHeight; s.el.style.overflow = s.overflow; s.el.style.overflowY = s.overflowY; s.el.style.height = s.height; });
  }

  // ---------- share an on-screen element as an image, exactly as it appears in the app ----------
  async function shareBlobs(title, blobs, filename){
    if(blobs.length === 1) return shareBlob(title, blobs[0], filename);
    const safe = (filename||title||'مشاركة').replace(/[\\/:*?"<>|]/g,'').trim() || 'مشاركة';
    const files = blobs.map((bl,i)=>new File([bl], safe + '-' + (i+1) + '.png', {type:'image/png'}));
    if(navigator.canShare && navigator.canShare({files})){
      try{ await navigator.share({ title, files }); return; }
      catch(e){ if(e && e.name === 'AbortError') return; }
    }
    files.forEach(fl=>{ const url = URL.createObjectURL(fl); const a = document.createElement('a'); a.href = url; a.download = fl.name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(()=>URL.revokeObjectURL(url), 4000); });
    showToast("لا تتوفر مشاركة مباشرة على هذا الجهاز — تم تنزيل الصور لتشاركها يدوياً");
  }
  const normNum = v => String(v).replace(/[٠-٩]/g, d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[^\d.]/g, '');
  function drawStmtFrames(canvas, f){
    const ctx = canvas.getContext('2d'), sc = f.sc;
    const rr = (x, y, w, h, r)=>{ ctx.beginPath(); ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.arcTo(x+w, y, x+w, y+r, r); ctx.lineTo(x+w, y+h-r);
      ctx.arcTo(x+w, y+h, x+w-r, y+h, r); ctx.lineTo(x+r, y+h); ctx.arcTo(x, y+h, x, y+h-r, r); ctx.lineTo(x, y+r); ctx.arcTo(x, y, x+r, y, r); ctx.closePath(); };
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);   // html2canvas leaves its own scale/translate on the context: reset it so we draw in plain image pixels
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#16283f'; ctx.lineWidth = 2 * sc;                       // every section: same dark rounded frame
    f.boxes.forEach(b=>{ rr(b.x + sc, b.y + sc, b.w - 2*sc, b.h - 2*sc, 11 * sc); ctx.stroke(); });
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2 * sc;                       // outer golden double frame (line, gap, line)
    rr(sc, sc, f.w - 2*sc, f.h - 2*sc, 19 * sc); ctx.stroke();
    rr(5*sc, 5*sc, f.w - 10*sc, f.h - 10*sc, 15 * sc); ctx.stroke();
    ctx.restore();
  }
  async function shareElementAsImage(title, element, filename){
    if(typeof html2canvas !== 'function'){ showToast("تعذّر تحميل أداة التصوير — تحقق من اتصالك بالإنترنت"); return; }
    const needsPages = element.scrollHeight > element.clientHeight + 2;   // it needed scrolling on the phone = more than one page -> PDF
    const hadWrap = document.body.classList.contains('wrap-cells');
    document.body.classList.add('wrap-cells');            // every cell shown in full, no "…" truncation
    const restore = expandScrollAreas(element);           // no height caps / scrollbars
    let canvas, cuts = [], frames = null, pdfOpts = null;
    const isStmt = element.classList.contains('stmt-modal');
    if(element.classList.contains('stmt-ui')) element.classList.add('capturing');
    if(element.classList.contains('cc')) element.classList.add('cc-cap');   // compact card: real border instead of the inset shadow, normal digits (html2canvas draws both wrongly)
    if(isStmt) element.classList.add('capturing');   // CSS borders are hidden while capturing; they are drawn on the image instead
    try{
      const w0 = element.offsetWidth || 1, h0 = element.scrollHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const sc = Math.max(1, Math.min(dpr, Math.sqrt(14e6 / (w0 * h0))));
      const top = element.getBoundingClientRect().top;
      cuts = Array.prototype.map.call(element.querySelectorAll('tbody tr, .stmt-sum, .stmt-sec'), r=>(r.getBoundingClientRect().bottom - top) * sc);
      if(element.classList.contains('stmt-ui')){
        const er0 = element.getBoundingClientRect();
        const pans = Array.prototype.map.call(element.querySelectorAll('.su-p'), b=>{ const r = b.getBoundingClientRect(); return { x:(r.left - er0.left) * sc, y:(r.top - er0.top) * sc, w: r.width * sc, h: r.height * sc }; });
        const rowCuts = Array.prototype.map.call(element.querySelectorAll('.su-row'), r=>(r.getBoundingClientRect().bottom - top) * sc)
          .filter(c=>{ const p = pans.find(q=>c > q.y && c < q.y + q.h); return p && (p.y + p.h - c) > 26 * sc && (c - p.y) > 26 * sc; });   // never leave a sliver of a panel alone on a page
        cuts = rowCuts.concat(pans.map(p=>p.y + p.h));
        const lightUi = document.documentElement.getAttribute('data-theme') === 'light';
        const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
        pdfOpts = { dark:true, sc, panels:pans, prefer:[], bg: lightUi ? '#f2f2f2' : (cssv('--sx-bg') || '#000000'), edge: lightUi ? '#d0d0d0' : (cssv('--sx-edge') || '#3a3a3c') };
      }
      if(isStmt){
        const er = element.getBoundingClientRect();
        frames = { sc, w: er.width * sc, h: er.height * sc, boxes: Array.prototype.map.call(element.querySelectorAll('.stmt-sum, .stmt-sec'), b=>{
          const r = b.getBoundingClientRect(), th = b.querySelector('thead'); return { x:(r.left - er.left) * sc, y:(r.top - er.top) * sc, w: r.width * sc, h: r.height * sc, headBottom: th ? (th.getBoundingClientRect().bottom - er.top) * sc : 0 }; }) };
      }
      canvas = await html2canvas(element, { backgroundColor: element.classList.contains('stmt-ui') ? (document.documentElement.getAttribute('data-theme') === 'light' ? '#f2f2f2' : (getComputedStyle(document.documentElement).getPropertyValue('--sx-bg').trim() || '#000000')) : (element.classList.contains('cc') ? (getComputedStyle(document.body).backgroundColor || '#ffffff') : '#fffdf8'), scale: sc, useCORS: true, windowWidth: document.documentElement.clientWidth || undefined });
    }catch(e){ element.classList.remove('capturing'); element.classList.remove('cc-cap'); restore(); if(!hadWrap) document.body.classList.remove('wrap-cells'); showToast("تعذّر إنشاء الصورة"); return; }
    element.classList.remove('capturing'); element.classList.remove('cc-cap'); restore(); if(!hadWrap) document.body.classList.remove('wrap-cells');
    if(frames) drawStmtFrames(canvas, frames);
    if(needsPages){
      try{ await sharePdf(title, canvasToPdf(canvas, cuts, frames, pdfOpts), filename); return; }
      catch(e){ console.error(e); }                       // if the PDF fails for any reason, fall back to images below
    }
    const MAX = 12000, blobs = [];
    for(let y = 0; y < canvas.height; y += MAX){
      const h = Math.min(MAX, canvas.height - y), part = document.createElement('canvas');
      part.width = canvas.width; part.height = h;
      part.getContext('2d').drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      blobs.push(await new Promise(r=>part.toBlob(r, 'image/png')));
    }
    if(blobs.some(x=>!x)){ showToast("تعذّر إنشاء الصورة"); return; }
    await shareBlobs(title, blobs, filename);
  }
  // بطاقة مختصرة (عملاء/موردين): إزاحة البطاقة نحو اليمين تشارك صورتها، والضغطة الواحدة تفتح التفاصيل كما كانت
  (function(){
    let st = null, lastSwipe = 0;
    const SEL = '.customer-card.cc[data-opencustomer],.customer-card.cc[data-opensup]';
    const reset = (c, anim)=>{ c.style.transition = anim ? 'transform .2s ease' : 'none'; c.style.transform = ''; };
    document.addEventListener('pointerdown', e=>{
      const c = e.target.closest && e.target.closest(SEL);
      if(!c || (e.pointerType === 'mouse' && e.button !== 0)){ st = null; return; }
      st = { c, x:e.clientX, y:e.clientY, dx:0, go:false };
    }, true);
    document.addEventListener('pointermove', e=>{
      if(!st) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if(!st.go){
        if(Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)){ st = null; return; }   // vertical scroll
        if(dx > 14 && dx > Math.abs(dy) * 1.5) st.go = true;
      }
      if(st.go){ st.dx = Math.max(0, dx); st.c.style.transition = 'none'; st.c.style.transform = 'translateX(' + Math.min(st.dx, 140) + 'px)'; }
    }, true);
    const finish = (e, cancelled)=>{
      if(!st) return;
      const s = st; st = null;
      if(!s.go) return;
      lastSwipe = Date.now();
      reset(s.c, true);
      if(cancelled || s.dx < 90) return;
      try{ if(navigator.vibrate && hapticOn()) navigator.vibrate(10); }catch(err){}
      const nm = dispName(s.c.dataset.opencustomer || s.c.dataset.opensup || 'بطاقة');
      setTimeout(()=>shareElementAsImage(nm, s.c, nm + '.png'), 230);
    };
    document.addEventListener('pointerup', e=>finish(e, false), true);
    document.addEventListener('pointercancel', e=>finish(e, true), true);
    document.addEventListener('click', e=>{   // a swipe must not also open the card
      if(Date.now() - lastSwipe < 500 && e.target.closest && e.target.closest(SEL)){ e.stopPropagation(); e.preventDefault(); }
    }, true);
  })();
  function uid(p){ return (p||'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,9); }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  const OLD_SFX = /\s*-\s*ما قبل 2023\s*$/;
  const dispName = n => String(n==null?'':n).replace(OLD_SFX,'');
  const isOldName = n => OLD_SFX.test(String(n==null?'':n));
  const noteWithOld = (name, notes) => [isOldName(name) ? 'ما قبل 2023' : '', notes || ''].filter(Boolean).join(' · ');
  function fmtDate(d){ if(!d) return "—"; const dt=new Date(d); if(isNaN(dt)) return "—";
    return dt.toLocaleDateString('en-GB', {year:'numeric', month:'2-digit', day:'2-digit'}); }
  function fmtDateTime(d){ if(!d) return "—"; const dt=new Date(d); if(isNaN(dt)) return "—";
    return dt.toLocaleDateString('en-GB', {year:'numeric', month:'2-digit', day:'2-digit'}) + ' ' + dt.toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'}); }
  function fmtTimeOnly(d){ const dt=new Date(d); if(isNaN(dt)) return "—"; return dt.toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'}); }
  function num(n){ n = Number(n)||0; return n.toLocaleString('en-US', {maximumFractionDigits:2}); }
  function money(n){ return state.settings.showCurrency===false ? num(n) : num(n) + ' ' + state.settings.currency; }
  function daysSince(dateStr){ if(!dateStr) return Infinity; const d=new Date(dateStr); if(isNaN(d)) return Infinity;
    return Math.floor((Date.now()-d.getTime())/86400000); }

  // ---------- storage ----------
  // كل نوع بيانات محفوظ في مجموعة فرعية مستقلة (وليس حقلاً داخل مستند واحد) لتفادي
  // حد Firestore الصارم البالغ 1 ميغابايت لكل مستند. saveData() تقارن الحالة الحالية
  // بآخر نسخة معروفة من السيرفر (synced) وتكتب فقط ما تغيّر فعلياً.
  // Real-time updates arrive automatically via attachFirestoreListener()'s onSnapshot above.
  function diffAgainstSynced(current, syncedMap){
    const upserts = [], deletes = [], seen = new Set();
    (current||[]).forEach(item=>{
      if(!item || !item.id) return;
      seen.add(item.id);
      const prev = syncedMap[item.id];
      if(!prev || JSON.stringify(prev) !== JSON.stringify(item)) upserts.push(item);
    });
    Object.keys(syncedMap||{}).forEach(id=>{ if(!seen.has(id)) deletes.push(id); });
    return { upserts, deletes };
  }
  async function commitCollectionDiff(colRef, current, syncedMap){
    const { upserts, deletes } = diffAgainstSynced(current, syncedMap);
    if(upserts.length === 0 && deletes.length === 0) return;
    const ops = upserts.map(item => ({ set: [colRef.doc(item.id), item] }))
      .concat(deletes.map(id => ({ del: colRef.doc(id) })));
    for(let i=0; i<ops.length; i+=400){ // حد Firestore: 500 عملية كتابة كحد أقصى لكل batch
      const batch = db.batch();
      ops.slice(i, i+400).forEach(op=>{ op.set ? batch.set(op.set[0], op.set[1]) : batch.delete(op.del); });
      await batch.commit();
    }
  }
  async function saveData(){
    const user = fbAuth.currentUser;
    if(!user) return;
    try{
      const base = db.collection('ledgers').doc(user.uid);
      await base.set({ settings: state.settings }, { merge: true });
      await commitCollectionDiff(base.collection('customers'), state.customers, synced.customers);
      await commitCollectionDiff(base.collection('purchases'), state.purchases, synced.purchases);
      await commitCollectionDiff(base.collection('payments'), state.payments, synced.payments);
      await commitCollectionDiff(base.collection('history'), state.history, synced.history);
      for(const nm of ['accounts','supplierTx','inventory','cheques','suppliers']) await commitCollectionDiff(base.collection(nm), state[nm], synced[nm]);
      if(saveStatus !== 'ok'){ saveStatus = 'ok'; render(); }
    }catch(e){
      console.error(e);
      if(saveStatus !== 'error'){ saveStatus = 'error'; render(); }
    }
  }

  // ---------- change history / archive ----------
  function logHistory(entityType, action, before, after){
    if(!state.history) state.history = [];
    state.history.push({
      id: uid('hist'),
      entityType, // 'customer' | 'sale' | 'receipt'
      action,     // 'create' | 'update' | 'delete'
      before: before || null,
      after: after || null,
      at: new Date().toISOString(),
    });
    // keep the log from growing without bound
    if(state.history.length > 2000) state.history = state.history.slice(-2000);
  }

  // ---------- customer lookups ----------
  function findCustomer(name){
    const key = (name||"").trim();
    return state.customers.find(c => c.name === key);
  }
  function ensureCustomerExists(name, phone){
    const key = (name||"").trim();
    if(!key) return;
    let c = findCustomer(key);
    if(!c){
      c = { id: uid('cus'), name:key, phone: phone||"", address:"", notes:"",
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      state.customers.push(c);
      logHistory('customer', 'create', null, Object.assign({}, c));
    } else if(phone && !c.phone){
      const before = Object.assign({}, c);
      c.phone = phone; c.updatedAt = new Date().toISOString();
      logHistory('customer', 'update', before, Object.assign({}, c));
    }
  }
  function allCustomerNames(){
    const names = new Set(state.customers.map(c=>c.name));
    state.purchases.forEach(p=>names.add(p.customerName));
    state.payments.forEach(p=>names.add(p.customerName));
    return Array.from(names).filter(Boolean).sort();
  }

  // ---------- derived accounts ----------
  function stampCustomerIds(){
    const byName = {}; state.customers.forEach(c=>{ byName[c.name] = c.id; });
    let changed = false;
    ['purchases','payments'].forEach(k=>state[k].forEach(r=>{
      if(!r.customerId && byName[r.customerName]){ r.customerId = byName[r.customerName]; changed = true; }
    }));
    const mx = (arr, pre) => arr.reduce((m,v)=>{ const r = new RegExp('^'+pre+'(\\d+)$').exec(v||''); return r ? Math.max(m, +r[1]) : m; }, 0);
    let cn = mx(state.customers.map(c=>c.code), 'C'), pn = mx(state.purchases.map(p=>p.itemCode), 'I');
    state.customers.filter(c=>!c.code).sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||'') || a.name.localeCompare(b.name,'ar'))
      .forEach(c=>{ c.code = 'C' + String(++cn).padStart(5,'0'); changed = true; });
    state.purchases.filter(p=>!p.itemCode).sort((a,b)=>(a.date||'').localeCompare(b.date||'') || (a.createdAt||'').localeCompare(b.createdAt||'') || (a.id||'').localeCompare(b.id||''))
      .forEach(p=>{ p.itemCode = 'I' + String(++pn).padStart(5,'0'); changed = true; });
    if(syncSalePurchases()) changed = true;
    if(stampDocCodes()) changed = true;
    if(changed) saveData();
  }
  // ---------- أرقام مميزة لا تتكرر ----------
  // فاتورة مبيعات S / فاتورة مشتريات B / سند قبض R / سند صرف P  =  حرف + سنة(2) + شهر(2) - تسلسل الشهر   مثال: S2612-001
  // المورّد V00001 ، جهاز المخزون D00001 ، (العميل C00001 ورمز المنتج في كل بيعة I00001 موجودان سابقاً)
  // أي رقم مكرر يُلغى تلقائياً ويُعاد إصداره، فلا يتكرر رقم أبداً
  function stampDocCodes(){
    let changed = false;
    const nowYm = () => { const t = new Date().toISOString(); return t.slice(2,4) + t.slice(5,7); };
    const ym = d => { const m = /^(\d{4})-(\d{2})/.exec(String(d||'').slice(0,10)); return m ? m[1].slice(2) + m[2] : nowYm(); };
    const series = (list, prefix, dateOf) => {
      const re = new RegExp('^' + prefix + '(\\d{4})-(\\d+)$'), used = new Set(), seq = {};
      list.forEach(r=>{ const c = r.code; if(!c) return;
        if(used.has(c)){ r.code = ''; changed = true; return; }
        used.add(c); const m = re.exec(c); if(m) seq[m[1]] = Math.max(seq[m[1]]||0, +m[2]); });
      list.filter(r=>!r.code).sort((x,y)=>String(dateOf(x)||'').slice(0,10).localeCompare(String(dateOf(y)||'').slice(0,10)) || (x.createdAt||'').localeCompare(y.createdAt||'') || (x.id||'').localeCompare(y.id||''))
        .forEach(r=>{ const k = ym(dateOf(r)); seq[k] = (seq[k]||0) + 1; r.code = prefix + k + '-' + String(seq[k]).padStart(3,'0'); changed = true; });
    };
    const flat = (list, field, prefix, order) => {
      const re = new RegExp('^' + prefix + '(\\d+)$'), used = new Set(); let mx = 0;
      list.forEach(r=>{ const c = r[field]; if(!c) return;
        if(used.has(c)){ r[field] = ''; changed = true; return; }
        used.add(c); const m = re.exec(c); if(m) mx = Math.max(mx, +m[1]); });
      list.filter(r=>!r[field]).sort(order).forEach(r=>{ r[field] = prefix + String(++mx).padStart(5,'0'); changed = true; });
    };
    if(!state.supplierTx) state.supplierTx = [];
    if(!state.suppliers) state.suppliers = [];
    if(!state.inventory) state.inventory = [];
    const stx = state.supplierTx;
    series(state.purchases, 'S', r=>r.date);
    series(state.payments, 'R', r=>r.date);
    series(stx.filter(t=>t.type==='purchase'), 'B', r=>r.date);
    series(stx.filter(t=>t.type==='payment'), 'P', r=>r.date);
    // كل مورّد يظهر في الحركات أو المخزون يصير له سجل ثابت ورقم (المعرّف مشتق من الاسم كي لا يتكرر لو فُتح البرنامج على جهازين)
    const have = new Set(state.suppliers.map(x=>x.name));
    const names = new Set(); stx.forEach(t=>{ if(t.supplier) names.add(t.supplier); }); state.inventory.forEach(i=>{ if(i.supplier) names.add(i.supplier); });
    names.forEach(nm=>{ if(!have.has(nm)){ have.add(nm); state.suppliers.push({ id: 'sup_' + Array.from(nm).map(c=>c.codePointAt(0).toString(16)).join('_'), name: nm }); changed = true; } });
    flat(state.suppliers, 'code', 'V', (x,y)=>String(x.name||'').localeCompare(String(y.name||''),'ar'));
    flat(state.inventory, 'itemCode', 'D', (x,y)=>String(x.date||'').localeCompare(String(y.date||'')) || (x.id||'').localeCompare(y.id||''));
    return changed;
  }
  // cached wrapper: recompute only when the data actually changed (fixes slow re-render on every keystroke)
  let _accCache = null, _accSig = '';
  function computeAccounts(){
    const mx = a => a.reduce((m,x)=> (x.updatedAt||'') > m ? (x.updatedAt||'') : m, '');
    const sig = [state.purchases.length, state.payments.length, state.customers.length,
      mx(state.purchases), mx(state.payments), mx(state.customers), state.settings.overdueDays].join('|');
    if(_accCache && sig === _accSig) return _accCache;
    _accSig = sig; _accCache = computeAccountsRaw(); return _accCache;
  }
  function computeAccountsRaw(){
    const map = new Map();
    function get(name){
      const key = (name||"").trim() || "(بدون اسم)";
      if(!map.has(key)){
        const cust = findCustomer(key);
        map.set(key, {
          name:key, code: cust?cust.code:"", phone: cust?cust.phone:"", address: cust?cust.address:"", notes: cust?cust.notes:"",
          totalDebit:0, totalCredit:0, totalProfit:0,
          firstPurchase:null, lastActivity:null, lastPayment:null, purCount:0, payCount:0
        });
      }
      return map.get(key);
    }
    for(const p of state.purchases){
      const c = get(p.customerName);
      c.totalDebit += Number(p.price)||0;
      c.totalProfit += Number(p.profit)||0;
      c.purCount++;
      if(!c.firstPurchase || new Date(p.date) < new Date(c.firstPurchase)) c.firstPurchase = p.date;
      if(!c.lastPurchase || new Date(p.date) > new Date(c.lastPurchase)){ c.lastPurchase = p.date; c.lastPurchaseAmt = Number(p.price)||0; }
      if(!c.lastActivity || new Date(p.date) > new Date(c.lastActivity)) c.lastActivity = p.date;
    }
    for(const p of state.payments){
      const c = get(p.customerName);
      c.totalCredit += Number(p.amount)||0;
      c.payCount++;
      if(isCashReceipt(p) && (!c.lastPayment || new Date(p.date) > new Date(c.lastPayment))){ c.lastPayment = p.date; c.lastPaymentAmt = Number(p.amount)||0; }
      if(!c.lastActivity || new Date(p.date) > new Date(c.lastActivity)) c.lastActivity = p.date;
    }
    // include customers with zero activity too
    state.customers.forEach(cust => get(cust.name));
    const list = Array.from(map.values()).map(c=>{
      c.balance = c.totalDebit - c.totalCredit;
      c.collectedProfit = c.totalDebit > 0 ? c.totalProfit * Math.min(1, c.totalCredit/c.totalDebit) : 0;
      c.overdue = c.balance > 0.009 && daysSince(c.lastActivity) > (state.settings.overdueDays||45);
      c.paidOff = c.balance <= 0.009 && c.totalDebit > 0;
      c.hasPending = c.balance > 0.009;
      return c;
    });
    list.sort((a,b)=>(b.lastActivity||"").localeCompare(a.lastActivity||""));
    return list;
  }

  function datalistNames(id){
    return `<datalist id="${id}">${allCustomerNames().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`;
  }

  // ---------- shared customer/month/year filtering (used by every transactions screen) ----------
  function applyTxFilter(rows, filterObj, dateField){
    dateField = dateField || 'date';
    let out = rows;
    if(filterObj.customer){ const q = filterObj.customer.trim().toLowerCase(); out = out.filter(p=>(p.customerName||'').toLowerCase().includes(q) || (p.code||'').toLowerCase().includes(q) || (p.itemCode||'').toLowerCase().includes(q)); }
    if(filterObj.year) out = out.filter(p=>{ const d=new Date(p[dateField]); return !isNaN(d) && String(d.getFullYear())===filterObj.year; });
    if(filterObj.month) out = out.filter(p=>{ const d=new Date(p[dateField]); return !isNaN(d) && String(d.getMonth()+1)===filterObj.month; });
    if(filterObj.period){ const n = new Date(); out = out.filter(p=>{ const d=new Date(p[dateField]); return !isNaN(d) && d.getFullYear()===n.getFullYear() && (filterObj.period==='year' || d.getMonth()===n.getMonth()); }); }
    return out;
  }
  function txYearsFromDates(rows, dateField){
    dateField = dateField || 'date';
    return Array.from(new Set(rows.map(p=>{ const d=new Date(p[dateField]); return isNaN(d)?null:d.getFullYear(); }).filter(Boolean))).sort((a,b)=>b-a);
  }
  function monthYearFilterRow(prefix, filterObj, customerNames, years, includeCustomer){
    const hasFilter = !!(filterObj.customer || filterObj.month || filterObj.year);
    return `
      <div class="filters-row">
        ${includeCustomer ? `<div class="field">
          <label>العميل</label>
          <input type="text" id="${prefix}CustomerFilter" list="${prefix}CustomerFilterList" placeholder="كل العملاء" value="${esc(filterObj.customer||'')}">
          <datalist id="${prefix}CustomerFilterList">${customerNames.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
        </div>` : ''}
        <div class="field">
          <label>الشهر</label>
          <select id="${prefix}MonthFilter">
            <option value="">كل الشهور</option>
            ${Array.from({length:12},(_,i)=>i+1).map(m=>`<option value="${m}" ${filterObj.month===String(m)?'selected':''}>${String(m).padStart(2,'0')}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>السنة</label>
          <select id="${prefix}YearFilter">
            <option value="">كل السنوات</option>
            ${years.map(y=>`<option value="${y}" ${filterObj.year===String(y)?'selected':''}>${y}</option>`).join('')}
          </select>
        </div>
        ${hasFilter ? `<div class="field"><label>&nbsp;</label><button class="btn-clear-blue" id="${prefix}ClearFilterBtn">إلغاء الفلترة</button></div>` : ''}
      </div>`;
  }
  function attachTxFilterListeners(prefix, filterObj, includeCustomer){
    if(includeCustomer){
      const c = document.getElementById(prefix+"CustomerFilter");
      if(c) c.addEventListener("input",(e)=>{ filterObj.customer = e.target.value; render(); });
    }
    const m = document.getElementById(prefix+"MonthFilter");
    if(m) m.addEventListener("change",(e)=>{ filterObj.month = e.target.value; render(); });
    const y = document.getElementById(prefix+"YearFilter");
    if(y) y.addEventListener("change",(e)=>{ filterObj.year = e.target.value; render(); });
    const clr = document.getElementById(prefix+"ClearFilterBtn");
    if(clr) clr.addEventListener("click", ()=>{ filterObj.customer=''; filterObj.month=''; filterObj.year=''; render(); });
  }

  // ---------- shared column visibility (synced across every screen that has the column) ----------
  // Single master list — controlled exclusively from the Settings page.
  const COLUMN_FIELDS = [
    {key:'date', label:'التاريخ (البيع / القبض)'},
    {key:'product', label:'المنتج'},
    {key:'price', label:'السعر'},
    {key:'cost', label:'التكلفة (قائمة الدخل)'},
    {key:'profit', label:'الربح (قائمة الدخل)'},
    {key:'supplier', label:'المورّد (قائمة الدخل)'},
    {key:'amount', label:'المبلغ'},
    {key:'createdAt', label:'تاريخ الإنشاء'},
    {key:'phone', label:'رقم الهاتف (بيانات العملاء)'},
    {key:'notes', label:'ملاحظات'},
    {key:'actions', label:'أيقونات التعديل والحذف'},
  ];
  function colVisible(key){
    return !(state.settings.columns && state.settings.columns[key]===false);
  }

  function renderColumnsSettingsCard(){
    return `
      <div class="card">
        <div class="card-head"><h2>عرض الجداول</h2></div>
        <div class="field" style="max-width:360px;margin-bottom:16px">
          <label>التفاف النص داخل الجداول</label>
          <select id="wrapCellsInput">
            <option value="no" ${!state.settings.wrapCells?'selected':''}>عرض في سطر واحد مع قص الزائد (…)</option>
            <option value="yes" ${state.settings.wrapCells?'selected':''}>التفاف النص وعرضه كاملاً على عدة أسطر</option>
          </select>
          <div class="hint tip">يُطبَّق تلقائياً على جميع الجداول في كل الشاشات (العملاء، المبيعات، المقبوضات، التقارير...).</div>
        </div>
        <div class="card-head" style="margin-bottom:10px"><h2 style="font-size:14.5px">التحكم بعرض الأعمدة</h2></div>
        <p class="hint tip" style="margin-bottom:12px">إخفاء أو إظهار أي عمود يُطبَّق تلقائياً على كل الشاشات التي تحتوي على نفس العمود.</p>
        <div class="grid2">
          ${COLUMN_FIELDS.map(f=>`
            <label style="display:flex;align-items:center;gap:8px;margin-bottom:10px;cursor:pointer">
              <input type="checkbox" data-colkey="${f.key}" ${colVisible(f.key)?'checked':''}> ${esc(f.label)}
            </label>`).join('')}
        </div>
      </div>`;
  }

  // ---------- render shell ----------
  function render(){
    if(!ready){ appEl.innerHTML = '<div class="app-loading">جارِ التحميل…</div>'; return; }

    // remember focus + cursor position so re-rendering doesn't kick the user out of a text field
    const active = document.activeElement;
    const activeId = active && active.id;
    const selStart = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
    const selEnd = active && typeof active.selectionEnd === 'number' ? active.selectionEnd : null;

    stampCustomerIds();
    const accounts = computeAccounts();

    document.body.classList.toggle("wrap-cells", !!state.settings.wrapCells);
    document.body.classList.toggle("staff", isStaff());
    pagingSync();
    if(isStaff() && (currentTab==="finance" || currentTab==="reports")) currentTab = "home";

    const isHome = currentTab === 'home';
    appEl.innerHTML = `
      ${topbarHtml()}
      ${saveStatus==='error' ? `
      <div class="save-warning">⚠️ تعذر الاتصال بقاعدة البيانات — تحقق من اتصال الإنترنت. تعديلاتك محفوظة مؤقتاً في هذا الجهاز وستتزامن تلقائياً عند عودة الاتصال</div>
      ` : ''}
      <div class="tabs">
        <button class="tabbtn ${isHome?'active':''}" data-tab="home">الرئيسية</button>
        <button class="tabbtn" id="quickAddBtn">+ إضافة</button>
      </div>
      <div id="tabContent"></div>
    `;
    document.querySelector('.tabbtn[data-tab="home"]').addEventListener("click", goHome);
    document.getElementById("quickAddBtn").addEventListener("click", openQuickAddMenu);
    const exitStaff = document.getElementById("exitStaffBtn"); if(exitStaff) exitStaff.addEventListener("click", exitStaffMode);

    const content = document.getElementById("tabContent");
    if(isHome) content.innerHTML = renderHome();
    else if(currentTab==="customers") content.innerHTML = renderCustomersInfo();
    else if(currentTab==="purchases") content.innerHTML = renderPurchases();
    else if(currentTab==="payments") content.innerHTML = renderPayments();
    else if(currentTab==="finance") content.innerHTML = window.Ext.render();
    else content.innerHTML = renderReports(accounts);
    appEl.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click', ()=>navRun(b.dataset.nav)));

    bindEvents(accounts);
    pagingButton();
    decorateTables();

    // restore focus + cursor position (e.g. search boxes) after the re-render above
    if(activeId){
      const el = document.getElementById(activeId);
      if(el && typeof el.focus === 'function'){
        el.focus();
        if(selStart !== null && typeof el.setSelectionRange === 'function'){
          try{ el.setSelectionRange(selStart, selEnd); }catch(e){}
        }
      }
    }
  }

  // ---------- customers info page ----------
    // ---------- صفحات القوائم بنمط سامسونج: تبويب بنقاط اختيار + قائمة بأيقونات ملوّنة ----------
  const LT_COLORS = ['#3b82f6','#a855f7','#22c55e','#f59e0b','#ef4444','#06b6d4'];
  function ltTabs(attr, cur, items){
    return '<div class="lt-seg">' + items.map(it=>'<button type="button" class="lt-sg' + (cur===it[0]?' on':'') + '" ' + attr + '="' + it[0] + '">' + icon(it[1]) + '<span>' + it[2] + '</span><i class="lt-rd"></i></button>').join('') + '</div>';
  }
  const ltActs = (editAttr, delAttr, id) => colVisible('actions') ? '<div class="lt-act"><button class="icon-btn" ' + editAttr + '="' + id + '" title="تعديل">✎</button><button class="icon-btn" ' + delAttr + '="' + id + '" title="حذف">✕</button></div>' : '';
  const PERIOD_TABS = [['all','list','الكل'],['month','calendar','هذا الشهر'],['year','history','هذه السنة']];

  function renderCustomersInfo(){
    const accs = computeAccounts(), accBy = {}; accs.forEach(c=>{ accBy[c.name] = c; });
    let list = state.customers.slice();
    const q = search.customers.trim().toLowerCase();
    if(q) list = list.filter(c => c.name.toLowerCase().includes(q) || (c.code||'').toLowerCase().includes(q));
    if(custStatus === 'pending') list = list.filter(c=>accBy[c.name] && accBy[c.name].hasPending);
    else if(custStatus === 'paid') list = list.filter(c=>accBy[c.name] && accBy[c.name].paidOff);
    list.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
    const shown = pgSlice('customers', list);
    return `
      <div class="lt-page">
        <div class="lt-tools"><input type="text" id="searchCustomers" class="lt-search" list="customerNamesList" placeholder="بحث باسم العميل" value="${esc(search.customers)}">
          <select id="custStatusSel" class="lt-sel" aria-label="حالة العميل">${[['all','الكل'],['pending','عليهم دفعات'],['paid','مسددون']].map(o=>`<option value="${o[0]}" ${custStatus===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></div>
        <p class="hint tip">${pgInfo.total} عميل</p>
        ${list.length===0 ? emptyState('لا يوجد عملاء', 'أضف أول عميل، أو أضف عملية بيع/قبض وسيُنشأ العميل تلقائياً.') : `
        <div class="lt-list">
          ${shown.map((c,i)=>{ const ac = accBy[c.name]; return `
            <div class="lt-rw">
              <span class="lt-ic" style="color:${LT_COLORS[i%LT_COLORS.length]}">${icon('user')}</span>
              <div class="lt-f">
                <div class="lt-ln"><span class="lt-nm">${esc(dispName(c.name))}</span>${c.code ? `<span class="lt-c-code">${esc(c.code)}</span>` : ''}</div>
                ${(colVisible('phone') && c.phone) || c.address ? `<div class="lt-ln">${colVisible('phone') && c.phone ? `<span class="lt-c-ph" dir="ltr">${esc(c.phone)}</span>` : ''}${c.address ? `<span class="lt-c-ad" dir="auto">${esc(c.address)}</span>` : ''}</div>` : ''}
                ${colVisible('notes') && noteWithOld(c.name, c.notes) ? `<div class="lt-ln"><span class="lt-c-nt" dir="auto">${esc(noteWithOld(c.name, c.notes))}</span></div>` : ''}
              </div>
              ${colVisible('actions') ? `<div class="lt-act"><button class="icon-btn" data-editcust="${c.id}" title="تعديل">✎</button><button class="icon-btn" data-delcust="${c.id}" title="حذف">✕</button></div>` : ''}
            </div>`; }).join('')}
        </div>`}
      </div>
      ${datalistNames('customerNamesList')}
    `;
  }

  function openQuickAddMenu(){
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    wrap.innerHTML = `
      <div class="modal qa-modal">
        <div class="qa-grid">
          <button class="qa-tile" id="qaPayment"><span class="qa-ic">${icon('receive')}</span>سند قبض</button>
          <button class="qa-tile" id="qaPurchase"><span class="qa-ic">${icon('cart')}</span>فاتورة مبيعات</button>
          <button class="qa-tile" id="qaCustomer"><span class="qa-ic">${icon('userPlus')}</span>إضافة عميل</button>
          <button class="qa-tile" id="qaSupplier"><span class="qa-ic">${icon('truck')}</span>إضافة مورد</button>
          <button class="qa-tile" id="qaSupPay"><span class="qa-ic">${icon('send')}</span>سند صرف</button>
          <button class="qa-tile" id="qaSupPurchase"><span class="qa-ic">${icon('bag')}</span>فاتورة مشتريات</button>
        </div>
      </div>`;
    pageify(wrap);
    { const tb = wrap.querySelector('.tips-btn'); if(tb) tb.remove(); }
    document.body.appendChild(wrap);
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
    document.getElementById("qaCustomer").addEventListener("click", ()=>{ document.body.removeChild(wrap); openCustomerModal(null); });
    document.getElementById("qaSupPurchase").addEventListener("click", ()=>{ document.body.removeChild(wrap); window.Ext.addPurchase(); });
    document.getElementById("qaSupplier").addEventListener("click", ()=>{ document.body.removeChild(wrap); window.Ext.addSupplier(); });
    document.getElementById("qaSupPay").addEventListener("click", ()=>{ document.body.removeChild(wrap); window.Ext.addSupPayment(); });
    document.getElementById("qaPurchase").addEventListener("click", ()=>{ document.body.removeChild(wrap); openPurchaseModal(null); });
    document.getElementById("qaPayment").addEventListener("click", ()=>{ document.body.removeChild(wrap); openPaymentModal(null); });
  }
  function openCustomerModal(id){
    const editing = id ? state.customers.find(c=>c.id===id) : null;
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    wrap.innerHTML = `
      <div class="modal">
        <h3>${editing?'تعديل بيانات عميل':'إضافة عميل جديد'}</h3>
        <div class="grid2">
          <div class="field grow"><label>اسم العميل *</label><input type="text" id="cf_name" value="${editing?esc(editing.name):''}"></div>
          <div class="field"><label>رقم الهاتف</label><input type="text" id="cf_phone" value="${editing?esc(editing.phone):''}"></div>
          <div class="field grow"><label>العنوان</label><input type="text" id="cf_address" value="${editing?esc(editing.address):''}"></div>
          <div class="field grow"><label>ملاحظات</label><input type="text" id="cf_notes" dir="auto" value="${editing?esc(editing.notes):''}"></div>
          <div class="field"><label>حد الدين (اختياري)</label><input type="number" id="cf_limit" value="${editing&&editing.creditLimit?editing.creditLimit:''}"></div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" id="cancelBtn">إلغاء</button>
          <button class="btn btn-primary" id="saveBtn">${editing?'حفظ التعديلات':'إضافة'}</button>
        </div>
      </div>`;
    pageify(wrap);
    document.body.appendChild(wrap);
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
    document.getElementById("cancelBtn").addEventListener("click", ()=>document.body.removeChild(wrap));
    document.getElementById("saveBtn").addEventListener("click", ()=>{
      const name = document.getElementById("cf_name").value.trim();
      if(!name){ showToast("الرجاء إدخال اسم العميل"); return; }
      const dup = findCustomer(name); if(dup && (!editing || dup.id !== editing.id)){ showToast("يوجد عميل بهذا الاسم مسبقاً"); return; }
      const now = new Date().toISOString();
      const data = { name, phone: document.getElementById("cf_phone").value.trim(),
        address: document.getElementById("cf_address").value.trim(), notes: document.getElementById("cf_notes").value.trim(),
        creditLimit: parseFloat(document.getElementById("cf_limit").value)||0 };
      if(editing){
        const before = Object.assign({}, editing);
        const oldName = editing.name;
        Object.assign(editing, data, {updatedAt: now});
        if(oldName !== data.name){
          state.purchases.forEach(p=>{ if(p.customerId===editing.id || p.customerName===oldName) p.customerName = data.name; });
          (state.cheques||[]).forEach(c=>{ if(c.customer===oldName) c.customer = data.name; });
          state.payments.forEach(p=>{ if(p.customerId===editing.id || p.customerName===oldName) p.customerName = data.name; });
        }
        logHistory('customer', 'update', before, Object.assign({}, editing));
        showToast("تم حفظ التعديلات");
      } else {
        const newCust = Object.assign({id:uid('cus'), createdAt:now, updatedAt:now}, data);
        state.customers.push(newCust);
        logHistory('customer', 'create', null, Object.assign({}, newCust));
        showToast("تمت إضافة العميل");
      }
      saveData(); document.body.removeChild(wrap); render();
    });
  }

  function deleteCustomer(id){
    const c = state.customers.find(x=>x.id===id);
    if(!c) return;
    const hasRecords = state.purchases.some(p=>p.customerName===c.name) || state.payments.some(p=>p.customerName===c.name);
    const msg = hasRecords
      ? "هذا العميل لديه عمليات بيع أو قبض مسجلة. سيتم حذف بياناته الشخصية فقط (سيبقى اسمه في السجلات). متابعة؟"
      : "هل تريد حذف هذا العميل؟";
    if(!confirm(msg)) return;
    state.customers = state.customers.filter(x=>x.id!==id);
    logHistory('customer', 'delete', Object.assign({}, c), null);
    saveData(); showToast("تم حذف العميل"); render();
  }

  // ---------- purchases page ----------
  let purchasesFilter = { customer:'', month:'', year:'', period:'' };
  function renderPurchases(){
    let list = state.purchases.slice();
    list = applyTxFilter(list, purchasesFilter);
    list.sort((a,b)=> sortDesc ? (b.date||"").localeCompare(a.date||"") : (a.date||"").localeCompare(b.date||""));
    const totalPrice = list.reduce((s,p)=>s+(Number(p.price)||0),0);
    list = pgSlice('purchases', list);
    const years = txYearsFromDates(state.purchases);
    const customerNames = allCustomerNames();
    return `
      <div class="lt-page">
        <div class="lt-tools">
          ${filterBtn(!!(purchasesFilter.customer||purchasesFilter.month||purchasesFilter.year))}
          <button class="btn btn-ghost btn-sort-sm" id="sortBtn">${sortDesc?'الأحدث أولاً ▾':'الأقدم أولاً ▴'}</button>
        </div>
        <div class="lt-filters card">${monthYearFilterRow('pur', purchasesFilter, customerNames, years, true, true)}</div>
        <p class="hint tip">${pgInfo.total} عملية</p>
        ${list.length===0 ? emptyState('لا توجد مبيعات ضمن هذه الفلترة','') : `
        <div class="lt-list">
          ${list.map((p,i)=>`
            <div class="lt-rw">
              <span class="lt-ic" style="color:${LT_COLORS[i%LT_COLORS.length]}">${icon('cart')}</span>
              <div class="lt-f">
                <div class="lt-nm">${esc(dispName(p.customerName))}${p.code ? ` <span class="doc-code">${esc(p.code)}</span>` : ''}</div>
                ${colVisible('product') && (p.productName || p.itemCode) ? `<div class="lt-bl" dir="rtl">${esc(p.productName||'')}${p.itemCode ? ` <span class="doc-code">${esc(p.itemCode)}</span>` : ''}</div>` : ''}
              </div>
              <div class="lt-end">
                ${colVisible('price') ? `<div class="lt-am">${money(p.price)}</div>` : ''}
                ${colVisible('date') ? `<div class="lt-dt">${fmtDate(p.date)}</div>` : ''}
                ${colVisible('createdAt') ? `<div class="lt-dt hide-mobile" style="font-size:11px">${fmtDateTime(p.createdAt)}</div>` : ''}
              </div>
              ${ltActs('data-editpur','data-delpur',p.id)}
            </div>`).join('')}
        </div>
        ${colVisible('price') ? `<div class="lt-total"><span>الإجمالي</span><span>${money(totalPrice)}</span></div>` : ''}`}
      </div>
      ${datalistNames('customerNamesList')}
    `;
  }

  // ---------- searchable pick-list: the value must be chosen from the list ----------
  function comboHTML(id, placeholder, value){
    return `<div style="position:relative"><input type="text" id="${id}" autocomplete="off" dir="auto" placeholder="${esc(placeholder)}" value="${esc(value||'')}">
      <div id="${id}_list" style="display:none;position:absolute;top:100%;right:0;left:0;z-index:60;max-height:190px;overflow-y:auto;background:var(--card);color:var(--ink);border:1px solid var(--line);box-shadow:0 8px 24px rgba(0,0,0,.2);border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,.15);margin-top:2px"></div></div>`;
  }
  function attachCombo(id, names){
    const inp = document.getElementById(id), list = document.getElementById(id+'_list');
    const norm = t => String(t||'').trim().toLowerCase();
    const valid = () => names.indexOf(inp.value.trim()) >= 0;
    const mark = () => { inp.style.borderColor = (inp.value.trim() && !valid()) ? '#c0392b' : ''; };
    const draw = () => {
      const q = norm(inp.value);
      const hits = names.filter(n => !q || norm(n).includes(q)).slice(0,60);
      list.innerHTML = hits.length
        ? hits.map(n=>`<div data-v="${esc(n)}" style="padding:9px 12px;cursor:pointer;border-bottom:1px solid var(--line)">${esc(n)}</div>`).join('')
        : `<div style="padding:9px 12px;color:var(--muted)">لا توجد نتائج — أضِفه أولاً من قائمته</div>`;
      list.style.display = 'block';
    };
    inp.addEventListener('focus', draw);
    inp.addEventListener('input', ()=>{ draw(); mark(); });
    inp.addEventListener('blur', ()=>{ setTimeout(()=>{ list.style.display = 'none'; mark(); }, 150); });
    inp.addEventListener('keydown', e=>{
      if(e.key !== 'Enter') return;
      const f = list.querySelector('[data-v]');
      if(f && list.style.display !== 'none'){ e.preventDefault(); inp.value = f.dataset.v; list.style.display = 'none'; mark(); }
    });
    list.addEventListener('mousedown', e=>{
      const d = e.target.closest('[data-v]'); if(!d) return;
      e.preventDefault(); inp.value = d.dataset.v; list.style.display = 'none'; mark();
    });
    return { isValid: valid };
  }
  function customerNameList(extra){
    const set = new Set(state.customers.map(c=>c.name));
    if(extra) set.add(extra);
    return Array.from(set).filter(Boolean).sort((x,y)=>x.localeCompare(y,'ar'));
  }
  // same suppliers the finance page lists: the suppliers list + names already used on purchases / stock
  function supplierNameList(extra){
    const set = new Set((state.suppliers||[]).map(x=>x.name));
    (state.supplierTx||[]).forEach(t=>set.add(t.supplier));
    (state.inventory||[]).forEach(i=>set.add(i.supplier));
    if(extra) set.add(extra);
    return Array.from(set).map(x=>String(x||'').trim()).filter(Boolean).sort((x,y)=>x.localeCompare(y,'ar'));
  }
  function accountSelectHTML(id, selectedId){
    return `<select id="${id}"><option value="">—</option>${(state.accounts||[]).map(a=>`<option value="${a.id}" ${selectedId===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select>`;
  }

  function openPurchaseModal(id){
    const editing = id ? state.purchases.find(p=>p.id===id) : null;
    const linkedPay = editing ? state.payments.find(p=>p.saleId===editing.id) : null;
    const linkedSupPay = editing ? (state.supplierTx||[]).find(t=>t.saleId===editing.id && t.type==='payment') : null;
    const customerNames = customerNameList(editing && editing.customerName);
    const supplierNames = supplierNameList(editing && editing.supplier);
    const boxBase = 'border-radius:12px;padding:12px 14px 4px;margin:0 0 14px;';
    const salesBox = boxBase + 'background:var(--acbg);border:2px solid var(--ac);';
    const buyBox = boxBase + 'background:var(--fill);border:2px solid var(--line);';
    const secTitle = (c)=>'font-weight:800;font-size:15px;margin:0 0 10px;color:' + c;
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    wrap.innerHTML = `
      <div class="modal inv">
        <h3>${editing?'تعديل فاتورة مبيعات':'فاتورة مبيعات'}${editing&&editing.code?` <span class="doc-code">${esc(editing.code)}</span>`:''}</h3>
        <div class="inv-g inv-g1">
          <div class="field inv-f"><span class="inv-ic">${icon('user')}</span><label>اسم العميل *</label>${comboHTML('pf_name','اختر العميل',editing?editing.customerName:'')}</div>
          <div class="field inv-f"><span class="inv-ic">${icon('calendar')}</span><label>تاريخ البيع *</label><input type="date" id="pf_date" lang="en-GB" dir="ltr" value="${editing?(editing.date||'').slice(0,10):new Date().toISOString().slice(0,10)}"></div>
          <div class="field inv-f"><span class="inv-ic">${icon('tag')}</span><label>السعر *</label><input type="number" id="pf_price" value="${editing&&editing.price?editing.price:''}"></div>
          <div class="field inv-f"><span class="inv-ic">${icon('receive')}</span><label>المبلغ المدفوع</label><input type="number" id="pf_paid" min="0" value="${linkedPay&&linkedPay.amount?linkedPay.amount:''}" placeholder="0"></div>
          <div class="field inv-f" id="pf_account_f"><span class="inv-ic">${icon('bank')}</span><label>الحساب (+)</label>${accountSelectHTML('pf_account', linkedPay&&linkedPay.accountId)}</div>
          <div class="field inv-f" id="pf_inst_f"><span class="inv-ic">${icon('repeat')}</span><label>القسط الشهري</label><input type="number" id="pf_inst" value="${editing&&editing.plan?editing.plan.amount:''}"></div>
          <div class="field inv-f" id="pf_due_f"><span class="inv-ic">${icon('calendar')}</span><label>تاريخ الاستحقاق</label><input type="date" id="pf_due" lang="en-GB" dir="ltr" value="${editing&&editing.plan?esc(editing.plan.firstDue):addMonthsStr(editing?(editing.date||'').slice(0,10):new Date().toISOString().slice(0,10),1)}"></div>
        </div>
        <div class="inv-g inv-g2">
          <div class="field inv-f"><span class="inv-ic">${icon('truck')}</span><label>المورّد</label>${comboHTML('pf_supplier','اختر المورّد',editing?editing.supplier:'')}</div>
          <div class="field inv-f"><span class="inv-ic">${icon('device')}</span><label>اسم المنتج</label><input type="text" id="pf_product" dir="auto" value="${editing?esc(editing.productName):''}" placeholder="مثال: Redmi 13C 256"></div>
          <div class="field inv-f"><span class="inv-ic">${icon('statement')}</span><label>التكلفة</label><input type="number" id="pf_cost" value="${editing&&editing.cost?editing.cost:''}"></div>
          <div class="field inv-f"><span class="inv-ic">${icon('receive')}</span><label>المبلغ المدفوع</label><input type="number" id="pf_supPaid" min="0" value="${linkedSupPay&&linkedSupPay.amount?linkedSupPay.amount:''}" placeholder="0"></div>
          <div class="field inv-f" id="pf_supAccount_f"><span class="inv-ic">${icon('bank')}</span><label>الحساب (−)</label>${accountSelectHTML('pf_supAccount', linkedSupPay&&linkedSupPay.accountId)}</div>
        </div>
        <div class="inv-g inv-g3 inv-tiles">
          <div class="inv-tile"><label>ملاحظات</label><input type="text" id="pf_notes" dir="auto" value="${editing?esc(editing.notes):''}" placeholder="—"></div>
          <div class="inv-tile"><label>الربح (تلقائي)</label><input type="number" id="pf_profit_display" value="${editing?((editing.price||0)-(editing.cost||0)):0}" disabled></div>
        </div>
        <p class="hint tip">الربح = السعر − التكلفة. المبلغ المدفوع في فاتورة المبيعات يُسجَّل كسند قبض (يزيد الحساب)، والمبلغ المدفوع في فاتورة المشتريات يُسجَّل كسند صرف للمورّد (ينقص الحساب). العميل والمورّد يُختاران من القوائم المسجّلة فقط.</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" id="cancelBtn">إلغاء</button>
          <button class="btn btn-primary" id="saveBtn">${editing?'حفظ التعديلات':'إضافة'}</button>
        </div>
      </div>`;
    pageify(wrap);
    document.body.appendChild(wrap);
    const custCombo = attachCombo('pf_name', customerNames);
    const supCombo = attachCombo('pf_supplier', supplierNames);
    const updateProfitDisplay = () => {
      const price = parseFloat(document.getElementById("pf_price").value)||0;
      const cost = parseFloat(document.getElementById("pf_cost").value)||0;
      document.getElementById("pf_profit_display").value = price - cost;
    };
    document.getElementById("pf_price").addEventListener("input", updateProfitDisplay);
    document.getElementById("pf_cost").addEventListener("input", updateProfitDisplay);
    // مدفوع بالكامل (المبلغ المدفوع = السعر): لا قسط شهري ولا تاريخ استحقاق
    const isFullyPaid = () => { const pr = parseFloat(document.getElementById("pf_price").value)||0, pd = parseFloat(document.getElementById("pf_paid").value)||0; return pr > 0 && pd >= pr; };
    const toggleInstallment = () => { const d = isFullyPaid() ? 'none' : ''; document.getElementById("pf_inst_f").style.display = d; document.getElementById("pf_due_f").style.display = d; };
    document.getElementById("pf_price").addEventListener("input", toggleInstallment);
    document.getElementById("pf_paid").addEventListener("input", toggleInstallment);
    toggleInstallment();
    // المبلغ المدفوع صفر/فارغ: لا يظهر حقل الحساب في الجزئين
    const toggleAccounts = () => {
      document.getElementById("pf_account_f").style.display = (parseFloat(document.getElementById("pf_paid").value)||0) > 0 ? '' : 'none';
      document.getElementById("pf_supAccount_f").style.display = (parseFloat(document.getElementById("pf_supPaid").value)||0) > 0 ? '' : 'none';
    };
    document.getElementById("pf_paid").addEventListener("input", toggleAccounts);
    document.getElementById("pf_supPaid").addEventListener("input", toggleAccounts);
    toggleAccounts();
    let dueTouched = !!(editing && editing.plan);
    document.getElementById("pf_due").addEventListener("input", ()=>{ dueTouched = true; });
    document.getElementById("pf_date").addEventListener("change", ()=>{ if(!dueTouched) document.getElementById("pf_due").value = addMonthsStr(document.getElementById("pf_date").value, 1); });
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
    document.getElementById("cancelBtn").addEventListener("click", ()=>document.body.removeChild(wrap));
    document.getElementById("saveBtn").addEventListener("click", ()=>{
      const name = document.getElementById("pf_name").value.trim();
      const price = parseFloat(document.getElementById("pf_price").value)||0;
      const supplier = document.getElementById("pf_supplier").value.trim();
      if(!name){ showToast("الرجاء اختيار العميل من القائمة"); return; }
      if(!custCombo.isValid()){ showToast("العميل غير موجود في قائمة العملاء — اختره من القائمة أو أضفه من صفحة العملاء أولاً"); return; }
      if(!price){ showToast("الرجاء إدخال السعر"); return; }
      if(supplier && !supCombo.isValid()){ showToast("المورّد غير موجود في قائمة الموردين — اختره من القائمة أو أضفه أولاً"); return; }
      const paid = parseFloat(document.getElementById("pf_paid").value)||0;
      if(paid < 0){ showToast("المبلغ المدفوع غير صحيح"); return; }
      if(paid > price){ showToast("المبلغ المدفوع أكبر من سعر الفاتورة"); return; }
      const cost = parseFloat(document.getElementById("pf_cost").value)||0;
      const supPaid = parseFloat(document.getElementById("pf_supPaid").value)||0;
      if(supPaid < 0){ showToast("المبلغ المدفوع للمورّد غير صحيح"); return; }
      if(supPaid > 0 && !supplier){ showToast("اختر المورّد لتسجيل المبلغ المدفوع له"); return; }
      if(supPaid > cost){ showToast("المبلغ المدفوع للمورّد أكبر من التكلفة"); return; }
      if(isLocked(document.getElementById("pf_date").value) || (editing && isLocked(editing.date))){ showToast("هذه الفترة مقفلة ولا يمكن تعديل حركاتها"); return; }
      { const lim = creditLimitOf(name);
        if(lim > 0){
          const prior = balanceOf(name) - ((editing && editing.customerName===name) ? (Number(editing.price)||0) : 0);
          if(prior + price > lim && !confirm('تنبيه: بعد هذه العملية سيصبح رصيد "' + name + '" ' + money(prior+price) + ' وهو يتجاوز حد الدين ' + money(lim) + '. هل تريد المتابعة؟')) return;
        } }
      const now = new Date().toISOString();
      const data = {
        customerName:name, date: document.getElementById("pf_date").value || now.slice(0,10),
        productName: document.getElementById("pf_product").value.trim(), price,
        cost, profit: price - cost,
        supplier,
        autoPurchase: editing ? !!editing.autoPurchase : true,
        plan: (!isFullyPaid() && parseFloat(document.getElementById("pf_inst").value) > 0)
          ? Object.assign({}, editing && editing.plan, { amount: parseFloat(document.getElementById("pf_inst").value), firstDue: document.getElementById("pf_due").value || addMonthsStr(document.getElementById("pf_date").value, 1) })
          : null,
        notes: document.getElementById("pf_notes").value.trim(),
      };
      let savedSale;
      if(editing){
        const before = Object.assign({}, editing);
        Object.assign(editing, data, {updatedAt: now});
        logHistory('sale', 'update', before, Object.assign({}, editing));
        savedSale = editing;
        showToast("تم حفظ التعديلات");
      } else {
        data.id=uid('pur'); data.createdAt=now; data.updatedAt=now;
        state.purchases.push(data);
        logHistory('sale', 'create', null, Object.assign({}, data));
        savedSale = data;
        showToast("تمت إضافة عملية البيع");
      }
      // فاتورة المبيعات: المبلغ المدفوع => سند قبض مرتبط بالفاتورة (saleId): يُنشأ/يُحدَّث/يُحذف تلقائياً
      { const accountId = document.getElementById("pf_account").value;
        const linked = state.payments.find(x=>x.saleId===savedSale.id);
        if(paid > 0){
          if(linked){
            const pb = Object.assign({}, linked);
            Object.assign(linked, { customerName:savedSale.customerName, date:savedSale.date, amount:paid, accountId, updatedAt:now });
            if(JSON.stringify(pb) !== JSON.stringify(linked)) logHistory('receipt', 'update', pb, Object.assign({}, linked));
          } else {
            const pay = { id:uid('pay'), saleId:savedSale.id, customerName:savedSale.customerName, date:savedSale.date, amount:paid,
              notes:'دفعة عند البيع' + (savedSale.productName ? ': ' + savedSale.productName : ''), accountId, kind:'payment', profitAdj:null, returnItemId:null,
              createdAt:now, updatedAt:now };
            state.payments.push(pay);
            logHistory('receipt', 'create', null, Object.assign({}, pay));
          }
        } else if(linked){
          state.payments = state.payments.filter(x=>x.id!==linked.id);
          logHistory('receipt', 'delete', Object.assign({}, linked), null);
        }
      }
      // فاتورة المشتريات: المبلغ المدفوع => سند صرف للمورّد مرتبط بالفاتورة (يُنقص رصيد الحساب)
      { if(!state.supplierTx) state.supplierTx = [];
        const accountId = document.getElementById("pf_supAccount").value;
        const linkedS = state.supplierTx.find(x=>x.saleId===savedSale.id && x.type==='payment');
        if(supPaid > 0){
          const want = { supplier:savedSale.supplier, amount:supPaid, date:savedSale.date, accountId, notes:savedSale.productName||'' };
          if(linkedS) Object.assign(linkedS, want);
          else state.supplierTx.push(Object.assign({ id:uid('stx'), type:'payment', saleId:savedSale.id }, want));
        } else if(linkedS){
          state.supplierTx = state.supplierTx.filter(x=>x!==linkedS);
        }
      }
      saveData(); document.body.removeChild(wrap); render();
    });
  }

  // ---------- payments page ----------
  let paymentsFilter = { customer:'', month:'', year:'', period:'' };
  function renderPayments(){
    let list = state.payments.slice();
    list = applyTxFilter(list, paymentsFilter);
    list.sort((a,b)=> sortDesc ? (b.date||"").localeCompare(a.date||"") : (a.date||"").localeCompare(b.date||""));
    const totalAmount = list.reduce((s,p)=>s+(Number(p.amount)||0),0);
    list = pgSlice('payments', list);
    const years = txYearsFromDates(state.payments);
    const customerNames = allCustomerNames();
    return `
      <div class="lt-page">
        <div class="lt-tools">
          ${filterBtn(!!(paymentsFilter.customer||paymentsFilter.month||paymentsFilter.year))}
          <button class="btn btn-ghost btn-sort-sm" id="sortBtn">${sortDesc?'الأحدث أولاً ▾':'الأقدم أولاً ▴'}</button>
        </div>
        <div class="lt-filters card">${monthYearFilterRow('pay', paymentsFilter, customerNames, years, true, true)}</div>
        <p class="hint tip">${pgInfo.total} عملية قبض</p>
        ${list.length===0 ? emptyState('لا توجد عمليات قبض ضمن هذه الفلترة','') : `
        <div class="lt-list">
          ${list.map((p,i)=>`
            <div class="lt-rw">
              <span class="lt-ic" style="color:${LT_COLORS[i%LT_COLORS.length]}">${icon('receive')}</span>
              <div class="lt-f">
                <div class="lt-nm">${esc(dispName(p.customerName))}${p.code ? ` <span class="doc-code">${esc(p.code)}</span>` : ''}${isCashReceipt(p)?'':` <span class="badge badge-warn">${p.kind==='discount'?'خصم':'مرتجع'}</span>`}</div>
                ${colVisible('notes') && p.notes ? `<div class="lt-bl" dir="rtl">${esc(p.notes)}</div>` : ''}
              </div>
              <div class="lt-end">
                ${colVisible('amount') ? `<div class="lt-am lt-pos">+${money(p.amount)}</div>` : ''}
                ${colVisible('date') ? `<div class="lt-dt">${fmtDate(p.date)}</div>` : ''}
                ${colVisible('createdAt') ? `<div class="lt-dt hide-mobile" style="font-size:11px">${fmtDateTime(p.createdAt)}</div>` : ''}
              </div>
              ${ltActs('data-editpay','data-delpay',p.id)}
            </div>`).join('')}
        </div>
        ${colVisible('amount') ? `<div class="lt-total"><span>الإجمالي</span><span>${money(totalAmount)}</span></div>` : ''}`}
      </div>
      ${datalistNames('customerNamesList')}
    `;
  }

  function openPaymentModal(id){
    const editing = id ? state.payments.find(p=>p.id===id) : null;
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    wrap.innerHTML = `
      <div class="modal">
        <h3>${editing?'تعديل سند قبض':'سند قبض'}${editing&&editing.code?` <span class="doc-code">${esc(editing.code)}</span>`:''}</h3>
        <div class="grid2">
          <div class="field grow"><label>اسم العميل *</label><input type="text" id="pyf_name" list="customerNamesModalList" value="${editing?esc(editing.customerName):''}"></div>
          <div class="field"><label>تاريخ القبض *</label><input type="date" id="pyf_date" lang="en-GB" dir="ltr" value="${editing?(editing.date||'').slice(0,10):new Date().toISOString().slice(0,10)}"></div>
          <div class="field"><label>المبلغ *</label><input type="number" id="pyf_amount" value="${editing&&editing.amount?editing.amount:''}"></div>
          <div class="field grow"><label>ملاحظات</label><input type="text" id="pyf_notes" dir="auto" value="${editing?esc(editing.notes):''}"></div>
          <div class="field"><label>الحساب</label><select id="pyf_account"><option value="">—</option>${(state.accounts||[]).map(a=>`<option value="${a.id}" ${editing&&editing.accountId===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div>
        </div>
        ${datalistNames('customerNamesModalList')}
        <div class="modal-actions">
          <button class="btn btn-ghost" id="cancelBtn">إلغاء</button>
          <button class="btn btn-primary" id="saveBtn">${editing?'حفظ التعديلات':'إضافة'}</button>
        </div>
      </div>`;
    pageify(wrap);
    document.body.appendChild(wrap);
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
    document.getElementById("cancelBtn").addEventListener("click", ()=>document.body.removeChild(wrap));
    document.getElementById("saveBtn").addEventListener("click", ()=>{
      const name = document.getElementById("pyf_name").value.trim();
      const amount = parseFloat(document.getElementById("pyf_amount").value)||0;
      if(!name){ showToast("الرجاء إدخال اسم العميل"); return; }
      if(!amount){ showToast("الرجاء إدخال المبلغ"); return; }
      if(isLocked(document.getElementById("pyf_date").value) || (editing && isLocked(editing.date))){ showToast("هذه الفترة مقفلة ولا يمكن تعديل حركاتها"); return; }
      const now = new Date().toISOString();
      const data = { customerName:name, date: document.getElementById("pyf_date").value || now.slice(0,10), amount,
        notes: document.getElementById("pyf_notes").value.trim(), accountId: document.getElementById("pyf_account").value };
      // حقول النوع وأثر الربح والجهاز المرتجع أُزيلت من السند: السند الجديد قبض نقدي، والسندات القديمة (خصم/مرتجع) تحتفظ بقيمها كما هي عند التعديل
      if(!editing){ data.kind = 'payment'; data.profitAdj = null; data.returnItemId = null; }
      ensureCustomerExists(name);
      if(editing){
        const before = Object.assign({}, editing);
        Object.assign(editing, data, {updatedAt: now});
        logHistory('receipt', 'update', before, Object.assign({}, editing));
        showToast("تم حفظ التعديلات");
      } else {
        data.id=uid('pay'); data.createdAt=now; data.updatedAt=now;
        state.payments.push(data);
        logHistory('receipt', 'create', null, Object.assign({}, data));
        showToast("تمت إضافة عملية القبض");
      }
      saveData(); document.body.removeChild(wrap); render();
    });
  }

  // ---------- statements (account balances) ----------
  function computeMonthlyStats(){
    const map = new Map();
    const key = d => { const s = String(d||'').slice(0,10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(0,7) : null; };
    const get = k => { if(!map.has(k)) map.set(k, {sales:0,cost:0,collections:0,profit:0,credit:0}); return map.get(k); };
    for(const p of state.purchases){ const k = key(p.date); if(!k) continue; const m = get(k); m.sales += Number(p.price)||0; m.cost += Number(p.cost)||0; m.profit += Number(p.profit)||0; }
    for(const p of state.payments){ const k = key(p.date); if(!k) continue; const m = get(k); m.credit += Number(p.amount)||0; if(isCashReceipt(p)) m.collections += Number(p.amount)||0; m.profit -= profitAdjOf(p); }
    const names = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    let cs = 0, cc = 0;
    return Array.from(map.entries()).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>{
      cs += v.sales; cc += v.credit; const [y,m] = k.split('-');
      return { key:k, year:y, label: names[parseInt(m,10)-1] + ' ' + y, sales:v.sales, cost:v.cost, collections:v.collections, profit:v.profit, receivable: cs - cc };
    }).reverse();
  }
  function computeYearlyStats(){
    const map = new Map();
    computeMonthlyStats().slice().reverse().forEach(m=>{
      if(!map.has(m.year)) map.set(m.year, {year:m.year,sales:0,cost:0,collections:0,profit:0,receivable:0});
      const r = map.get(m.year); r.sales += m.sales; r.cost += m.cost; r.collections += m.collections; r.profit += m.profit; r.receivable = m.receivable;
    });
    return Array.from(map.values()).sort((a,b)=>b.year.localeCompare(a.year));
  }

  // ---------- reports (statistics + income list + modifications, unified page) ----------
  function renderReports(accounts){
    let body = '';
    if(reportsSubTab === 'incomeList') body = renderIncomeList();
    else if(reportsSubTab === 'modifications') body = renderModifications();
    else if(reportsSubTab === 'statements') body = renderStatements(accounts);
    else if(reportsSubTab === 'settings') body = renderSettings();
    else body = renderStatistics(accounts);
    return body;
  }

  let statsFilter = { month:'', year:'' };
  function renderStatistics(accounts){
    const inP = d => { const s = String(d||'').slice(0,10); if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
      if(statsFilter.year && s.slice(0,4) !== statsFilter.year) return false;
      if(statsFilter.month && String(parseInt(s.slice(5,7),10)) !== statsFilter.month) return false; return true; };
    const filtered = !!(statsFilter.year || statsFilter.month);
    const P = state.purchases.filter(p=>inP(p.date)), R = state.payments.filter(p=>inP(p.date));
    const sum = (arr,f) => arr.reduce((s,x)=>s+(Number(f(x))||0),0);
    const totalSales = sum(P,p=>p.price), totalCost = sum(P,p=>p.cost);
    const totalProfit = sum(P,p=>p.profit) - sum(R,profitAdjOf);
    const totalCollected = sum(R.filter(isCashReceipt),p=>p.amount);
    let dueVal = accounts.reduce((s,c)=>s+Math.max(0,c.balance),0), dueLabel = 'مستحق حالياً (كشوف الحسابات)';
    if(statsFilter.year){
      const y = +statsFilter.year, m = statsFilter.month ? +statsFilter.month : 12;
      const cut = (m === 12 ? (y+1) + '-01' : y + '-' + String(m+1).padStart(2,'0')) + '-01';
      const before = d => String(d||'').slice(0,10) < cut;
      dueVal = sum(state.purchases.filter(p=>before(p.date)),p=>p.price) - sum(state.payments.filter(p=>before(p.date)),p=>p.amount);
      dueLabel = 'الذمم في نهاية الفترة';
    }
    const custCount = filtered ? new Set(P.concat(R).map(x=>x.customerName)).size : accounts.length;
    const years = txYearsFromDates(state.purchases.concat(state.payments));
    const monthly = computeMonthlyStats(), yearly = computeYearlyStats();
    const tbl = (rows, labelFn, labelHead, recvHead) => `
        <div class="table-wrap"><table style="table-layout:auto;min-width:600px">
          <thead><tr><th>${labelHead}</th><th>مبلغ المبيعات</th><th>تكلفة الأجهزة المباعة</th><th>الربح</th><th>مبلغ التحصيل</th><th>${recvHead}</th></tr></thead>
          <tbody>${rows.map(m=>`
            <tr>
              <td class="name-cell">${esc(labelFn(m))}</td>
              <td class="num">${money(m.sales)}</td>
              <td class="num muted">${money(m.cost)}</td>
              <td class="num" style="color:var(--brass)">${money(m.profit)}</td>
              <td class="num">${money(m.collections)}</td>
              <td class="num">${money(m.receivable)}</td>
            </tr>`).join('')}</tbody>
        </table></div>`;
    return `
      <div class="card">
        <div class="card-head">${filterBtn(!!(statsFilter.month||statsFilter.year))}</div>
        ${monthYearFilterRow('gst', statsFilter, [], years, false)}
        <div class="cstats">
          <div class="cstat"><b>${money(totalSales)}</b><small>إجمالي المبيعات</small></div>
          <div class="cstat"><b>${money(totalCost)}</b><small>إجمالي التكلفة</small></div>
          <div class="cstat"><b>${money(totalProfit)}</b><small>إجمالي الربح</small></div>
          <div class="cstat"><b>${money(totalCollected)}</b><small>إجمالي المحصَّل (المقبوضات)</small></div>
          <div class="cstat"><b>${money(dueVal)}</b><small>${dueLabel}</small></div>
          <div class="cstat"><b>${custCount}</b><small>${filtered ? 'عدد العملاء النشطين في الفترة' : 'عدد العملاء'}</small></div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>إحصائيات شهرية</h2></div>
        ${monthly.length ? tbl(monthly, m=>m.label, 'الشهر', 'مجموع الذمم (نهاية الشهر)') : emptyState('لا توجد بيانات كافية بعد','')}
      </div>
      <div class="card">
        <div class="card-head"><h2>إحصائيات سنوية</h2></div>
        ${yearly.length ? tbl(yearly, y=>y.year, 'السنة', 'مجموع الذمم (نهاية السنة)') : emptyState('لا توجد بيانات كافية بعد','')}
      </div>
    `;
  }

  // ---------- income list (password-protected profit report) ----------
  let incomeListUnlocked = false;
  let incomeFilter = { customer:'', month:'', year:'' };

  function renderIncomeList(){
    if(!incomeListUnlocked) return renderIncomeListGate();

    let rows = applyTxFilter(state.purchases.slice(), incomeFilter);
    rows.sort((a,b)=>(b.date||"").localeCompare(a.date||""));

    const totalPrice = rows.reduce((s,p)=>s+(Number(p.price)||0),0);
    const totalCost = rows.reduce((s,p)=>s+(Number(p.cost)||0),0);
    const totalProfit = rows.reduce((s,p)=>s+(Number(p.profit)||0),0);
    rows = pgSlice('income', rows);

    const years = txYearsFromDates(state.purchases);
    const customerNames = allCustomerNames();

    return `
      <div class="card">
        <div class="card-head">
          ${filterBtn(!!(incomeFilter.customer||incomeFilter.month||incomeFilter.year))}
          <div class="row">
            <button class="btn btn-ghost btn-sm" id="lockIncomeListBtn">قفل الشاشة</button>
          </div>
        </div>
        ${monthYearFilterRow('inc', incomeFilter, customerNames, years, true)}
        <p class="hint"><span class="tip">${pgInfo.total} عملية · </span>إجمالي المبيعات ${money(totalPrice)} · إجمالي التكلفة ${money(totalCost)} · إجمالي الربح ${money(totalProfit)}</p>
        ${rows.length===0 ? emptyState('لا توجد بيانات ضمن هذه الفلترة','') : `
        <div class="table-wrap">
        <table>
          <colgroup>
            <col style="width:70px"><col style="width:70px"><col style="width:104px">
            ${colVisible('date')?'<col style="width:92px">':''}
            ${colVisible('product')?'<col style="width:110px">':''}
            ${colVisible('cost')?'<col style="width:90px">':''}
            ${colVisible('profit')?'<col style="width:90px">':''}
            ${colVisible('supplier')?'<col style="width:140px">':''}
          </colgroup>
          <thead><tr><th>رمز المنتج</th><th>رمز العميل</th><th>العميل</th>${colVisible('date')?'<th>التاريخ</th>':''}${colVisible('product')?'<th>المنتج</th>':''}${colVisible('cost')?'<th>التكلفة</th>':''}${colVisible('profit')?'<th>الربح</th>':''}${colVisible('supplier')?'<th>المورّد</th>':''}</tr></thead>
          <tbody>
            ${rows.map(p=>`
              <tr>
                <td class="muted">${esc(p.itemCode||'')}</td><td class="muted">${esc(custCodeOf(p))}</td><td class="name-cell">${esc(p.customerName)}</td>
                ${colVisible('date')?`<td class="muted">${fmtDate(p.date)}</td>`:''}
                ${colVisible('product')?`<td dir="auto" style="white-space:normal">${esc(p.productName)||'—'}</td>`:''}
                ${colVisible('cost')?`<td class="num muted">${money(p.cost)}</td>`:''}
                ${colVisible('profit')?`<td class="num" style="color:var(--brass)">${money(p.profit)}</td>`:''}
                ${colVisible('supplier')?`<td><input type="text" data-supplierinput="${p.id}" value="${esc(p.supplier)||''}" placeholder="—" style="min-width:120px"></td>`:''}
              </tr>`).join('')}
          </tbody>
          <tfoot><tr>
            <td></td><td></td><td style="font-weight:800">الإجمالي</td>
            ${colVisible('date')?'<td></td>':''}
            ${colVisible('product')?'<td></td>':''}
            ${colVisible('cost')?`<td class="num" style="font-weight:800">${money(totalCost)}</td>`:''}
            ${colVisible('profit')?`<td class="num" style="font-weight:800;color:var(--brass)">${money(totalProfit)}</td>`:''}
            ${colVisible('supplier')?'<td></td>':''}
          </tr></tfoot>
        </table></div>`}
      </div>
    `;
  }

  function renderIncomeListGate(){
    const hasPassword = !!(state.settings.incomeListPassword);
    return `
      <div class="card">
        <div class="card-head"><h2>قائمة دخل</h2></div>
        <p class="hint tip">${hasPassword ? 'هذه الشاشة محمية بكلمة مرور إضافية منفصلة عن كلمة مرور الحساب.' : 'لم يتم تعيين كلمة مرور لهذه الشاشة بعد. أنشئ واحدة الآن للمتابعة.'}</p>
        <div class="field" style="max-width:280px;margin-bottom:12px">
          <label>${hasPassword ? 'كلمة المرور' : 'كلمة مرور جديدة'}</label>
          <input type="password" id="incomeListPassInput">
        </div>
        ${!hasPassword ? `<div class="field" style="max-width:280px;margin-bottom:12px"><label>تأكيد كلمة المرور</label><input type="password" id="incomeListPassInput2"></div>` : ''}
        <button class="btn btn-primary" id="incomeListSubmitBtn">${hasPassword ? 'دخول' : 'إنشاء وحفظ'}</button>
        <p class="hint" id="incomeListError" style="color:var(--bad);margin-top:8px"></p>
      </div>
    `;
  }

  let statementsFilter = { customer:'', month:'', year:'', top:'', min:'' };
  let lastStatementsList = [];
  const lastPayDays = c => { const d = daysSince(c.lastPayment || c.lastPurchase); return isFinite(d) ? d : null; };
  const PAY_BUCKETS = [['d25','>25',d=>d<=25],['d35','26-35',d=>d>=26&&d<=35],['d45','36-45',d=>d>=36&&d<=45],['d65','46-65',d=>d>=46&&d<=65],['d99','66-99',d=>d>=66&&d<=99],['d100','<100',d=>d>=100]];
  function renderStatements(accounts){
    let list = accounts.slice();
    if(!statShowPaid) list = list.filter(c=>c.hasPending);
    if(statFilter !== 'all'){
      const b = PAY_BUCKETS.find(x=>x[0]===statFilter);
      if(b) list = list.filter(c=>{ const d = lastPayDays(c); return c.hasPending && d !== null && b[2](d); });
    }
    if(statementsFilter.customer) list = list.filter(c=>c.name.toLowerCase().includes(statementsFilter.customer.trim().toLowerCase()));
    if(statementsFilter.month || statementsFilter.year){
      list = list.filter(c=>{
        const txs = state.purchases.concat(state.payments).filter(p=>custKey(p.customerName)===c.name);
        return txs.some(p=>{
          const d = new Date(p.date);
          if(isNaN(d)) return false;
          if(statementsFilter.year && String(d.getFullYear())!==statementsFilter.year) return false;
          if(statementsFilter.month && String(d.getMonth()+1)!==statementsFilter.month) return false;
          return true;
        });
      });
    }
    if(Number(statementsFilter.min) > 0) list = list.filter(c=>c.balance > Number(statementsFilter.min));
    if(Number(statementsFilter.top) > 0) list = list.filter(c=>c.balance > 0).sort((a,b)=>b.balance-a.balance).slice(0, Math.floor(Number(statementsFilter.top)));
    else if(Number(statementsFilter.min) > 0) list = list.sort((a,b)=>b.balance-a.balance);
    const allYears = txYearsFromDates(state.purchases.concat(state.payments));
    const customerNames = allCustomerNames();
    const statusOptions = [{key:'all', label:'الكل (' + accounts.length + ')'}].concat(PAY_BUCKETS.map(b=>({key:b[0], label:b[1]})));
    const hasFilter = !!(statementsFilter.customer || statementsFilter.month || statementsFilter.year || statementsFilter.top || statementsFilter.min || statFilter!=='all');
    lastStatementsList = list;
    const totalDue = list.reduce((s,c)=>s+Math.max(0,c.balance),0);
    return `
      <div class="card">
        <div class="card-head">
          ${filterBtn(!!(statementsFilter.customer||statementsFilter.month||statementsFilter.year||statementsFilter.top||statementsFilter.min||statFilter!=='all'))}
          <div class="row">
            <label class="sw-lbl" title="إظهار الحسابات المسددة"><input type="checkbox" id="statShowPaid" ${statShowPaid?'checked':''}> المسددة</label>
            <button class="icon-btn" id="shareStatementsBtn" title="مشاركة">🔗 مشاركة</button>
          </div>
        </div>
        <div class="filters-row" style="margin-bottom:16px">
          <div class="field">
            <label>الأيام منذ آخر دفعة</label>
            <select id="statStatusFilter">
              ${statusOptions.map(o=>`<option value="${o.key}" ${statFilter===o.key?'selected':''}>${esc(o.label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>العميل</label>
            <input type="text" id="statCustomerFilter" list="statCustomerFilterList" placeholder="كل العملاء" value="${esc(statementsFilter.customer||'')}">
            <datalist id="statCustomerFilterList">${customerNames.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
          </div>
          <div class="field">
            <label>الشهر</label>
            <select id="statMonthFilter">
              <option value="">كل الشهور</option>
              ${Array.from({length:12},(_,i)=>i+1).map(m=>`<option value="${m}" ${statementsFilter.month===String(m)?'selected':''}>${String(m).padStart(2,'0')}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>السنة</label>
            <select id="statYearFilter">
              <option value="">كل السنوات</option>
              ${allYears.map(y=>`<option value="${y}" ${statementsFilter.year===String(y)?'selected':''}>${y}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>أكبر عدد من العملاء (عليهم مبالغ)</label><input type="text" inputmode="decimal" autocomplete="off" id="statTopFilter" dir="ltr" style="text-align:left" placeholder="مثال: 20" value="${esc(statementsFilter.top||'')}"></div>
          <div class="field"><label>المستحق أكبر من</label><input type="text" inputmode="decimal" autocomplete="off" id="statMinFilter" dir="ltr" style="text-align:left" placeholder="مثال: 300" value="${esc(statementsFilter.min||'')}"></div>
          ${hasFilter ? `<div class="field"><label>&nbsp;</label><button class="btn-clear-blue" id="statClearFilterBtn">إلغاء الفلترة</button></div>` : ''}
        </div>
        <p class="hint tip">${list.length} عميل ضمن هذه الفلترة</p>
        <p class="hint tip">اضغط على أي عميل لعرض كل عملياته بالتفصيل.</p>
        ${list.length===0?emptyState('لا يوجد عملاء ضمن هذا الفلتر',''):pgSlice('statements', list).map(c=>customerCard(c)).join('')}
        ${list.length ? `<div class="lt-total"><span>إجمالي المبالغ المتبقية (${list.length} عميل)</span><span>${money(totalDue)}</span></div>` : ''}
      </div>
      ${datalistNames('customerNamesList')}
    `;
  }
  function customerCard(c){
    // الدائرة: عدد الأيام منذ آخر دفعة (رقم فقط)، ولونها يدل على حالة العميل
    let st = '';
    if(c.overdue) st = 'st-bad'; else if(c.paidOff) st = 'st-ok'; else if(c.hasPending) st = 'st-warn';
    const dd = lastPayDays(c), stText = '<b class="cc-days">' + (dd === null ? '—' : dd) + '</b>';
    const due = Math.max(0, c.balance), amtCls = due > 0.009 ? 'debit' : 'credit';
    return `
      <div class="customer-card cc" data-opencustomer="${esc(c.name)}" style="cursor:pointer">
        <div class="cc-top">
          <div class="cc-id">
            <div class="customer-name">${esc(dispName(c.name))}</div>
            <div class="cc-bot"><div class="cc-days-line">${dd === null ? '—' : dd + ' يوم'}</div></div>
          </div>
          <div class="cc-amt-box ${amtCls}">
            <div class="cc-amt">${money(due)}</div>
          </div>
        </div>
        <div class="cc-rows">
          <div class="cc-list">
            <div class="cc-row"><span class="cc-ic">${icon('receive')}</span><b class="cc-dt">${fmtDate(c.lastPayment)}</b><span class="cc-l cc-mid">قبض</span><span class="cc-pos" dir="ltr">${c.lastPayment ? '+' + money(c.lastPaymentAmt) : ''}</span></div>
            <div class="cc-row"><span class="cc-ic">${icon('cart')}</span><b class="cc-dt">${fmtDate(c.lastPurchase)}</b><span class="cc-l cc-mid">بيع</span><span class="cc-neg" dir="ltr">${c.lastPurchase ? '−' + money(c.lastPurchaseAmt) : ''}</span></div>
          </div>
        </div>
      </div>`;
  }

  
const custKey = n => ((n||'').trim() || '(بدون اسم)');
function openCustomerDetail(name){
    let matchFirstEnabled = true;
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    document.body.appendChild(wrap);

    const RECONCILE_TOLERANCE = 100;
    function computeReconciliation(){
      const salesAsc = state.purchases.filter(p=>custKey(p.customerName)===name).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
      const receiptsAsc = state.payments.filter(p=>custKey(p.customerName)===name).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
      const matchedSaleIds = new Set(), matchedReceiptIds = new Set();
      let diffAdjustment = 0;
      let si = 0, ri = 0;
      while(si < salesAsc.length && ri < receiptsAsc.length){
        let gsi = si, gri = ri;
        const groupSaleIds = [], groupReceiptIds = [];
        let saleSum = 0, paySum = 0;
        while(gsi < salesAsc.length || gri < receiptsAsc.length){
          const closeEnough = groupSaleIds.length && groupReceiptIds.length && Math.abs(saleSum - paySum) <= RECONCILE_TOLERANCE;
          if(closeEnough) break;
          if(gsi < salesAsc.length && (saleSum <= paySum || gri >= receiptsAsc.length)){
            saleSum += Number(salesAsc[gsi].price)||0; groupSaleIds.push(salesAsc[gsi].id); gsi++;
          } else if(gri < receiptsAsc.length){
            paySum += Number(receiptsAsc[gri].amount)||0; groupReceiptIds.push(receiptsAsc[gri].id); gri++;
          } else break;
        }
        if(groupSaleIds.length && groupReceiptIds.length && Math.abs(saleSum - paySum) <= RECONCILE_TOLERANCE){
          groupSaleIds.forEach(id=>matchedSaleIds.add(id));
          groupReceiptIds.forEach(id=>matchedReceiptIds.add(id));
          diffAdjustment += (saleSum - paySum);
          si = gsi; ri = gri;
        } else break;
      }
      return { matchedSaleIds, matchedReceiptIds, diffAdjustment };
    }

    function groupRepeatedReceipts(list){
      const counts = {};
      list.forEach(r=>{ const a = Number(r.amount)||0; if(a>0 && a<=100) counts[a] = (counts[a]||0)+1; });
      const out = [], groups = {};
      list.forEach(r=>{
        const a = Number(r.amount)||0;
        if(a>0 && a<=100 && counts[a]>4){
          let g = groups[a];
          if(!g){ g = groups[a] = { id:'grp_'+a, date:r.date, amount:0, count:0, unit:a, notes:'' }; out.push(g); }
          g.amount += a; g.count++;
          if((r.date||'') > (g.date||'')) g.date = r.date;
        } else out.push(r);
      });
      out.forEach(r=>{ if(r.count) r.notes = `${num(r.unit)} × ${r.count} مرات`; });
      return out;
    }

    function draw(){
      const sales = state.purchases.filter(p=>custKey(p.customerName)===name).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
      const receipts = state.payments.filter(p=>custKey(p.customerName)===name).sort((a,b)=>(b.date||"").localeCompare(a.date||""));

      let displaySales = sales, displayReceipts = receipts, countedReceipts = receipts;
      let diffAdjustment = 0;
      if(!matchFirstEnabled){
        const {matchedSaleIds, matchedReceiptIds, diffAdjustment:d} = computeReconciliation();
        let unmatched = receipts;
        if(matchedSaleIds.size || matchedReceiptIds.size){
          displaySales = sales.filter(s=>!matchedSaleIds.has(s.id));
          unmatched = receipts.filter(r=>!matchedReceiptIds.has(r.id));
          diffAdjustment = d;
        }
        countedReceipts = unmatched;
        const shownIds = new Set(unmatched.map(r=>r.id));
        const extras = receipts.slice(0,4).filter(r=>!shownIds.has(r.id))
          .map(r=>Object.assign({}, r, { notes: '(مُسوّاة) ' + (r.notes||'') }));
        displayReceipts = groupRepeatedReceipts(unmatched).concat(extras)
          .sort((a,b)=>(b.date||"").localeCompare(a.date||""));
      }
      let totalSales = displaySales.reduce((s,p)=>s+(Number(p.price)||0),0);
      let totalReceipts = countedReceipts.reduce((s,p)=>s+(Number(p.amount)||0),0);
      if(diffAdjustment > 0.009) totalSales += diffAdjustment;
      else if(diffAdjustment < -0.009) totalReceipts += -diffAdjustment;
      const due = totalSales - totalReceipts;

      const recRows = displayReceipts.map(r=>`
        <div class="su-r su-row"><span class="su-ci">${icon('receive')}</span><div class="su-f1"><div>قبض${r.count ? ' (' + r.count + ')' : ''}${r.code ? ' <span class="doc-code">' + esc(r.code) + '</span>' : ''} <span class="su-m su-s">${fmtDate(r.date)}</span></div>${r.notes ? '<div class="su-m su-s" dir="rtl">' + esc(r.notes) + '</div>' : ''}</div><b class="su-pos">+${money(r.amount)}</b></div>`).join('');
      const salRows = displaySales.map(s=>`
        <div class="su-r su-row"><span class="su-ci">${icon('cart')}</span><div class="su-f1"><div>بيع${s.code ? ' <span class="doc-code">' + esc(s.code) + '</span>' : ''} <span class="su-m su-s">${fmtDate(s.date)}</span></div>${s.productName || s.itemCode ? '<div class="su-m su-s" dir="rtl">' + esc(s.productName||'') + (s.itemCode ? '<span class="doc-code"> · ' + esc(s.itemCode) + '</span>' : '') + '</div>' : ''}</div><b class="su-neg">−${money(s.price)}</b></div>`).join('');
      wrap.innerHTML = `
        <div class="modal stmt-ui" style="max-width:720px">
          <div class="su-p su-r su-head"><span class="su-cw">${icon('user')}</span><div class="su-f1"><h3 class="su-name">${esc(dispName(name))}</h3></div></div>
          <div class="su-p su-r su-duebox">
            <div class="su-duel">المبلغ المتبقي</div>
            <span class="su-due ${due>0.009?'su-neg-fr':'su-pos-fr'}">${money(Math.max(0,due))}</span>
          </div>
          <div class="su-p">
            <div class="su-r su-row"><span class="su-ci">${icon('cart')}</span><span class="su-f1 su-m su-big">إجمالي المبيعات</span><b class="su-amt">${money(totalSales)}</b></div>
            <div class="su-r su-row"><span class="su-ci">${icon('receive')}</span><span class="su-f1 su-m su-big">إجمالي المقبوضات</span><b class="su-amt">${money(totalReceipts)}</b></div>
          </div>
          <div class="su-p">
            ${recRows}${recRows && salRows ? '<div class="su-ln"></div>' : ''}${salRows}
            ${!recRows && !salRows ? '<div class="su-m" style="padding:8px 4px">لا توجد عمليات</div>' : ''}
          </div>
          <div class="share-hide su-actions">
            <label class="su-toggle"><input type="checkbox" id="matchFirstToggle" ${matchFirstEnabled?'checked':''}> كل العمليات</label>
            <button class="su-btn" id="closeDetailBtn">إغلاق</button>
          </div>
          <div class="su-ft"><b>مكة للهواتف الذكية</b>
            <span class="su-wa">✆</span><span dir="ltr">00970568992022</span></div>
        </div>`;

      wrap.querySelector("#matchFirstToggle").addEventListener("change",(e)=>{ matchFirstEnabled = e.target.checked; draw(); });
      
      wrap.querySelector("#closeDetailBtn").addEventListener("click", ()=>document.body.removeChild(wrap));
    }

    draw();
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
  }

  // ---------- كشف حركات المورّد: نفس نموذج ونمط كشف حساب العميل (وبجانب الاسم كلمة «مورد» بلون مختلف) ----------
  function openSupplierDetail(name){
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    document.body.appendChild(wrap);
    const tx = (state.supplierTx||[]).filter(t=>t.supplier===name);
    const byDate = (x,y)=>(y.date||"").localeCompare(x.date||"");
    const buys = tx.filter(t=>t.type==='purchase').sort(byDate), pays = tx.filter(t=>t.type==='payment').sort(byDate);
    const totalBuy = buys.reduce((s,t)=>s+(Number(t.amount)||0),0), totalPay = pays.reduce((s,t)=>s+(Number(t.amount)||0),0);
    const due = totalBuy - totalPay;
    const payRows = pays.map(t=>`
      <div class="su-r su-row"><span class="su-ci">${icon('receive')}</span><div class="su-f1"><div>دفع${t.code ? ' <span class="lt-c-code">' + esc(t.code) + '</span>' : ''} <span class="su-m su-s">${fmtDate(t.date)}</span></div></div><b class="su-pos">+${money(t.amount)}</b></div>`).join('');
    const buyRows = buys.map(t=>`
      <div class="su-r su-row"><span class="su-ci">${icon('cart')}</span><div class="su-f1"><div>شراء${t.code ? ' <span class="lt-c-code">' + esc(t.code) + '</span>' : ''} <span class="su-m su-s">${fmtDate(t.date)}</span></div>${t.notes ? '<div class="su-m su-s">' + esc(t.notes) + '</div>' : ''}</div><b class="su-neg">−${money(t.amount)}</b></div>`).join('');
    wrap.innerHTML = `
      <div class="modal stmt-ui" style="max-width:720px">
        <div class="su-p su-r su-head"><span class="su-cw">${icon('truck')}</span><div class="su-f1"><h3 class="su-name" data-title="${esc(name)}">${esc(name)}<span class="sup-tag">مورد</span></h3>${(()=>{ const sr = (state.suppliers||[]).find(x=>x.name===name); return sr && sr.code ? '<div class="su-m su-s">' + esc(sr.code) + '</div>' : ''; })()}</div></div>
        <div class="su-p su-r su-duebox">
          <div class="su-duel">المبلغ المتبقي</div>
          <span class="su-due ${due>0.009?'su-neg-fr':'su-pos-fr'}">${money(Math.max(0,due))}</span>
        </div>
        <div class="su-p">
          <div class="su-r su-row"><span class="su-ci">${icon('cart')}</span><span class="su-f1 su-m su-big">إجمالي المشتريات</span><b class="su-amt">${money(totalBuy)}</b></div>
          <div class="su-r su-row"><span class="su-ci">${icon('receive')}</span><span class="su-f1 su-m su-big">إجمالي المدفوعات</span><b class="su-amt">${money(totalPay)}</b></div>
        </div>
        <div class="su-p">
          ${payRows}${payRows && buyRows ? '<div class="su-ln"></div>' : ''}${buyRows}
          ${!payRows && !buyRows ? '<div class="su-m" style="padding:8px 4px">لا توجد عمليات</div>' : ''}
        </div>
        <div class="share-hide su-actions">
          <button class="su-btn" id="closeDetailBtn">إغلاق</button>
        </div>
        <div class="su-ft"><b>مكة للهواتف الذكية</b>
          <span class="su-wa">✆</span><span dir="ltr">00970568992022</span></div>
      </div>`;
    wrap.querySelector("#closeDetailBtn").addEventListener("click", ()=>wrap.remove());
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) wrap.remove(); });
  }

  // ---------- modifications report ----------
  // field labels per entity, for readable diffs
  const FIELD_LABELS = {
    customer: { name:'الاسم', phone:'الهاتف', address:'العنوان', notes:'ملاحظات', creditLimit:'حد الدين' },
    sale: { customerName:'العميل', date:'تاريخ البيع', productName:'المنتج', price:'السعر', cost:'التكلفة', profit:'الربح', supplier:'المورّد', notes:'ملاحظات' },
    receipt: { customerName:'العميل', date:'تاريخ القبض', amount:'المبلغ', notes:'ملاحظات' },
  };
  const ENTITY_LABELS = { customer:'عميل', sale:'عملية بيع', receipt:'عملية قبض' };
  const ACTION_LABELS = { create:'إضافة', update:'تعديل', delete:'حذف' };
  const ACTION_BADGE = { create:'badge-ok', update:'badge-warn', delete:'badge-bad' };

  function fmtFieldValue(v){
    if(v === null || v === undefined || v === '') return '—';
    if(typeof v === 'boolean') return v ? 'نعم' : 'لا';
    return esc(String(v));
  }

  function renderHistoryDiff(entry){
    // full, complete statement of every field for every action type (إضافة / حذف / تعديل) —
    // nothing is filtered out, so the archive always shows the whole record.
    const labels = FIELD_LABELS[entry.entityType] || {};
    const nameKey = entry.entityType === 'customer' ? 'name' : 'customerName';
    const nameChanged = entry.action === 'update' && JSON.stringify(entry.before ? entry.before[nameKey] : null) !== JSON.stringify(entry.after ? entry.after[nameKey] : null);
    const keys = Object.keys(labels).filter(k => k !== nameKey || nameChanged);
    if(entry.action === 'create'){
      return keys.map(k => `<div class="diff-row"><span class="diff-label">${labels[k]}:</span> <span class="diff-new">${fmtFieldValue(entry.after ? entry.after[k] : null)}</span></div>`).join('');
    }
    if(entry.action === 'delete'){
      return keys.map(k => `<div class="diff-row"><span class="diff-label">${labels[k]}:</span> <span class="diff-old" style="text-decoration:line-through">${fmtFieldValue(entry.before ? entry.before[k] : null)}</span></div>`).join('');
    }
    // update: show every field — the ones that changed highlighted before/after, the rest shown as-is
    return keys.map(k => {
      const before = entry.before ? entry.before[k] : null;
      const after = entry.after ? entry.after[k] : null;
      const changed = JSON.stringify(before) !== JSON.stringify(after);
      if(changed){
        return `<div class="diff-row"><span class="diff-label">${labels[k]}:</span> <span class="diff-old">${fmtFieldValue(before)}</span> ← <span class="diff-new">${fmtFieldValue(after)}</span></div>`;
      }
      return `<div class="diff-row"><span class="diff-label">${labels[k]}:</span> <span class="muted">${fmtFieldValue(after)}</span></div>`;
    }).join('');
  }

  function historyCustomerName(h){
    const rec = h.after || h.before;
    if(!rec) return '—';
    return rec.customerName || rec.name || '—';
  }

  let historyFilter = { customer:'', month:'', year:'' };
  function renderModifications(){
    let rows = (state.history||[]).slice().sort((a,b)=>(b.at||"").localeCompare(a.at||""));
    if(historyFilter.customer) rows = rows.filter(h=>historyCustomerName(h)===historyFilter.customer);
    if(historyFilter.year) rows = rows.filter(h=>{ const d=new Date(h.at); return !isNaN(d) && String(d.getFullYear())===historyFilter.year; });
    if(historyFilter.month) rows = rows.filter(h=>{ const d=new Date(h.at); return !isNaN(d) && String(d.getMonth()+1)===historyFilter.month; });
    rows = pgSlice('history', rows);
    const allDates = (state.history||[]).map(h=>({date:h.at}));
    const years = txYearsFromDates(allDates);
    const customerNames = allCustomerNames();
    return `
      <div class="card">
        <div class="card-head">${filterBtn(!!(historyFilter.customer||historyFilter.month||historyFilter.year))}</div>
        <p class="hint tip">سجل كامل لكل إضافة أو تعديل أو حذف على العملاء والمبيعات والمقبوضات، مع بيان القيمة قبل التعديل وبعده.</p>
        ${monthYearFilterRow('hist', historyFilter, customerNames, years, true)}
        <p class="hint tip">${pgInfo.total} حركة ضمن هذه الفلترة</p>
        ${rows.length===0?emptyState('لا يوجد سجل تعديلات ضمن هذه الفلترة',''):`
        <p class="hint tip" style="margin-bottom:8px">اسحب أي صف يميناً/يساراً لقراءة كامل التفاصيل عند تجاوزها ثلاثة أسطر.</p>
        <div class="table-wrap">
        <table style="table-layout:auto;min-width:640px">
          <colgroup><col style="width:130px"><col style="width:110px"><col style="width:90px"><col style="width:80px"><col style="min-width:260px"></colgroup>
          <thead><tr><th>الوقت</th><th>العميل</th><th>النوع</th><th>الإجراء</th><th>التفاصيل (كل البيانات)</th></tr></thead>
          <tbody>
            ${rows.map(h=>`
              <tr>
                <td class="muted" style="font-size:12px;white-space:nowrap;line-height:1.7">${fmtDate(h.at)}<br>${fmtTimeOnly(h.at)}</td>
                <td class="name-cell">${esc(historyCustomerName(h))}</td>
                <td>${ENTITY_LABELS[h.entityType]||h.entityType}</td>
                <td><span class="badge ${ACTION_BADGE[h.action]||'badge-muted'}">${ACTION_LABELS[h.action]||h.action}</span></td>
                <td style="white-space:normal"><div class="diff-box">${renderHistoryDiff(h)}</div></td>
              </tr>`).join('')}
          </tbody>
        </table></div>`}
      </div>
    `;
  }

  // ---------- settings ----------
  function renderSettings(){
    return `
      ${uiThemeCard()}
      <div class="card">
        <div class="card-head"><h2>الإعدادات</h2></div>
        <div class="grid2">
          <div class="field">
            <label>عدد الأيام لاعتبار العميل متأخراً</label>
            <input type="number" id="overdueDaysInput" value="${state.settings.overdueDays}" min="1">
            <div class="hint tip">إذا مرّت هذه المدة دون أي حركة وكان على العميل مبلغ مستحق، يُصنَّف كـ"متأخر".</div>
          </div>
          <div class="field"><label>رمز العملة</label><input type="text" id="currencyInput" value="${esc(state.settings.currency)}" maxlength="4"></div>
          <div class="field">
            <label>إظهار رمز العملة بجانب المبالغ</label>
            <select id="showCurrencyInput">
              <option value="yes" ${state.settings.showCurrency!==false?'selected':''}>إظهار الرمز (مثال: 750 ₪)</option>
              <option value="no" ${state.settings.showCurrency===false?'selected':''}>المبلغ فقط بدون رمز (مثال: 750)</option>
            </select>
          </div>
        </div>
        <div class="row" style="margin-top:16px"><button class="btn btn-primary" id="saveSettingsBtn">حفظ الإعدادات</button></div>
      </div>
      ${renderInstallCard()}
      ${renderControlsCard()}
      ${renderColumnsSettingsCard()}
      <div class="card">
        <div class="card-head"><h2>الحساب</h2></div>
        <p class="hint">مسجّل دخول حالياً بالبريد: <b style="color:var(--ink)">${esc(fbAuth.currentUser?fbAuth.currentUser.email:'—')}</b></p>
        <p class="hint tip">بياناتك متزامنة تلقائياً مع هذا الحساب — يمكنك تسجيل الدخول به من أي جهاز أو متصفح وستجد نفس البيانات فوراً.</p>
        <div class="row">
          
          <button class="btn btn-ghost" id="signOutBtn">تسجيل الخروج</button>          <button class="btn btn-ghost" id="linkGoogleBtn">ربط حساب Google بهذا الحساب</button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>طريقة الدخول</h2></div>
        <p class="hint tip">الدخول بحساب Google فقط. للتحقق من هويتك عبر بصمة الوجه/الإصبع أو الرقم السري على الهاتف: فعّل <b>مفاتيح المرور (Passkeys)</b> في حسابك من g.co/passkeys. ولتصلك رسالة «هل أنت من دخل؟» فعّل <b>التحقق بخطوتين</b> مع «رسائل Google».</p>
        <p class="hint tip">قبل إلغاء الدخول بالبريد وكلمة المرور من Firebase، اضغط «ربط حساب Google بهذا الحساب» في بطاقة الحساب أعلاه ليدخل Google إلى بياناتك نفسها.</p>
      </div>
      <div class="card">
        <div class="card-head"><h2>قائمة دخل</h2></div>
        <p class="hint tip">${state.settings.incomeListPassword ? 'محمية حالياً بكلمة مرور.' : 'لم تُعيَّن كلمة مرور بعد — سيُطلب منك إنشاء واحدة عند أول دخول للشاشة.'}</p>
        ${state.settings.incomeListPassword ? `<div class="row"><button class="btn btn-ghost" id="resetIncomeListPassBtn">إعادة تعيين كلمة المرور</button></div>` : ''}
      </div>
      <div class="card">
        <div class="card-head"><h2>نسخ احتياطي</h2></div>
        <p class="hint tip">تنزيل نسخة من كل بياناتك كملف JSON. ننصح بأخذ نسخة بشكل دوري كضمان إضافي، أو لنقل البيانات لجهاز آخر.</p>
        <div class="row">
          <button class="btn btn-ghost" id="exportBtn">تنزيل نسخة احتياطية</button>
          <button class="btn btn-ghost" id="restoreBtn">استعادة من نسخة احتياطية</button>
          <button class="btn btn-ghost" id="trashBtn">سلة المحذوفات</button>
          <input type="file" id="restoreFile" accept=".json,application/json" style="display:none">
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>استيراد ذمم دفتر ٢٠٢٤ (تقسيط)</h2></div>
        <p class="hint tip">استيراد لمرة واحدة لجميع العملاء الذين بقي عليهم رصيد مستحق من صفحة "تقسيط" في ملف إكسل ٢٠٢٤
        (295 حركة تخص 37 عميلاً، بإجمالي رصيد مستحق قدره تقريباً 68,999).</p>
        <div class="row">
          <button class="btn btn-primary" id="importTaqseetBtn" ${state.settings.importedTaqseet2024?'disabled':''}>
            ${state.settings.importedTaqseet2024?'تم الاستيراد مسبقاً ✓':'استيراد الآن'}
          </button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>استيراد الذمم القديمة (ما قبل 2023)</h2></div>
        <p class="hint tip">استيراد لمرة واحدة لجميع الحركات القديمة من ملف "الذمم القديمة" (سنوات 2018–2023).
        سيُضاف لكل اسم عميل في هذا الملف عبارة "- ما قبل 2023" لتمييزه عن أي عميل بنفس الاسم في الدفاتر الأخرى، حتى لو تشابه الاسم.
        (336 حركة تخص 54 عميلاً).</p>
        <div class="row">
          <button class="btn btn-primary" id="importOldDebtsBtn" ${state.settings.importedOldDebtsPre2023?'disabled':''}>
            ${state.settings.importedOldDebtsPre2023?'تم الاستيراد مسبقاً ✓':'استيراد الآن'}
          </button>
        </div>
      </div>
    `;
  }

  // ---------- Authenticator (TOTP) enable / disable ----------
  function openTotpSetupModal(){
    const secret = generateTotpSecret();
    const email = fbAuth.currentUser ? fbAuth.currentUser.email : '';
    const issuer = 'مكة للهواتف الذكية';
    const otpauth = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(email)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    wrap.innerHTML = `
      <div class="modal" style="max-width:420px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px"><h3 style="margin:0">تفعيل المصادقة الثنائية</h3>${TIPS_BTN}</div>
        <p class="hint tip">افتح تطبيق المصادقة على هاتفك (Google Authenticator، Microsoft Authenticator، أو Authy) واختر "إضافة حساب" ثم "إدخال المفتاح يدوياً"، وأدخل المفتاح التالي:</p>
        <div class="field" style="margin-bottom:10px">
          <label>المفتاح السري</label>
          <input type="text" readonly value="${secret}" style="font-family:monospace;letter-spacing:1px" onclick="this.select()">
        </div>
        <p class="hint" style="word-break:break-all;font-size:11px">${esc(otpauth)}</p>
        <div class="field" style="max-width:220px;margin:14px 0">
          <label>أدخل الرمز المكوّن من ٦ أرقام لتأكيد التفعيل</label>
          <input type="text" id="totpSetupCode" maxlength="6" inputmode="numeric" dir="ltr" style="text-align:center;letter-spacing:4px;font-size:18px">
        </div>
        <p class="hint" id="totpSetupError" style="color:var(--bad);min-height:16px"></p>
        <div class="modal-actions">
          <button class="btn btn-ghost" id="cancelBtn">إلغاء</button>
          <button class="btn btn-primary" id="confirmTotpBtn">تفعيل</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
    document.getElementById("cancelBtn").addEventListener("click", ()=>document.body.removeChild(wrap));
    document.getElementById("confirmTotpBtn").addEventListener("click", async ()=>{
      const code = document.getElementById("totpSetupCode").value.trim();
      const errEl = document.getElementById("totpSetupError");
      if(!/^\d{6}$/.test(code)){ errEl.textContent = "أدخل رمزاً من ٦ أرقام"; return; }
      const ok = await verifyTotp(secret, code);
      if(!ok){ errEl.textContent = "الرمز غير صحيح، تأكد من ضبط الوقت في جهازك وحاول مرة أخرى"; return; }
      state.settings.totpEnabled = true;
      state.settings.totpSecret = secret;
      saveData();
      document.body.removeChild(wrap);
      showToast("تم تفعيل المصادقة الثنائية");
      render();
    });
  }

  function openTotpDisableModal(){
    const wrap = document.createElement("div");
    wrap.className = "overlay";
    wrap.innerHTML = `
      <div class="modal" style="max-width:360px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px"><h3 style="margin:0">تعطيل المصادقة الثنائية</h3>${TIPS_BTN}</div>
        <p class="hint tip">لتأكيد التعطيل، أدخل الرمز الحالي من تطبيق المصادقة.</p>
        <div class="field" style="max-width:220px;margin:14px 0">
          <label>رمز التحقق</label>
          <input type="text" id="totpDisableCode" maxlength="6" inputmode="numeric" dir="ltr" style="text-align:center;letter-spacing:4px;font-size:18px">
        </div>
        <p class="hint" id="totpDisableError" style="color:var(--bad);min-height:16px"></p>
        <div class="modal-actions">
          <button class="btn btn-ghost" id="cancelBtn">إلغاء</button>
          <button class="btn btn-primary" id="confirmDisableBtn">تعطيل</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener("click",(e)=>{ if(e.target===wrap) document.body.removeChild(wrap); });
    document.getElementById("cancelBtn").addEventListener("click", ()=>document.body.removeChild(wrap));
    document.getElementById("confirmDisableBtn").addEventListener("click", async ()=>{
      const code = document.getElementById("totpDisableCode").value.trim();
      const errEl = document.getElementById("totpDisableError");
      if(!/^\d{6}$/.test(code)){ errEl.textContent = "أدخل رمزاً من ٦ أرقام"; return; }
      const ok = await verifyTotp(state.settings.totpSecret, code);
      if(!ok){ errEl.textContent = "الرمز غير صحيح"; return; }
      delete state.settings.totpEnabled;
      delete state.settings.totpSecret;
      saveData();
      document.body.removeChild(wrap);
      showToast("تم تعطيل المصادقة الثنائية");
      render();
    });
  }

  function exportBackup(){
    const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href=url; a.download="نسخة-احتياطية-الدفتر.json";
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    showToast("تم تنزيل النسخة الاحتياطية");
  }

  let _seedP = null;
  function loadSeed(){
    if(typeof SEED_TAQSEET_2024 !== 'undefined') return Promise.resolve();
    return _seedP = _seedP || new Promise((res, rej)=>{
      const s = document.createElement('script'); s.src = 'seed.js'; s.onload = res;
      s.onerror = ()=>{ _seedP = null; showToast('تعذّر تحميل ملف البيانات seed.js'); rej(); };
      document.head.appendChild(s);
    });
  }
  async function importTaqseet2024(){ if(state.settings.importedTaqseet2024) return; try{ await loadSeed(); }catch(e){ return; }
    if(state.settings.importedTaqseet2024) return;
    const now = new Date().toISOString();
    for(const row of SEED_TAQSEET_2024){
      ensureCustomerExists(row.buyerName, row.buyerPhone);
      if(Number(row.debit) > 0){
        state.purchases.push({ id: uid('pur'), customerName: row.buyerName, date: row.date,
          productName: row.deviceType||"", price: Number(row.debit)||0, cost: Number(row.cost)||0,
          profit: Number(row.profit)||0, supplier: row.supplier||"", createdAt: now, updatedAt: now });
      }
      if(Number(row.credit) > 0){
        state.payments.push({ id: uid('pay'), customerName: row.buyerName, date: row.date,
          amount: Number(row.credit)||0, notes: row.deviceType||"", createdAt: now, updatedAt: now });
      }
    }
    state.settings.importedTaqseet2024 = true;
    saveData(); showToast(`تم استيراد 295 حركة`); render();
  }

  async function importOldDebtsPre2023(){ if(state.settings.importedOldDebtsPre2023) return; try{ await loadSeed(); }catch(e){ return; }
    if(state.settings.importedOldDebtsPre2023) return;
    const now = new Date().toISOString();
    for(const row of SEED_OLD_DEBTS_PRE2023){
      ensureCustomerExists(row.buyerName, row.buyerPhone);
      if(Number(row.debit) > 0){
        state.purchases.push({ id: uid('pur'), customerName: row.buyerName, date: row.date,
          productName: row.deviceType||"", price: Number(row.debit)||0, cost: Number(row.cost)||0,
          profit: Number(row.profit)||0, supplier: row.supplier||"", createdAt: now, updatedAt: now });
      }
      if(Number(row.credit) > 0){
        state.payments.push({ id: uid('pay'), customerName: row.buyerName, date: row.date,
          amount: Number(row.credit)||0, notes: row.deviceType||"", createdAt: now, updatedAt: now });
      }
    }
    state.settings.importedOldDebtsPre2023 = true;
    saveData(); showToast(`تم استيراد 336 حركة`); render();
  }

  /*CTRL_START*/
  // ---------- internal controls: password hashing, period lock, staff mode ----------
  function sha256(str){
    const bin = unescape(encodeURIComponent(str));
    const K = [], H = []; let p = 2, c = 0;
    while(c < 64){ let ok = true; for(let i=2;i*i<=p;i++){ if(p%i===0){ ok=false; break; } }
      if(ok){ if(c<8) H[c] = (Math.pow(p,.5)%1)*4294967296|0; K[c] = (Math.pow(p,1/3)%1)*4294967296|0; c++; } p++; }
    const bits = bin.length*8; let m = bin + '\x80'; while(m.length%64 !== 56) m += '\0';
    const words = []; for(let i=0;i<m.length;i++) words[i>>2] = (words[i>>2]|0) | (m.charCodeAt(i) << (24-(i%4)*8));
    words.push(0, bits);
    let Hs = H.slice();
    for(let j=0;j<words.length;j+=16){
      const W = words.slice(j,j+16);
      for(let i=16;i<64;i++){ const a=W[i-15], d=W[i-2];
        W[i] = (W[i-16] + (((a>>>7)|(a<<25))^((a>>>18)|(a<<14))^(a>>>3)) + W[i-7] + (((d>>>17)|(d<<15))^((d>>>19)|(d<<13))^(d>>>10)))|0; }
      let [a,b,c2,d,e,f2,g,h] = Hs;
      for(let i=0;i<64;i++){
        const S1 = ((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7));
        const t1 = (h + S1 + ((e&f2)^(~e&g)) + K[i] + W[i])|0;
        const S0 = ((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));
        const t2 = (S0 + ((a&b)^(a&c2)^(b&c2)))|0;
        h=g; g=f2; f2=e; e=(d+t1)|0; d=c2; c2=b; b=a; a=(t1+t2)|0; }
      Hs = [Hs[0]+a|0,Hs[1]+b|0,Hs[2]+c2|0,Hs[3]+d|0,Hs[4]+e|0,Hs[5]+f2|0,Hs[6]+g|0,Hs[7]+h|0];
    }
    return Hs.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
  }
  function hashPw(pw){ return 'h1:' + sha256('mkp-income|' + pw); }
  function checkIncomePw(pw){
    const s = state.settings.incomeListPassword || '';
    if(s.startsWith('h1:')) return s === hashPw(pw);
    if(pw === s){ state.settings.incomeListPassword = hashPw(pw); saveData(); return true; } // upgrade old plain-text password
    return false;
  }
  function isLocked(d){ const L = state.settings.lockedBefore; return !!(L && d && String(d).slice(0,10) <= L); }
  const isStaff = () => localStorage.getItem('staffMode') === '1';
  function exitStaffMode(){
    const pw = prompt('أدخل كلمة مرور حساب المالك للخروج من وضع الموظف'); if(!pw) return;
    const u = fbAuth.currentUser;
    u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw))
      .then(()=>{ localStorage.removeItem('staffMode'); showToast('تم الخروج من وضع الموظف'); render(); })
      .catch(()=>showToast('كلمة المرور غير صحيحة'));
  }
  function renderControlsCard(){
    return `
      <div class="card">
        <div class="card-head"><h2>الضبط الداخلي</h2></div>
        <div class="field" style="max-width:300px;margin-bottom:12px">
          <label>إغلاق الفترات: لا إضافة/تعديل/حذف لأي حركة بتاريخ حتى هذا اليوم (شامل)</label>
          <input type="date" id="lockedBeforeInput" dir="ltr" value="${esc(state.settings.lockedBefore||'')}">
        </div>
        <div class="row">
          <div class="field" style="min-width:230px"><label>حد دين افتراضي لكل العملاء (فارغ = بلا حد)</label><input type="number" id="defaultLimitInput" value="${state.settings.defaultCreditLimit||''}"></div>
          <button class="btn btn-primary" id="saveLockBtn">حفظ</button>
          <button class="btn btn-ghost" id="staffModeBtn">تفعيل وضع الموظف على هذا الجهاز</button>
        </div>
        <p class="hint tip">وضع الموظف يخفي التكلفة والربح والمورّد والتقارير والمالية وأزرار الحذف، ولا يُخرَج منه إلا بكلمة مرور حساب المالك.</p>
      </div>`;
  }
  /*CTRL_END*/
  // ---------- receipts kinds: payment (cash) | discount | return ----------
  const isCashReceipt = p => !p.kind || p.kind === 'payment';
  // profit effect of a non-cash credit: discount = its amount unless overridden; return = the profit of the returned item (entered by user)
  function profitAdjOf(p){
    if(isCashReceipt(p)) return 0;
    if(p.profitAdj !== null && p.profitAdj !== undefined && p.profitAdj !== '') return Number(p.profitAdj)||0;
    return p.kind === 'discount' ? (Number(p.amount)||0) : 0;
  }
  const adjSum = () => state.payments.reduce((s,p)=>s+profitAdjOf(p),0);
  // ---------- returns -> stock link ----------
  // Links (or unlinks) a return receipt to an inventory device: linked device goes back to stock ('in'),
  // unlinking / re-linking / deleting the receipt restores it to 'sold' against its original sale.
  function applyReturnLink(rec, newItemId){
    const inv = state.inventory || [];
    if(rec.returnItemId && rec.returnItemId !== newItemId){
      const old = inv.find(i=>i.id===rec.returnItemId);
      if(old && old.status === 'in' && old.returnedPurchaseId){ old.status = 'sold'; old.purchaseId = old.returnedPurchaseId; delete old.returnedPurchaseId; }
    }
    if(newItemId && newItemId !== rec.returnItemId){
      const it = inv.find(i=>i.id===newItemId);
      if(it && it.status === 'sold'){ it.returnedPurchaseId = it.purchaseId || null; delete it.purchaseId; it.status = 'in'; }
    }
    rec.returnItemId = newItemId || null;
  }
  // ---------- credit limits ----------
  function creditLimitOf(name){
    const c = findCustomer(name);
    const own = c && Number(c.creditLimit) > 0 ? Number(c.creditLimit) : 0;
    return own || Number(state.settings.defaultCreditLimit) || 0;
  }
  function balanceOf(name){
    return state.purchases.filter(p=>p.customerName===name).reduce((s,p)=>s+(Number(p.price)||0),0)
         - state.payments.filter(p=>p.customerName===name).reduce((s,p)=>s+(Number(p.amount)||0),0);
  }
  // ---------- pagination: show 100 rows at a time with a "show more" button ----------
  const PG_SIZE = 100;
  const pgLimits = {};
  let pgInfo = null, pgLastSig = '';
  function pgSlice(key, arr){
    const lim = pgLimits[key] || PG_SIZE;
    pgInfo = { key, total: arr.length, shown: Math.min(lim, arr.length) };
    return arr.slice(0, lim);
  }
  // called at the start of every render: reset the paging when tab / filters / search / sort changed
  function pagingSync(){
    const sig = JSON.stringify([custStatus, currentTab, reportsSubTab, search, purchasesFilter, paymentsFilter, incomeFilter, historyFilter, statementsFilter, statFilter, statShowPaid, sortDesc]);
    if(sig !== pgLastSig){ pgLastSig = sig; Object.keys(pgLimits).forEach(k=>delete pgLimits[k]); }
    pgInfo = null;
  }
  // called at the end of every render: add the "show more" button under the (truncated) list
  function pagingButton(){
    if(!pgInfo || pgInfo.total <= pgInfo.shown) return;
    const host = document.getElementById('tabContent'); if(!host) return;
    const cards = host.querySelectorAll('.customer-card');
    const anchor = host.querySelector('.table-wrap') || host.querySelector('.lt-list') || (cards.length ? cards[cards.length-1] : null);
    if(!anchor) return;
    const key = pgInfo.key, shown = pgInfo.shown, total = pgInfo.total;
    const d = document.createElement('div');
    d.style.cssText = 'text-align:center;margin:12px 0';
    d.innerHTML = '<p class="hint tip">يظهر ' + shown + ' من ' + total + '</p><button class="btn btn-ghost" id="pgMoreBtn">عرض ' + PG_SIZE + ' إضافية</button>';
    anchor.after(d);
    d.querySelector('#pgMoreBtn').addEventListener('click', ()=>{ pgLimits[key] = (pgLimits[key] || PG_SIZE) + PG_SIZE; render(); });
  }
  // ---------- التنقل: شاشة رئيسية بأيقونات مجمّعة حسب العلاقة (نمط لوحة One UI) ----------
  const ICONS = {
    users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.8a3.4 3.4 0 0 1 0 6.4M18 14.4c2.1.8 3.5 2.8 3.5 5.6"/>',
    userPlus:'<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M18.500 7v6M15.500 10h6"/>',
    cart:'<path d="M3 4h2.2l2.3 11h10.2l2.3-8H6"/><circle cx="9" cy="19.500" r="1.400"/><circle cx="16.500" cy="19.500" r="1.400"/>',
    receive:'<path d="M12 3v11M7.500 9.500 12 14l4.500-4.5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    send:'<path d="M12 14V3M7.500 7.500 12 3l4.500 4.5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    statement:'<path d="M6 3h9l4 4v14H6z"/><path d="M14.500 3v4.500H19M9 12h7M9 16h7"/>',
    calendar:'<rect x="3.500" y="5" width="17" height="16" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14.500h2M14 14.500h2"/>',
    box:'<path d="M12 3 20 7.500v9L12 21l-8-4.5v-9z"/><path d="M4 7.500 12 12l8-4.5M12 12v9"/>',
    bag:'<path d="M5.500 8h13l-1 13h-11z"/><path d="M8.500 10V7a3.500 3.500 0 0 1 7 0v3"/>',
    truck:'<path d="M2.500 6h11v10h-11zM13.500 9.500h4.200l3.300 3.5v3h-7.5"/><circle cx="6.500" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
    bank:'<path d="M3 9.500 12 4l9 5.5zM5.500 10v7M10 10v7M14 10v7M18.500 10v7M3.5 20h17"/>',
    cheque:'<rect x="2.500" y="6" width="19" height="12" rx="2.500"/><path d="M6 10.500h8M6 14h4M14.500 14.500c1.500-2.500 2 .5 3.500-1.5"/>',
    chart:'<path d="M4 20h16M6.500 20v-6M12 20V5M17.500 20v-10"/>',
    pie:'<path d="M11 4a8.500 8.500 0 1 0 9 9h-9z"/><path d="M14.500 3.500a7 7 0 0 1 6 6h-6z"/>',
    lock:'<rect x="5" y="10.500" width="14" height="10" rx="3"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2"/>',
    history:'<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.500"/><path d="M4 3.500v5h5M12 8v4.500l3 1.8"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M10.300 3h3.4l.5 2.4 1.5.9 2.3-.8 1.700 2.9-1.8 1.700v1.8l1.800 1.700-1.7 2.9-2.3-.8-1.5.9-.5 2.4h-3.4l-.5-2.4-1.500-.9-2.3.8-1.700-2.9 1.8-1.700v-1.8L4.300 8.400 6 5.500l2.3.8 1.5-.9z"/>',
    backup:'<path d="M7 18.500h10.500a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.400 9.600 4.500 4.500 0 0 0 7 18.500z"/><path d="M12 10.500V16M9.500 13.500 12 16l2.500-2.500"/>',
    trash:'<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13.500h9l1-13.500M10 11v6M14 11v6"/>',
    back:'<path d="M9 5l7 7-7 7"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.500 9.600a2.600 2.600 0 0 1 5 .9c0 1.700-2.500 2.100-2.500 3.800"/><path d="M12 17.300v.1"/>',
    tag:'<path d="M3.500 12.500v-8a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.300"/>',
    repeat:'<path d="M4 12a8 8 0 0 1 13.500-5.800L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.500 5.800L4 15.500M4 20v-4.500h4.500"/>',
    device:'<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
    note:'<path d="M5 4h14v16H5z"/><path d="M8.500 9h7M8.500 13h7M8.500 17h4"/>',
    list:'<path d="M8.500 6.500H20M8.500 12H20M8.500 17.500H20M4 6.500h.01M4 12h.01M4 17.500h.01"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>',
    user:'<circle cx="12" cy="8" r="3.800"/><path d="M4.500 20.500c0-3.800 3.200-6.200 7.500-6.200s7.500 2.400 7.500 6.200"/>',
    filter:'<path d="M3.500 4.500h17l-6.500 8v6l-4 2v-8z"/>'
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + '</svg>';
  // page = تفتح صفحة (tab + sub) ، run = تنفّذ عملية مباشرة ، staff = تظهر في وضع الموظف
  const NAV_ITEMS = {
    customers:    { label:'العملاء', icon:'users', tab:'customers', staff:true },
    purchases:    { label:'المبيعات', icon:'cart', tab:'purchases', staff:true },
    payments:     { label:'المقبوضات', icon:'receive', tab:'payments', staff:true },
    statements:   { label:'كشف الحساب', icon:'statement', tab:'reports', sub:'statements' },
    plans:        { label:'الأقساط', icon:'calendar', tab:'finance', sub:'plans' },
    addCustomer:  { label:'إضافة عميل', icon:'userPlus', staff:true, run:()=>openCustomerModal(null) },
    addSale:      { label:'فاتورة مبيعات', icon:'cart', staff:true, run:()=>openPurchaseModal(null) },
    addReceipt:   { label:'سند قبض', icon:'receive', staff:true, run:()=>openPaymentModal(null) },
    inv:          { label:'المخزون والموردون', icon:'box', tab:'finance', sub:'inv' },
    supst:        { label:'كشف الموردين', icon:'statement', tab:'finance', sub:'supst' },
    sups:         { label:'قائمة الموردين', icon:'truck', tab:'finance', sub:'sups' },
    addPurchase:  { label:'فاتورة مشتريات', icon:'bag', run:()=>window.Ext.addPurchase() },
    addSupPay:    { label:'سند صرف', icon:'send', run:()=>window.Ext.addSupPayment() },
    addSupplier:  { label:'إضافة مورد', icon:'truck', run:()=>window.Ext.addSupplier() },
    accounts:     { label:'الصناديق والبنوك', icon:'bank', tab:'finance', sub:'accounts' },
    chq:          { label:'الشيكات', icon:'cheque', tab:'finance', sub:'chq' },
    rep:          { label:'التقارير المالية', icon:'chart', tab:'finance', sub:'rep' },
    statistics:   { label:'الإحصائيات', icon:'pie', tab:'reports', sub:'statistics' },
    incomeList:   { label:'قائمة دخل', icon:'lock', tab:'reports', sub:'incomeList' },
    modifications:{ label:'تقرير التعديلات', icon:'history', tab:'reports', sub:'modifications' },
    settings:     { label:'الإعدادات', icon:'gear', tab:'reports', sub:'settings' },
    backup:       { label:'نسخة احتياطية', icon:'backup', run:()=>exportBackup() },
    trash:        { label:'سلة المحذوفات', icon:'trash', run:()=>openTrashModal() },
  };
  // لتغيير ترتيب الأيقونات أو مجموعاتها يكفي تعديل هذه القائمة
  const NAV_PILLS = ['addReceipt','statements','addSale','addPurchase'];
  const NAV_GROUPS = [
    { title:'العملاء والمبيعات',   items:['customers','purchases','payments','statements','plans','addCustomer'] },
    { title:'المشتريات والموردون', items:['inv','supst','sups','addPurchase','addSupPay','addSupplier'] },
    { title:'الصناديق والشيكات',   items:['accounts','chq'] },
    { title:'التقارير',            items:['rep','statistics','incomeList','modifications'] },
    { title:'النظام',              items:['settings','backup','trash'] },
  ];
  const navAllowed = (k) => !isStaff() || !!NAV_ITEMS[k].staff;
  function activeNavKey(){
    if(currentTab==='finance') return window.Ext.getSub();
    if(currentTab==='reports') return reportsSubTab;
    return currentTab;
  }
  function navButton(k, cls){
    const it = NAV_ITEMS[k];
    return '<button type="button" class="' + cls + (k===activeNavKey()?' on':'') + '" data-nav="' + k + '">' +
      '<span class="qs-circle">' + icon(it.icon) + '</span><span class="qs-label">' + it.label + '</span></button>';
  }
  function renderHome(){
    return '<div class="home">' +
      '<div class="qs-pills">' + NAV_PILLS.filter(navAllowed).map(k=>navButton(k,'qs-pill')).join('') + '</div>' +
      '<div class="qs-groups">' + NAV_GROUPS.map(g=>{
        const items = g.items.filter(k=>navAllowed(k) && NAV_PILLS.indexOf(k) < 0);
        if(!items.length) return '';
        return '<section class="qs-panel"><div class="qs-grid">' + items.map(k=>navButton(k,'qs-tile')).join('') + '</div></section>';
      }).join('') + '</div></div>';
  }
  // أعلى كل صفحة: أيقونات الصفحات المرتبطة بها للتنقل السريع بينها
  function siblingNav(){
    const act = activeNavKey();
    const g = NAV_GROUPS.find(x=>x.items.includes(act));
    if(!g) return '';
    const items = g.items.filter(k=>navAllowed(k) && NAV_ITEMS[k].tab);
    if(items.length < 2) return '';
    return '<nav class="qs-strip">' + items.map(k=>navButton(k,'qs-tile')).join('') + '</nav>';
  }
  const TIPS_BTN = '<button type="button" class="top-icon tips-btn" data-tips aria-label="الإرشادات" title="الإرشادات">' + icon('help') + '</button>';
  document.addEventListener('click', (e)=>{ if(e.target.closest && e.target.closest('[data-tips]')) document.body.classList.toggle('show-tips'); });
  const filterBtn = (active) => '<button type="button" class="btn btn-ghost btn-sort-sm btn-filter' + (active ? ' has' : '') + '" data-filters aria-label="الفلترة" title="الفلترة">' + icon('filter') + '</button>';
  document.addEventListener('click', (e)=>{ if(e.target.closest && e.target.closest('[data-filters]')) document.body.classList.toggle('show-filters'); });
  function topbarHtml(){
    const staff = isStaff() ? '<span class="badge badge-warn" id="exitStaffBtn" style="cursor:pointer">وضع الموظف — اضغط للخروج</span>' : '';
    if(currentTab === 'home'){
      const d = new Date();
      const day = d.toLocaleDateString('ar', {weekday:'long'}) + '، ' + d.toLocaleDateString('en-GB');
      return '<div class="topbar"><div class="brand"><div class="brand-text"><h1>مكة للهواتف الذكية</h1><span>' + day + '</span> ' + staff + '</div></div>' +
        (isStaff() ? '' : '<button type="button" class="top-icon" data-nav="settings" aria-label="الإعدادات">' + icon('gear') + '</button>') + '</div>';
    }
    const it = NAV_ITEMS[activeNavKey()];
    return '<div class="topbar"><div class="brand"><button type="button" class="top-icon" data-nav="home" aria-label="رجوع">' + icon('back') + '</button>' +
      '<div class="brand-text"><h1>' + (it ? it.label : 'مكة للهواتف الذكية') + '</h1>' + staff + '</div></div>' + TIPS_BTN + '</div>';
  }
  // ---------- صفحات الإضافات: تُعرض كصفحة كاملة منفصلة (بسهم رجوع للرئيسية) بدل نافذة منبثقة ----------
  function pageify(wrap){
    wrap.classList.add('page');
    const modal = wrap.querySelector('.modal'); if(!modal) return;
    const h3 = modal.querySelector('h3'), title = h3 ? h3.textContent.trim() : '';
    if(h3) h3.remove();
    const bar = document.createElement('div'); bar.className = 'topbar page-bar';
    bar.innerHTML = '<div class="brand"><button type="button" class="top-icon" data-pageback aria-label="رجوع">' + icon('back') + '</button><h1>' + esc(title) + '</h1></div>' + TIPS_BTN;
    bar.querySelector('[data-pageback]').addEventListener('click', ()=>wrap.remove());
    wrap.insertBefore(bar, modal);
    // الضغط على الخلفية الفارغة لا يغلق الصفحة (حتى لا تضيع البيانات المدخلة)
    wrap.addEventListener('click', (e)=>{ if(e.target === wrap) e.stopImmediatePropagation(); }, true);
  }
  const inPageEntry = () => !!(history.state && history.state.mkPage);
  function navRun(k){
    if(k === 'home'){ goHome(); return; }
    const it = NAV_ITEMS[k];
    if(!it || !navAllowed(k)) return;
    if(it.run){ it.run(); return; }
    // مدخل واحد في سجل المتصفح، حتى يعيد زر الرجوع في الهاتف إلى الشاشة الرئيسية
    if(!inPageEntry()) history.pushState({mkPage:true}, '');
    currentTab = it.tab;
    if(it.tab === 'finance') window.Ext.setSub(it.sub);
    else if(it.tab === 'reports') reportsSubTab = it.sub;
    Object.keys(pgLimits).forEach(x=>delete pgLimits[x]);
    render();
    playEnter();
    window.scrollTo(0, 0);
  }
  // حركة دخول الصفحة (مرة واحدة عند الانتقال فقط، وليس عند كل إعادة رسم)
  function playEnter(){
    const el = document.getElementById('tabContent'); if(!el) return;
    el.classList.remove('pg-enter'); void el.offsetWidth; el.classList.add('pg-enter');
    setTimeout(()=>el.classList.remove('pg-enter'), 360);
  }
  function goHome(){
    currentTab = 'home';
    render();
    playEnter();
    window.scrollTo(0, 0);
    if(inPageEntry()) history.back();
  }
  // ---------- زر الرجوع في الهاتف: يرجع دائماً مستوى واحداً (نافذة/صفحة الإضافة ← الصفحة الداخلية ← الرئيسية) ----------
  // كل نافذة (overlay) تأخذ مدخلاً في سجل المتصفح عند فتحها ويُزال عند إغلاقها بأي طريقة
  let ovDepth = 0, ovIgnore = 0;
  new MutationObserver(()=>{
    const want = document.querySelectorAll('.overlay').length;
    while(ovDepth < want){ history.pushState({mkOverlay:true}, ''); ovDepth++; }
    if(ovDepth > want){ const n = ovDepth - want; ovDepth = want; ovIgnore++; history.go(-n); }
  }).observe(document.body, {childList:true});
  // حارس الشاشة الرئيسية: [مدخل جذر] ثم [الرئيسية]. الرجوع من الرئيسية يصل للجذر فنعيد دفع الرئيسية فلا يحدث شيء
  try{ history.replaceState({mkRoot:true}, ''); history.pushState({mkHome:true}, ''); }catch(e){}
  window.addEventListener('popstate', ()=>{
    if(ovIgnore > 0){ ovIgnore--; return; }
    if(history.state && history.state.mkRoot){ history.pushState({mkHome:true}, ''); return; }
    if(!ready) return;
    const open = document.querySelectorAll('.overlay');
    if(open.length){ if(ovDepth > 0) ovDepth--; open[open.length-1].remove(); return; }
    if(currentTab !== 'home' && !inPageEntry()){ currentTab = 'home'; render(); window.scrollTo(0, 0); }
  });

  // ---------- share by double tap inside an ALREADY-open customer window (not on the page, not on cards) ----------
  let _preOpen = false;
  document.addEventListener('click', ()=>{ _preOpen = !!document.querySelector('.overlay .stmt-ui'); }, true);
  let _lastTap = { t:0, x:0, y:0, pre:false };
  document.addEventListener('click', (e)=>{
    const now = Date.now();
    const dbl = (now - _lastTap.t) < 450 && Math.abs(e.clientX - _lastTap.x) < 40 && Math.abs(e.clientY - _lastTap.y) < 40;
    const ok = dbl && _lastTap.pre;   // the window was already open at the first tap (double tap on a card only opens it)
    _lastTap = { t: dbl ? 0 : now, x: e.clientX, y: e.clientY, pre: _preOpen };
    if(!ok) return;
    if(e.target.closest && e.target.closest('input,select,textarea,button,a,label')) return;
    const detail = document.querySelector('.overlay .stmt-ui');
    if(!detail) return;
    const modal = detail.closest('.modal'), nm = (modal.querySelector('h3').dataset.title || modal.querySelector('h3').textContent).trim();
    shareElementAsImage(nm, modal, nm);
  });
  function addMonthsStr(d, k){
    const x = new Date(d); if(isNaN(x)) return '';
    const day = x.getUTCDate(); x.setUTCMonth(x.getUTCMonth() + k); if(x.getUTCDate() !== day) x.setUTCDate(0);
    return x.toISOString().slice(0,10);
  }
  function custCodeOf(p){
    const c = state.customers.find(x=>x.id===p.customerId) || findCustomer(p.customerName);
    return c && c.code ? c.code : '';
  }
  // ---------- install as a phone app ----------
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e)=>{ e.preventDefault(); deferredInstall = e; });
  window.addEventListener('appinstalled', ()=>{ deferredInstall = null; showToast('تم تثبيت التطبيق على جهازك'); });
  const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  async function installApp(){
    if(deferredInstall){ deferredInstall.prompt(); try{ await deferredInstall.userChoice; }catch(e){} deferredInstall = null; render(); return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    alert(ios ? 'على الآيفون: افتح الموقع في Safari ← اضغط زر المشاركة ← اختر «إضافة إلى الشاشة الرئيسية».'
              : 'على الأندرويد: افتح الموقع في Chrome ← اضغط قائمة ⋮ ← اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
  }
  function renderInstallCard(){
    return `
      <div class="card">
        <div class="card-head"><h2>تثبيت التطبيق على الهاتف</h2></div>
        ${isStandalone()
          ? '<p class="hint">التطبيق مثبّت ويعمل الآن كتطبيق مستقل على جهازك ✓</p>'
          : '<p class="hint tip">ثبّت البرنامج على شاشة هاتفك ليفتح كتطبيق مستقل بأيقونة خاصة وبملء الشاشة، ويعمل حتى مع ضعف الإنترنت.</p><div class="row"><button class="btn btn-primary" id="installAppBtn">📱 تثبيت التطبيق على هذا الجهاز</button></div>'}
      </div>`;
  }
  // ---------- restore from a backup file: adds what is missing (optionally also overwrites differing records); NEVER deletes ----------
  const RESTORE_COLLS = [['customers','العملاء'],['purchases','المبيعات'],['payments','المقبوضات'],['accounts','الصناديق والحسابات'],['suppliers','الموردون'],['supplierTx','حركات الموردين'],['inventory','المخزون'],['cheques','الشيكات']];
  function analyzeBackup(data){
    return RESTORE_COLLS.map(([k, label])=>{
      const arr = Array.isArray(data && data[k]) ? data[k].filter(r=>r && typeof r === 'object' && typeof r.id === 'string' && r.id) : [];
      const cur = {}; (state[k] || []).forEach(r=>{ cur[r.id] = r; });
      const add = [], diff = [];
      arr.forEach(r=>{ if(!cur[r.id]) add.push(r); else if(JSON.stringify(cur[r.id]) !== JSON.stringify(r)) diff.push(r); });
      return { key:k, label, total: arr.length, add, diff };
    });
  }
  function applyRestore(rows, overwrite){
    const codes = { C: new Set(state.customers.map(c=>c.code).filter(Boolean)), I: new Set(state.purchases.map(p=>p.itemCode).filter(Boolean)) };
    let added = 0, replaced = 0;
    rows.forEach(r=>{
      if(!state[r.key]) state[r.key] = [];
      r.add.forEach(rec=>{
        const copy = JSON.parse(JSON.stringify(rec));
        if(r.key === 'customers' && copy.code){ if(codes.C.has(copy.code)) copy.code = ''; else codes.C.add(copy.code); }   // a clashing code is re-issued automatically
        if(r.key === 'purchases' && copy.itemCode){ if(codes.I.has(copy.itemCode)) copy.itemCode = ''; else codes.I.add(copy.itemCode); }
        state[r.key].push(copy); added++;
      });
      if(overwrite) r.diff.forEach(rec=>{ const i = state[r.key].findIndex(x=>x.id === rec.id); if(i >= 0){ state[r.key][i] = JSON.parse(JSON.stringify(rec)); replaced++; } });
    });
    saveData();
    return { added, replaced };
  }
  function openRestoreModal(data){
    const rows = analyzeBackup(data);
    if(!rows.some(r=>r.total)){ showToast('الملف ليس نسخة احتياطية صالحة'); return; }
    const wrap = document.createElement('div'); wrap.className = 'overlay';
    wrap.innerHTML = `
      <div class="modal" style="max-width:520px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px"><h3 style="margin:0">استعادة من نسخة احتياطية</h3>${TIPS_BTN}</div>
        <p class="hint tip">لن يُحذف أي شيء من بياناتك الحالية. السجلات غير الموجودة حالياً تُضاف.</p>
        <div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>القسم</th><th>في الملف</th><th>سيُضاف</th><th>يختلف عن الحالي</th></tr></thead><tbody>
        ${rows.map(r=>`<tr><td class="name-cell">${esc(r.label)}</td><td class="num">${r.total}</td><td class="num" style="${r.add.length?'color:var(--ok);font-weight:800':''}">${r.add.length}</td><td class="num">${r.diff.length}</td></tr>`).join('')}
        </tbody></table></div>
        <label style="display:flex;gap:8px;align-items:flex-start;margin:14px 0 4px;cursor:pointer;color:var(--ink);font-size:13px">
          <input type="checkbox" id="rs_over" style="margin-top:3px"> استبدال السجلات المختلفة بنسخة الملف أيضاً (للرجوع إلى حالة قديمة). سيُنزَّل تلقائياً نسخة من بياناتك الحالية قبل ذلك.
        </label>
        <div class="modal-actions"><button class="btn btn-ghost" id="rs_cancel">إلغاء</button><button class="btn btn-primary" id="rs_go">استعادة</button></div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e)=>{ if(e.target === wrap) wrap.remove(); });
    wrap.querySelector('#rs_cancel').addEventListener('click', ()=>wrap.remove());
    wrap.querySelector('#rs_go').addEventListener('click', ()=>{
      const over = wrap.querySelector('#rs_over').checked;
      if(over && rows.some(r=>r.diff.length)) exportBackup();
      const res = applyRestore(rows, over); wrap.remove(); render();
      showToast('تمت الاستعادة: أُضيف ' + res.added + ' سجل' + (over ? ' واستُبدل ' + res.replaced : ''));
    });
  }

  // ---------- recycle bin: anything deleted from customers / sales / receipts can be brought back from the change archive ----------
  const TRASH_MAP = { customer:['customers','عميل'], sale:['purchases','فاتورة مبيعات'], receipt:['payments','سند قبض'] };
  function restoreFromTrash(hid){
    const h = (state.history || []).find(x=>x.id === hid); if(!h || h.restored || !h.before) return false;
    const col = TRASH_MAP[h.entityType][0], rec = JSON.parse(JSON.stringify(h.before));
    if(state[col].some(x=>x.id === rec.id)){ showToast('هذا السجل موجود مسبقاً'); return false; }
    if(col === 'customers' && rec.code && state.customers.some(c=>c.code === rec.code)) rec.code = '';
    if(col === 'purchases' && rec.itemCode && state.purchases.some(p=>p.itemCode === rec.itemCode)) rec.itemCode = '';
    state[col].push(rec); h.restored = true;
    logHistory(h.entityType, 'create', null, Object.assign({}, rec));
    saveData(); render(); return true;
  }
  function openTrashModal(){
    const wrap = document.createElement('div'); wrap.className = 'overlay';
    document.body.appendChild(wrap);
    const draw = ()=>{
      const items = (state.history || []).filter(h=>h.action === 'delete' && TRASH_MAP[h.entityType] && h.before).sort((a,b)=>(b.at||'').localeCompare(a.at||'')).slice(0, 100);
      wrap.innerHTML = `
        <div class="modal" style="max-width:640px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px"><h3 style="margin:0">سلة المحذوفات</h3>${TIPS_BTN}</div>
          <p class="hint tip">آخر ما حُذف من العملاء والفواتير والسندات. يحتفظ البرنامج بآخر 2000 حركة فقط.</p>
          ${items.length ? `<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>وقت الحذف</th><th>النوع</th><th>التفاصيل</th><th></th></tr></thead><tbody>
          ${items.map(h=>{ const b = h.before, what = [b.customerName || b.name, b.productName, (b.price != null ? b.price : (b.amount != null ? b.amount : ''))].filter(x=>x !== '' && x != null).join(' — ');
            return `<tr><td class="muted" style="font-size:12px;white-space:normal">${fmtDateTime(h.at)}</td><td>${TRASH_MAP[h.entityType][1]}</td><td dir="auto" style="white-space:normal">${esc(what)}</td>
            <td>${h.restored ? '<span class="badge badge-ok">تم الاسترجاع</span>' : `<button class="btn btn-ghost btn-sm" data-trash="${h.id}">استرجاع</button>`}</td></tr>`; }).join('')}
          </tbody></table></div>` : '<div class="empty"><b>لا توجد عناصر محذوفة</b></div>'}
          <div class="modal-actions"><button class="btn btn-primary" id="tr_close">إغلاق</button></div>
        </div>`;
      wrap.querySelector('#tr_close').addEventListener('click', ()=>wrap.remove());
      wrap.querySelectorAll('[data-trash]').forEach(b=>b.addEventListener('click', ()=>{ if(restoreFromTrash(b.dataset.trash)) { showToast('تم الاسترجاع'); draw(); } }));
    };
    wrap.addEventListener('click', (e)=>{ if(e.target === wrap) wrap.remove(); });
    draw();
  }
  function emptyState(title, sub){ return `<div class="empty"><b>${esc(title)}</b>${sub?`<div>${esc(sub)}</div>`:''}</div>`; }

  // ---------- events ----------
  function bindEvents(accounts){    /*dbl-edit*/
    {
      const byDate = (a,b)=> sortDesc ? (b.date||"").localeCompare(a.date||"") : (a.date||"").localeCompare(b.date||"");
      let openers = null;
      if(currentTab==="purchases"){
        const rows = applyTxFilter(state.purchases.slice(), purchasesFilter).sort(byDate);
        openers = rows.map(r=>()=>openPurchaseModal(r.id));
      } else if(currentTab==="payments"){
        const rows = applyTxFilter(state.payments.slice(), paymentsFilter).sort(byDate);
        openers = rows.map(r=>()=>openPaymentModal(r.id));
      } else if(currentTab==="reports" && reportsSubTab==="modifications"){
        let rows = (state.history||[]).slice().sort((a,b)=>(b.at||"").localeCompare(a.at||""));
        if(historyFilter.customer) rows = rows.filter(h=>historyCustomerName(h)===historyFilter.customer);
        if(historyFilter.year) rows = rows.filter(h=>{ const d=new Date(h.at); return !isNaN(d) && String(d.getFullYear())===historyFilter.year; });
        if(historyFilter.month) rows = rows.filter(h=>{ const d=new Date(h.at); return !isNaN(d) && String(d.getMonth()+1)===historyFilter.month; });
        openers = rows.map(h=>()=>{
          const rec = h.after || h.before;
          const id = rec && rec.id;
          const src = h.entityType==='sale' ? state.purchases : h.entityType==='receipt' ? state.payments : state.customers;
          if(!id || !src.some(x=>x.id===id)){ showToast("هذا السجل محذوف ولم يعد موجوداً"); return; }
          if(h.entityType==='sale') openPurchaseModal(id);
          else if(h.entityType==='receipt') openPaymentModal(id);
          else openCustomerModal(id);
        });
      }
      if(openers){
        document.querySelectorAll("#tabContent tbody tr, #tabContent .lt-rw").forEach((tr,i)=>tr.addEventListener("dblclick", ()=>{ if(openers[i]) openers[i](); }));
      }
    }
    
    document.querySelectorAll('[data-ltperiod]').forEach(b=>b.addEventListener('click',()=>{ const f = currentTab==='payments' ? paymentsFilter : purchasesFilter; f.period = b.dataset.ltperiod === 'all' ? '' : b.dataset.ltperiod; render(); }));
    const cst = document.getElementById('custStatusSel'); if(cst) cst.addEventListener('change',()=>{ custStatus = cst.value; render(); });
    if(currentTab==="customers"){
      document.getElementById("searchCustomers").addEventListener("input",(e)=>{ search.customers=e.target.value; render(); });
      document.querySelectorAll("[data-editcust]").forEach(b=>b.addEventListener("click",()=>openCustomerModal(b.dataset.editcust)));
      document.querySelectorAll("[data-delcust]").forEach(b=>b.addEventListener("click",()=>deleteCustomer(b.dataset.delcust)));
    } else if(currentTab==="purchases"){
      document.getElementById("sortBtn").addEventListener("click", ()=>{ sortDesc=!sortDesc; render(); });
      attachTxFilterListeners('pur', purchasesFilter, true);
      document.querySelectorAll("[data-editpur]").forEach(b=>b.addEventListener("click",()=>openPurchaseModal(b.dataset.editpur)));
      document.querySelectorAll("[data-delpur]").forEach(b=>b.addEventListener("click",()=>{
        const linkedDel = state.payments.find(x=>x.saleId===b.dataset.delpur);
        if(!confirm(linkedDel ? "هل تريد حذف عملية البيع هذه؟ سيتم أيضاً حذف سند القبض وسند الصرف المرتبطين بها (إن وُجدا)." : "هل تريد حذف عملية البيع هذه؟")) return;
        { const r0 = state.purchases.find(p=>p.id===b.dataset.delpur); if(r0 && isLocked(r0.date)){ showToast("هذه الفترة مقفلة ولا يمكن تعديل حركاتها"); return; } }
        const rec = state.purchases.find(p=>p.id===b.dataset.delpur);
        state.purchases = state.purchases.filter(p=>p.id!==b.dataset.delpur);
        if(rec) logHistory('sale', 'delete', Object.assign({}, rec), null);
        if(linkedDel){
          state.payments = state.payments.filter(x=>x.id!==linkedDel.id);
          logHistory('receipt', 'delete', Object.assign({}, linkedDel), null);
        }
        if(rec && state.supplierTx) state.supplierTx = state.supplierTx.filter(x=>!(x.saleId===rec.id && x.type==='payment'));
        saveData(); showToast("تم الحذف"); render();
      }));
    } else if(currentTab==="payments"){
      document.getElementById("sortBtn").addEventListener("click", ()=>{ sortDesc=!sortDesc; render(); });
      attachTxFilterListeners('pay', paymentsFilter, true);
      document.querySelectorAll("[data-editpay]").forEach(b=>b.addEventListener("click",()=>openPaymentModal(b.dataset.editpay)));
      document.querySelectorAll("[data-delpay]").forEach(b=>b.addEventListener("click",()=>{
        if(!confirm("هل تريد حذف عملية القبض هذه؟")) return;
        { const r0 = state.payments.find(p=>p.id===b.dataset.delpay); if(r0 && isLocked(r0.date)){ showToast("هذه الفترة مقفلة ولا يمكن تعديل حركاتها"); return; } }
        const rec = state.payments.find(p=>p.id===b.dataset.delpay);
        if(rec && rec.returnItemId) applyReturnLink(rec, null);
        state.payments = state.payments.filter(p=>p.id!==b.dataset.delpay);
        if(rec) logHistory('receipt', 'delete', Object.assign({}, rec), null);
        saveData(); showToast("تم الحذف"); render();
      }));
    } else if(currentTab==="finance"){ window.Ext.bind();
    } else if(currentTab==="reports"){
      if(reportsSubTab==="statements"){
        const statStatus = document.getElementById("statStatusFilter");
        if(statStatus) statStatus.addEventListener("change",(e)=>{ statFilter = e.target.value; render(); });
        const statPaid = document.getElementById("statShowPaid");
        if(statPaid) statPaid.addEventListener("change",(e)=>{ statShowPaid = e.target.checked; render(); });
        const statCust = document.getElementById("statCustomerFilter");
        if(statCust) statCust.addEventListener("input",(e)=>{ statementsFilter.customer = e.target.value; render(); });
        const statMonth = document.getElementById("statMonthFilter");
        if(statMonth) statMonth.addEventListener("change",(e)=>{ statementsFilter.month = e.target.value; render(); });
        const statYear = document.getElementById("statYearFilter");
        if(statYear) statYear.addEventListener("change",(e)=>{ statementsFilter.year = e.target.value; render(); });
        const statClear = document.getElementById("statClearFilterBtn");
        if(statClear) statClear.addEventListener("click", ()=>{ statFilter='all'; statementsFilter.customer=''; statementsFilter.month=''; statementsFilter.year=''; statementsFilter.top=''; statementsFilter.min=''; render(); });
        const statTop = document.getElementById("statTopFilter");
        if(statTop) statTop.addEventListener("input",(e)=>{ statementsFilter.top = normNum(e.target.value); render(); });
        const statMin = document.getElementById("statMinFilter");
        if(statMin) statMin.addEventListener("input",(e)=>{ statementsFilter.min = normNum(e.target.value); render(); });
        const shareStatBtn = document.getElementById("shareStatementsBtn");
        if(shareStatBtn) shareStatBtn.addEventListener("click", ()=>{
          const lines = lastStatementsList.map(c=>`${c.name}: مستحق ${money(Math.max(0,c.balance))}`);
          const text = `كشوف حسابات العملاء\n${lines.join('\n')}`;
          shareText('كشوف حسابات العملاء', text);
        });
        document.querySelectorAll("[data-opencustomer]").forEach(card=>card.addEventListener("click",()=>{
          openCustomerDetail(card.dataset.opencustomer);
        }));
      } else if(reportsSubTab==="incomeList"){
        if(incomeListUnlocked){
          document.getElementById("lockIncomeListBtn").addEventListener("click", ()=>{
            incomeListUnlocked = false;
            render();
          });
          attachTxFilterListeners('inc', incomeFilter, true);
          document.querySelectorAll("[data-supplierinput]").forEach(inp=>inp.addEventListener("change",(e)=>{
            const rec = state.purchases.find(p=>p.id===inp.dataset.supplierinput);
            if(!rec) return;
            const before = Object.assign({}, rec);
            const val = e.target.value.trim();
            if(rec.supplier === val) return;
            rec.supplier = val;
            rec.updatedAt = new Date().toISOString();
            logHistory('sale', 'update', before, Object.assign({}, rec));
            saveData(); showToast("تم حفظ المورّد");
          }));
        } else {
          const hasPassword = !!(state.settings.incomeListPassword);
          const submit = () => {
            const p1 = document.getElementById("incomeListPassInput").value;
            const errEl = document.getElementById("incomeListError");
            if(hasPassword){
              if(!checkIncomePw(p1)){ errEl.textContent = "كلمة المرور غير صحيحة"; return; }
              incomeListUnlocked = true;
              render();
            } else {
              const p2 = document.getElementById("incomeListPassInput2").value;
              if(!p1 || p1.length < 4){ errEl.textContent = "كلمة المرور قصيرة جداً (٤ أحرف على الأقل)"; return; }
              if(p1 !== p2){ errEl.textContent = "كلمتا المرور غير متطابقتين"; return; }
              state.settings.incomeListPassword = hashPw(p1);
              saveData();
              incomeListUnlocked = true;
              render();
            }
          };
          document.getElementById("incomeListSubmitBtn").addEventListener("click", submit);
          document.getElementById("incomeListPassInput").addEventListener("keydown",(e)=>{ if(e.key==="Enter") submit(); });
        }
      } else if(reportsSubTab==="modifications"){
        attachTxFilterListeners('hist', historyFilter, true);
      } else if(reportsSubTab==="settings"){
        document.getElementById("saveSettingsBtn").addEventListener("click", ()=>{
          const days = parseInt(document.getElementById("overdueDaysInput").value,10);
          const cur = document.getElementById("currencyInput").value.trim() || "₪";
          state.settings.overdueDays = isNaN(days)?45:days;
          state.settings.currency = cur;
          state.settings.showCurrency = document.getElementById("showCurrencyInput").value !== "no";
          saveData(); showToast("تم حفظ الإعدادات"); render();
        });
        document.getElementById("exportBtn").addEventListener("click", exportBackup);
        const rfile = document.getElementById("restoreFile");
        document.getElementById("restoreBtn").addEventListener("click", ()=>rfile.click());
        rfile.addEventListener("change", ()=>{
          const f = rfile.files && rfile.files[0]; if(!f) return;
          const fr = new FileReader();
          fr.onload = ()=>{ try{ openRestoreModal(JSON.parse(fr.result)); }catch(e){ showToast('تعذّرت قراءة الملف — تأكد أنه ملف نسخة احتياطية بصيغة JSON'); } rfile.value = ''; };
          fr.readAsText(f);
        });
        document.getElementById("trashBtn").addEventListener("click", openTrashModal);
        const installBtn = document.getElementById("installAppBtn"); if(installBtn) installBtn.addEventListener("click", installApp);
        document.getElementById("saveLockBtn").addEventListener("click", ()=>{
          const v = document.getElementById("lockedBeforeInput").value;
          if(v) state.settings.lockedBefore = v; else delete state.settings.lockedBefore;
          const dl = parseFloat(document.getElementById("defaultLimitInput").value)||0;
          if(dl > 0) state.settings.defaultCreditLimit = dl; else delete state.settings.defaultCreditLimit;
          saveData(); showToast("تم حفظ تاريخ إغلاق الفترات"); render();
        });
        document.getElementById("staffModeBtn").addEventListener("click", ()=>{
          if(!confirm("سيُفعَّل وضع الموظف على هذا الجهاز ولن تتمكن من الخروج منه إلا بكلمة مرور حسابك. متابعة؟")) return;
          localStorage.setItem("staffMode","1"); goHome();
        });
        document.getElementById("wrapCellsInput").addEventListener("change",(e)=>{
          state.settings.wrapCells = e.target.value === "yes";
          saveData(); render();
        });
        document.querySelectorAll("[data-colkey]").forEach(cb=>cb.addEventListener("change",(e)=>{
          if(!state.settings.columns) state.settings.columns = {};
          state.settings.columns[cb.dataset.colkey] = e.target.checked;
          saveData(); render();
        }));
        if(document.getElementById("resetPassBtn")) document.getElementById("resetPassBtn").addEventListener("click", ()=>{
          const email = fbAuth.currentUser && fbAuth.currentUser.email;
          if(!email) return;
          fbAuth.sendPasswordResetEmail(email)
            .then(()=>showToast("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك"))
            .catch(err=>showToast(translateAuthError(err.code)));
        });
        document.getElementById("signOutBtn").addEventListener("click", ()=>{
          if(confirm("هل تريد تسجيل الخروج؟")) fbAuth.signOut();
        });
        const linkGoogleBtn = document.getElementById("linkGoogleBtn");
        if(linkGoogleBtn) linkGoogleBtn.addEventListener("click", ()=>{
          const u = fbAuth.currentUser;
          if(!u) return;
          const provider = new firebase.auth.GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          u.linkWithPopup(provider)
            .then(()=>showToast("تم ربط حساب Google، يمكنك الآن الدخول به"))
            .catch(err=>showToast(err.code==='auth/credential-already-in-use'
              ? 'حساب Google هذا مرتبط بمستخدم آخر، احذفه من Firebase أولاً'
              : translateAuthError(err.code)));
        });
        const enableTotpBtn = document.getElementById("enableTotpBtn");
        if(enableTotpBtn) enableTotpBtn.addEventListener("click", openTotpSetupModal);
        const disableTotpBtn = document.getElementById("disableTotpBtn");
        if(disableTotpBtn) disableTotpBtn.addEventListener("click", openTotpDisableModal);
        const resetIncomeBtn = document.getElementById("resetIncomeListPassBtn");
        if(resetIncomeBtn){
          resetIncomeBtn.addEventListener("click", ()=>{
            if(confirm("سيتم حذف كلمة مرور قائمة الدخل الحالية، وستحتاج لإنشاء واحدة جديدة عند الدخول للشاشة. متابعة؟")){
              delete state.settings.incomeListPassword;
              incomeListUnlocked = false;
              saveData(); showToast("تم إعادة تعيين كلمة المرور"); render();
            }
          });
        }
        const importBtn = document.getElementById("importTaqseetBtn");
        if(importBtn && !state.settings.importedTaqseet2024) importBtn.addEventListener("click", importTaqseet2024);
        const importOldDebtsBtn = document.getElementById("importOldDebtsBtn");
        if(importOldDebtsBtn && !state.settings.importedOldDebtsPre2023) importOldDebtsBtn.addEventListener("click", importOldDebtsPre2023);
      }
      if(reportsSubTab==="statistics") attachTxFilterListeners('gst', statsFilter, false);
    }
  }

  window.AppAPI = { icon, openSupplierDetail, pageify, pgSlice, pgReset: ()=>{ Object.keys(pgLimits).forEach(k=>delete pgLimits[k]); }, isCashReceipt, get state(){return state;}, save:saveData, render, money, esc, fmtDate, uid, toast:showToast, logHistory, computeAccounts, allCustomerNames };

  if('serviceWorker' in navigator){
    window.addEventListener('load', ()=>{
      navigator.serviceWorker.register('service-worker.js').catch(()=>{});
    });
  }
})();
