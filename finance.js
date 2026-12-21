(function(){
"use strict";
const A=()=>window.AppAPI, S=()=>A().state;
const E=v=>A().esc(v), M=v=>A().money(v), D=v=>A().fmtDate(v);
const n=v=>Number(v)||0, today=()=>new Date().toISOString().slice(0,10);
const sum=(arr,f)=>arr.reduce((t,x)=>t+n(f(x)),0);
const isCash=p=>!p.kind||p.kind==='payment';
let sub='accounts';
let supShowPaid=false,supFilter='';   // كشف الموردين: الافتراضي غير المسددة فقط

function addMonths(d,k){const x=new Date(d);if(isNaN(x))return d;x.setMonth(x.getMonth()+k);return x.toISOString().slice(0,10);}
function dueCount(pl,cnt){let c=0;const m=cnt!=null?cnt:n(pl.count);for(let k=0;k<m;k++){if(addMonths(pl.firstDue,k)<=today())c++;}return c;}

// ---------- generic small form modal ----------
function form(title,fields,onSave){
  const w=document.createElement('div');w.className='overlay';
  w.innerHTML=`<div class="modal" style="max-width:440px"><h3>${title}</h3><div class="grid2">${fields.map(f=>`
    <div class="field" style="${f.wide?'grid-column:1/-1':''}"><label>${f.label}</label>${f.options
      ?`<select id="x_${f.id}">${f.options.map(o=>`<option value="${E(o[0])}" ${String(f.value)===String(o[0])?'selected':''}>${E(o[1])}</option>`).join('')}</select>`
      :`<input id="x_${f.id}" type="${f.type==='number'?'text':(f.type||'text')}"${f.type==='number'?' inputmode="decimal" dir="ltr"':''} value="${E(f.value==null?'':f.value)}">`}</div>`).join('')}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-x="c">إلغاء</button><button class="btn btn-primary" data-x="s">حفظ</button></div></div>`;
  A().pageify(w);
  document.body.appendChild(w);
  w.addEventListener('click',e=>{
    if(e.target===w||e.target.dataset.x==='c') w.remove();
    if(e.target.dataset.x==='s'){
      const v={};fields.forEach(f=>{let t=w.querySelector('#x_'+f.id).value.trim();
        if(f.type==='number')t=t.replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[۰-۹]/g,x=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(x)).replace(/[٫]/g,'.').replace(/[٬,\s]/g,'');
        v[f.id]=t;});
      if(onSave(v)!==false) w.remove();
    }});
}
const done=()=>{A().save();A().render();};
const need=(c,m)=>{if(!c){A().toast(m);return true;}return false;};

// ---------- calculations ----------
function accBal(a){const s=S();
  return n(a.opening)+sum(s.payments.filter(p=>p.accountId===a.id&&isCash(p)),p=>p.amount)
    -sum(s.supplierTx.filter(t=>t.type==='payment'&&t.accountId===a.id),t=>t.amount);}
const supNames=()=>[...new Set((S().suppliers||[]).map(x=>x.name).concat(S().supplierTx.map(t=>t.supplier)).concat(S().inventory.map(i=>i.supplier)).filter(Boolean))].sort();
const supBal=nm=>{const t=S().supplierTx.filter(x=>x.supplier===nm);
  return sum(t.filter(x=>x.type==='purchase'),x=>x.amount)-sum(t.filter(x=>x.type==='payment'),x=>x.amount);};

// customers are matched by id (customerId, or looked up from the name for records not yet stamped) — renames can't split an account
function ctx(){const s=S(),m={},by={};s.customers.forEach(c=>{m[c.name]=c.id;by[c.id]=c;});
  return {s,by,key:(r,f)=>r.customerId||m[r[f||'customerName']]||('n:'+r[f||'customerName']),nm:(k,fb)=>by[k]?by[k].name:fb};}
function groups(){const {s,key,nm}=ctx(),g={};
  const get=(k,fb)=>g[k]||(g[k]={id:k,name:nm(k,fb),ps:[],rec:0,pays:[]});
  s.purchases.forEach(p=>get(key(p),p.customerName).ps.push(p));
  s.payments.forEach(p=>{const gr=get(key(p),p.customerName);gr.rec+=n(p.amount);gr.pays.push(p);});
  return Object.values(g);}
const chqName=c=>{const u=S().customers.find(x=>x.id===c.customerId);return u?u.name:c.customer;};

// أعمار الديون: نفس أرصدة «كشوف حسابات العملاء» تماماً (المبيعات − كل المقبوضات لكل عميل)، موزّعة على أعمار الفواتير بنظام الأقدم أولاً.
// المبيعات السالبة (تصحيحات) تُعامل كقبض، فيطابق مجموع الأعمار «المبلغ المتبقي» في كشف الحساب بالضبط.
function aging(){const now=Date.now(),res=[],s=S(),by={};
  s.purchases.forEach(p=>{const k=(p.customerName||'').trim()||'(بدون اسم)';(by[k]=by[k]||[]).push(p);});
  A().computeAccounts().forEach(c=>{if(!(c.balance>0.009))return;
    const sales=(by[c.name]||[]).slice().sort((x,y)=>(x.date||'').localeCompare(y.date||''));
    let credit=c.totalCredit;sales.forEach(p=>{if(n(p.price)<0)credit-=n(p.price);});
    const bk=[0,0,0,0];
    sales.forEach(p=>{const pr=n(p.price);if(pr<=0)return;const paid=Math.min(pr,credit);credit-=paid;const u=pr-paid;if(u<=0)return;
      const age=Math.floor((now-new Date(p.date))/864e5);bk[!(age>30)&&age===age?0:age<=60?1:age<=90?2:3]+=u;});
    const cu=s.customers.find(x=>x.name===c.name);
    res.push({id:cu?cu.id:'',name:c.name,bk,t:c.balance});});
  return res.sort((x,y)=>y.t-x.t);}

function planRows(){const rows=[];
  groups().forEach(gr=>{const ps=gr.ps;if(!ps.some(p=>p.plan))return;const rec=gr.rec;
    let exp=0,next=null,nextAmt=0;
    ps.forEach(p=>{
      if(!p.plan){if((p.date||'')<=today())exp+=n(p.price);return;}
      const a=n(p.plan.amount),day=String(p.date||'').slice(0,10),down=sum(gr.pays.filter(x=>isCash(x)&&String(x.date||'').slice(0,10)===day),x=>x.amount),
        c=n(p.plan.count)||Math.max(1,Math.ceil(Math.max(0,n(p.price)-down)/Math.max(a,1))),up=Math.max(0,n(p.price)-c*a),dc=dueCount(p.plan,c);
      if((p.date||'')<=today())exp+=up;exp+=Math.min(dc,c)*a;
      if(dc<c){const d=addMonths(p.plan.firstDue,dc);if(!next||d<next){next=d;nextAmt=a;}}});
    rows.push({id:gr.id,name:gr.name,bal:sum(ps,p=>p.price)-rec,late:Math.max(0,exp-rec),next,nextAmt});});
  return rows.sort((x,y)=>y.late-x.late);}

function waLink(key,msg){
  const c=S().customers.find(x=>x.id===key)||S().customers.find(x=>x.name===key);let d=((c&&c.phone)||'').replace(/\D/g,'');
  if(!d)return null;if(d.startsWith('00'))d=d.slice(2);else if(d.startsWith('0'))d='970'+d.slice(1);else if(d.length===9)d='970'+d;
  return 'https://wa.me/'+d+'?text='+encodeURIComponent(msg);}

// ---------- views ----------
function vAcc(){const s=S(),un=s.payments.filter(p=>!p.accountId&&isCash(p));
  return `<div class="card"><div class="card-head"><button class="btn btn-primary btn-sm" data-act="addAcc">+ حساب</button></div>
  ${s.accounts.length?`<div class="table-wrap"><table><thead><tr><th>الحساب</th><th>الرصيد الحالي</th><th></th></tr></thead><tbody>
  ${s.accounts.map(a=>`<tr><td class="name-cell">${E(a.name)}</td><td class="num">${M(accBal(a))}</td><td><button class="btn btn-ghost btn-sm" data-act="accStmt" data-id="${a.id}">كشف حساب</button> <button class="icon-btn" data-act="editAcc" data-id="${a.id}" title="تعديل">✎</button><button class="icon-btn" data-act="delAcc" data-id="${a.id}">✕</button></td></tr>`).join('')}
  </tbody><tfoot><tr><td style="font-weight:800">الإجمالي</td><td class="num" style="font-weight:800">${M(sum(s.accounts,accBal))}</td><td></td></tr></tfoot></table></div>`
  :'<div class="empty"><b>لا توجد حسابات</b>أضف صندوقاً أو حساباً بنكياً، ثم اختره عند تسجيل كل قبض.</div>'}
  <p class="hint tip">مقبوضات بلا حساب محدد: ${un.length} (${M(sum(un,x=>x.amount))}) <span class="tip"> — لا تدخل في أرصدة الحسابات.</span></p></div>`;}

function vInv(){const s=S(),free=s.purchases.filter(p=>!s.inventory.some(i=>i.purchaseId===p.id))
    .sort((x,y)=>(y.date||'').localeCompare(x.date||'')).slice(0,150);
  const opts=`<option value="">ربط ببيعة…</option>`+free.map(p=>`<option value="${p.id}">${E(p.customerName)} — ${E(p.productName||'')} — ${D(p.date)}</option>`).join('');
  const sups=supNames();
  return `<div class="card"><div class="card-head"><h2>المخزون</h2><button class="btn btn-primary btn-sm" data-act="addItem">+ جهاز</button></div>
  <p class="hint tip">في المخزون: ${s.inventory.filter(i=>i.status!=='sold').length} جهاز · قيمته ${M(sum(s.inventory.filter(i=>i.status!=='sold'),i=>i.cost))}. <span class="tip">ربط الجهاز ببيعة يضبط التكلفة والربح والمورّد فيها تلقائياً.</span></p>
  ${s.inventory.length?`<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>الجهاز</th><th>IMEI</th><th>المورّد</th><th>التكلفة</th><th>الحالة</th><th></th></tr></thead><tbody>
  ${A().pgSlice('inv',s.inventory.slice().sort((x,y)=>(y.date||'').localeCompare(x.date||''))).map(i=>`<tr><td class="name-cell">${E(i.name)}<div style="font-size:11px;font-weight:600;color:var(--ac)">${E(i.itemCode||'')}</div></td><td class="muted">${E(i.imei)||'—'}</td><td>${E(i.supplier)||'—'}</td><td class="num">${M(i.cost)}</td>
  <td>${i.status==='sold'?'<span class="badge badge-ok">مباع</span>':`<select data-link="${i.id}">${opts}</select>`}</td><td><button class="icon-btn" data-act="delItem" data-id="${i.id}">✕</button></td></tr>`).join('')}
  </tbody></table></div>`:'<div class="empty"><b>المخزون فارغ</b></div>'}</div>
  <div class="card"><div class="card-head"><h2>فواتير المشتريات</h2><div class="row"><button class="btn btn-ghost btn-sm" data-act="addSupplier">+ مورد</button></div></div>
  <p class="hint tip">كل فاتورة مبيعات جديدة تُنشئ هنا فاتورة مشتريات تلقائياً (المورد والتكلفة والمنتج والتاريخ من الفاتورة). عدّل الفواتير التلقائية من فاتورة المبيعات نفسها.</p>
  ${s.supplierTx.filter(t=>t.type==='purchase').length?`<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>التاريخ / الرقم</th><th>المورّد</th><th>المنتج</th><th>المبلغ</th><th>المصدر</th><th></th></tr></thead><tbody>
  ${s.supplierTx.filter(t=>t.type==='purchase').sort((x,y)=>(y.date||'').localeCompare(x.date||'')).slice(0,50).map(t=>`<tr><td class="muted">${D(t.date)}<div style="font-size:11px;font-weight:600;color:var(--ac)">${E(t.code||'')}</div></td><td class="name-cell">${E(t.supplier)}</td><td dir="auto" style="white-space:normal">${E(t.notes)||'—'}</td><td class="num">${M(t.amount)}</td><td>${t.auto?'<span class="badge badge-ok">من فاتورة مبيعات</span>':'<span class="badge badge-muted">يدوي</span>'}</td><td><button class="icon-btn" data-act="editStx" data-id="${t.id}" title="تعديل">✎</button>${t.auto?'':`<button class="icon-btn" data-act="delStx" data-id="${t.id}">✕</button>`}</td></tr>`).join('')}
  </tbody></table></div>`:'<div class="empty"><b>لا توجد عمليات شراء</b></div>'}</div>
  <div class="card"><div class="card-head"><h2>سندات الصرف (دفعات للموردين)</h2></div>
  ${s.supplierTx.filter(t=>t.type==='payment').length?`<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>التاريخ / الرقم</th><th>المورّد</th><th>الحساب</th><th>ملاحظات</th><th>المبلغ</th><th></th></tr></thead><tbody>
  ${s.supplierTx.filter(t=>t.type==='payment').sort((x,y)=>(y.date||'').localeCompare(x.date||'')).slice(0,50).map(t=>{const ac=s.accounts.find(x=>x.id===t.accountId);return `<tr><td class="muted">${D(t.date)}<div style="font-size:11px;font-weight:600;color:var(--ac)">${E(t.code||'')}</div></td><td class="name-cell">${E(t.supplier)}</td><td class="muted">${E(ac?ac.name:'—')}</td><td dir="auto" class="muted" style="white-space:normal">${E(t.notes)||'—'}</td><td class="num">${M(t.amount)}</td><td><button class="icon-btn" data-act="editStx" data-id="${t.id}" title="تعديل">✎</button><button class="icon-btn" data-act="delStx" data-id="${t.id}">✕</button></td></tr>`;}).join('')}
  </tbody></table></div>`:'<div class="empty"><b>لا توجد سندات صرف</b>أضف سند صرف من زر «+ إضافة» في أعلى الصفحة.</div>'}</div>
  <div class="card"><div class="card-head"><h2>ذمم الموردين</h2></div>
  ${sups.length?`<div class="table-wrap"><table><thead><tr><th>المورّد</th><th>مشتريات</th><th>مدفوع</th><th>المتبقي عليك</th></tr></thead><tbody>
  ${sups.map(nm=>{const t=s.supplierTx.filter(x=>x.supplier===nm);return `<tr><td class="name-cell">${E(nm)}</td><td class="num">${M(sum(t.filter(x=>x.type==='purchase'),x=>x.amount))}</td><td class="num">${M(sum(t.filter(x=>x.type==='payment'),x=>x.amount))}</td><td class="num debit">${M(supBal(nm))}</td></tr>`;}).join('')}
  </tbody></table></div>`:'<div class="empty"><b>لا توجد ذمم</b></div>'}</div>`;}

function vPlans(){const rows=planRows();
  return `<div class="card"><div class="card-head"><h2>جدولة الأقساط والتنبيهات</h2><button class="btn btn-primary btn-sm" data-act="addPlan">+ جدول لعملية بيع</button></div>
  <p class="hint tip">المتأخر = ما استحق حتى اليوم (الدفعة الأولى + الأقساط المستحقة) ناقص كل مقبوضات العميل. العمليات بلا جدول تُعتبر مستحقة فوراً.</p>
  ${rows.length?`<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>العميل</th><th>المتبقي</th><th>المتأخر</th><th>القسط القادم</th><th></th></tr></thead><tbody>
  ${A().pgSlice('plans',rows).map(r=>`<tr><td class="name-cell">${E(r.name)}</td><td class="num">${M(Math.max(0,r.bal))}</td><td class="num ${r.late>0?'debit':''}">${M(r.late)}</td><td>${r.next?D(r.next)+' · '+M(r.nextAmt):'—'}</td>
  <td>${r.late>0?`<button class="btn btn-ghost btn-sm" data-act="remind" data-cid="${E(r.id)}" data-name="${E(r.name)}" data-late="${r.late}">تذكير واتساب</button>`:''}</td></tr>`).join('')}
  </tbody></table></div>`:'<div class="empty"><b>لا توجد جداول أقساط</b>اضغط «+ جدول» وحدد عملية بيع.</div>'}</div>`;}

function vChq(){const s=S(),st={pending:['معلّق','badge-warn'],cashed:['محصَّل','badge-ok'],returned:['مرتجع','badge-bad']};
  return `<div class="card"><div class="card-head"><h2>الشيكات والكمبيالات</h2><button class="btn btn-primary btn-sm" data-act="addChq">+ شيك</button></div>
  ${s.cheques.length?`<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>العميل</th><th>الرقم</th><th>البنك</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th><th></th></tr></thead><tbody>
  ${A().pgSlice('chq',s.cheques.slice().sort((x,y)=>(x.dueDate||'').localeCompare(y.dueDate||''))).map(c=>`<tr><td class="name-cell">${E(chqName(c))}</td><td>${E(c.number)}</td><td>${E(c.bank)||'—'}</td><td class="num">${M(c.amount)}</td><td>${D(c.dueDate)}</td>
  <td><span class="badge ${st[c.status][1]}">${st[c.status][0]}</span></td><td>${c.status==='pending'?`<button class="btn btn-ghost btn-sm" data-act="chq" data-id="${c.id}" data-st="cashed">تحصيل</button> <button class="btn btn-ghost btn-sm" data-act="chq" data-id="${c.id}" data-st="returned">مرتجع</button>`:''}</td></tr>`).join('')}
  </tbody></table></div>`:'<div class="empty"><b>لا توجد شيكات</b></div>'}
  <p class="hint tip">عند «تحصيل» يُنشأ قبض تلقائياً للعميل في الحساب المحدد.</p></div>`;}

function vRep(){const s=S(),ag=aging(),tot=[0,1,2,3].map(i=>sum(ag,r=>r.bk[i]));
  const recv=sum(ag,r=>r.t),invV=sum(s.inventory.filter(i=>i.status!=='sold'),i=>i.cost),cash=sum(s.accounts,accBal),pay=sum(supNames(),supBal);
  const accs=A().computeAccounts(),stTot=sum(accs,c=>Math.max(0,c.balance)),cred=sum(accs,c=>c.balance<-0.009?-c.balance:0),
    recon=ag.length?(Math.abs(stTot-recv)<0.01?`<p class="hint tip" style="color:var(--ok)">✓ الإجمالي ${M(recv)} يطابق مجموع «المبلغ المتبقي» في كشوف حسابات العملاء${cred>0.009?` (لا يشمل أرصدة دائنة للعملاء بقيمة ${M(cred)} دفعوها زيادة)`:''}.</p>`:`<p class="hint tip" style="color:var(--bad)">⚠ فرق بين أعمار الديون (${M(recv)}) وكشوف الحسابات (${M(stTot)}).</p>`):'';
  const mo={},g=k=>mo[k]=mo[k]||{i:0,o:0};
  s.payments.filter(isCash).forEach(p=>{const k=(p.date||'').slice(0,7);if(k)g(k).i+=n(p.amount);});
  s.supplierTx.filter(t=>t.type==='payment').forEach(t=>{const k=(t.date||'').slice(0,7);if(k)g(k).o+=n(t.amount);});
  const ks=Object.keys(mo).sort().reverse().slice(0,24);
  return `<div class="card"><div class="card-head"><h2>ميزانية مبسّطة</h2></div><div class="cstats">
  <div class="cstat"><b>${M(recv)}</b><small>ذمم العملاء</small></div><div class="cstat"><b>${M(invV)}</b><small>قيمة المخزون</small></div>
  <div class="cstat"><b>${M(cash)}</b><small>الصناديق والبنوك</small></div><div class="cstat"><b class="debit">${M(pay)}</b><small>ذمم الموردين (عليك)</small></div>
  <div class="cstat"><b>${M(recv+invV+cash-pay)}</b><small>صافي رأس المال</small></div>
  <div class="cstat"><b>${M(sum(s.payments.filter(p=>!isCash(p)),p=>p.amount))}</b><small>خصومات ومرتجعات (غير نقدية)</small></div></div></div>
  <div class="card"><div class="card-head"><h2>أعمار الديون</h2><button class="btn btn-ghost btn-sm" data-act="csv">تصدير CSV</button></div>
  ${recon}${ag.length?`<div class="table-wrap"><table style="table-layout:auto"><thead><tr><th>العميل</th><th>0-30</th><th>31-60</th><th>61-90</th><th>+90</th><th>الإجمالي</th></tr></thead><tbody>
  ${A().pgSlice('aging',ag).map(r=>`<tr><td class="name-cell">${E(r.name)}</td>${r.bk.map(v=>`<td class="num muted">${v?M(v):'—'}</td>`).join('')}<td class="num">${M(r.t)}</td></tr>`).join('')}
  </tbody><tfoot><tr><td style="font-weight:800">الإجمالي</td>${tot.map(v=>`<td class="num" style="font-weight:800">${M(v)}</td>`).join('')}<td class="num" style="font-weight:800">${M(recv)}</td></tr></tfoot></table></div>`:'<div class="empty"><b>لا توجد ديون</b></div>'}</div>
  <div class="card"><div class="card-head"><h2>التدفق النقدي الشهري</h2></div>
  ${ks.length?`<div class="table-wrap"><table><thead><tr><th>الشهر</th><th>داخل (مقبوضات)</th><th>خارج (موردون)</th><th>الصافي</th></tr></thead><tbody>
  ${ks.map(k=>`<tr><td class="name-cell">${k}</td><td class="num credit">${M(mo[k].i)}</td><td class="num debit">${M(mo[k].o)}</td><td class="num">${M(mo[k].i-mo[k].o)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty"><b>لا توجد بيانات</b></div>'}</div>`;}


// ---------- كشف حساب الموردين: بطاقة لكل مورّد، وعند الضغط عليها يُفتح كشف حركاته بنفس نموذج كشف العميل ----------
function supStats(nm){const t=S().supplierTx.filter(x=>x.supplier===nm),b=t.filter(x=>x.type==='purchase'),p=t.filter(x=>x.type==='payment');
  const last=a=>a.reduce((m,x)=>(x.date||'')>m?(x.date||''):m,'');
  const lastAmt=a=>{let m=null;a.forEach(x=>{if(!m||(x.date||'')>=(m.date||''))m=x;});return m?n(m.amount):0;};
  const cost=sum(b,x=>x.amount),paid=sum(p,x=>x.amount);return {name:nm,code:(supRec(nm)||{}).code||'',cost,paid,rem:cost-paid,lastBuy:last(b),lastPay:last(p),lastBuyAmt:lastAmt(b),lastPayAmt:lastAmt(p),count:t.length};}
const swLbl=(id,on,txt)=>`<label class="sw-lbl"><input type="checkbox" id="${id}" ${on?'checked':''}> ${txt}</label>`;

function supCard(r){const ic=A().icon;
  const due=Math.max(0,r.rem);
  return `<div class="customer-card cc" data-opensup="${E(r.name)}" style="cursor:pointer"><div class="cc-top"><div class="cc-id"><div class="customer-name">${E(r.name)}</div><div class="cc-bot"><span class="sup-tag">مورد</span>${r.code?`<span class="lt-c-code">${E(r.code)}</span>`:''}</div></div>
    <div class="cc-amt-box ${due>0.009?'debit':'credit'}"><div class="cc-amt">${M(due)}</div></div></div>
    <div class="cc-rows"><div class="cc-list">
    <div class="cc-row"><span class="cc-ic">${ic('cart')}</span><b class="cc-dt">${r.lastBuy?D(r.lastBuy):'—'}</b><span class="cc-l cc-mid">شراء</span><span class="cc-neg" dir="ltr">${r.lastBuy?'−'+M(r.lastBuyAmt):''}</span></div>
    <div class="cc-row"><span class="cc-ic">${ic('receive')}</span><b class="cc-dt">${r.lastPay?D(r.lastPay):'—'}</b><span class="cc-l cc-mid">دفع</span><span class="cc-pos" dir="ltr">${r.lastPay?'+'+M(r.lastPayAmt):''}</span></div></div></div></div>`;}

function vSupSt(){const q=supFilter.trim().toLowerCase();
  let rows=supNames().map(supStats).filter(r=>r.count>0&&(!q||r.name.toLowerCase().includes(q)||(r.code||'').toLowerCase().includes(q)));
  if(!supShowPaid)rows=rows.filter(r=>r.rem>0.009);
  rows.sort((x,y)=>y.rem-x.rem||x.name.localeCompare(y.name,'ar'));
  return `<div class="card"><div class="card-head"><h2>كشف حساب الموردين</h2><div class="row">${swLbl('supShowPaid',supShowPaid,'المسددة')}</div></div>
  <div class="lt-tools" style="margin:10px 0 0"><input type="text" id="supSearch" class="lt-search" placeholder="بحث باسم المورّد" value="${E(supFilter)}"></div>
  <p class="hint tip">${rows.length} مورّد ${supShowPaid?'(مع المسددين)':'عليهم دفعات'} — اضغط على أي مورّد لعرض كل حركاته.</p>
  ${rows.length?A().pgSlice('supst',rows).map(supCard).join(''):'<div class="empty"><b>لا توجد حسابات موردين غير مسددة</b>فعّل «المسددة» لعرض كل الموردين.</div>'}</div>`;}

// ---------- قائمة الموردين: الاسم والهاتف والعنوان والملاحظات ----------
const supRec=nm=>(S().suppliers||[]).find(x=>x.name===nm);
const supHasTx=nm=>S().supplierTx.some(t=>t.supplier===nm)||S().inventory.some(i=>i.supplier===nm)||S().purchases.some(p=>p.supplier===nm);
function vSups(){const names=supNames(),ic=A().icon('truck');
  return `<div class="lt-page"><div class="card"><div class="card-head"><h2>قائمة الموردين</h2><button class="btn btn-primary btn-sm" data-act="addSupplier">+ مورد</button></div></div>
  <p class="hint tip">${names.length} مورّد</p>
  ${names.length?`<div class="lt-list">${A().pgSlice('sups',names).map((nm,i)=>{const r=supRec(nm)||{};return `<div class="lt-rw"><span class="lt-ic" style="color:${['#3b82f6','#a855f7','#22c55e','#f59e0b','#ef4444','#06b6d4'][i%6]}">${ic}</span>
    <div class="lt-f"><div class="lt-ln"><span class="lt-nm">${E(nm)}</span>${r.code?`<span class="lt-c-code">${E(r.code)}</span>`:''}</div>
    ${r.phone||r.address?`<div class="lt-ln">${r.phone?`<span class="lt-c-ph" dir="ltr">${E(r.phone)}</span>`:''}${r.address?`<span class="lt-c-ad" dir="auto">${E(r.address)}</span>`:''}</div>`:''}
    ${r.notes?`<div class="lt-ln"><span class="lt-c-nt" dir="auto">${E(r.notes)}</span></div>`:''}</div>
    <div class="lt-act"><button class="icon-btn" data-act="editSupplier" data-name="${E(nm)}" title="تعديل">✎</button><button class="icon-btn" data-act="delSupplier" data-name="${E(nm)}" title="حذف">✕</button></div></div>`;}).join('')}</div>`
  :'<div class="empty"><b>لا يوجد موردون</b>اضغط «+ مورد» لإضافة أول مورّد.</div>'}</div>`;}

// ---------- كشف حساب الصندوق / الحساب البنكي ----------
// الحركات: سندات القبض المسجّلة على الحساب (+) وسندات الصرف للموردين من الحساب (−) ، والرصيد = الافتتاحي + القبض − الصرف (نفس رصيد جدول الحسابات)
function accMoves(a){const s=S(),m=[],dd=x=>String(x||'').slice(0,10);
  s.payments.forEach(p=>{if(p.accountId===a.id&&isCash(p))m.push({d:dd(p.date),c:p.createdAt||'',code:p.code||'',who:p.customerName||'',note:p.notes||'',inn:n(p.amount),out:0});});
  s.supplierTx.forEach(t=>{if(t.type==='payment'&&t.accountId===a.id)m.push({d:dd(t.date),c:t.createdAt||'',code:t.code||'',who:t.supplier||'',note:t.notes||'',inn:0,out:n(t.amount)});});
  return m.sort((x,y)=>x.d.localeCompare(y.d)||x.c.localeCompare(y.c)||x.code.localeCompare(y.code));}
function accDetail(id){const a=S().accounts.find(x=>x.id===id);if(!a)return;
  let from='',to='';const ic=A().icon,w=document.createElement('div');w.className='overlay';document.body.appendChild(w);
  const draw=()=>{const all=accMoves(a),bef=from?all.filter(m=>m.d<from):[],inP=all.filter(m=>(!from||m.d>=from)&&(!to||m.d<=to));
    const open=n(a.opening)+sum(bef,m=>m.inn)-sum(bef,m=>m.out),tin=sum(inP,m=>m.inn),tout=sum(inP,m=>m.out),close=open+tin-tout;
    let run=open;const rows=inP.map(m=>{run+=m.inn-m.out;return Object.assign({bal:run},m);}).reverse(),shown=rows.slice(0,300);
    w.innerHTML=`<div class="modal stmt-ui" style="max-width:720px">
      <div class="su-p su-r su-head"><span class="su-cw">${ic('bank')}</span><div class="su-f1"><h3 class="su-name" data-title="${E(a.name)}">${E(a.name)}</h3><div class="su-m su-s">${a.type==='bank'?'حساب بنكي':'صندوق'}${from||to?' · '+(from?D(from):'…')+' ← '+(to?D(to):'…'):''}</div></div></div>
      <div class="su-p su-r su-duebox"><div class="su-duel">${from||to?'الرصيد نهاية الفترة':'الرصيد الحالي'}</div><span class="su-due ${close<-0.009?'su-neg-fr':'su-pos-fr'}">${M(close)}</span></div>
      <div class="su-p">
        <div class="su-r su-row"><span class="su-ci">${ic('statement')}</span><span class="su-f1 su-m su-big">${from?'الرصيد أول الفترة':'الرصيد الافتتاحي'}</span><b class="su-amt">${M(open)}</b></div>
        <div class="su-r su-row"><span class="su-ci">${ic('receive')}</span><span class="su-f1 su-m su-big">إجمالي القبض (داخل)</span><b class="su-amt">${M(tin)}</b></div>
        <div class="su-r su-row"><span class="su-ci">${ic('send')}</span><span class="su-f1 su-m su-big">إجمالي الصرف (خارج)</span><b class="su-amt">${M(tout)}</b></div></div>
      <div class="su-p share-hide"><div class="su-r su-row"><span class="su-f1 su-m su-s">من تاريخ</span><input type="date" id="as_from" dir="ltr" value="${from}"><span class="su-m su-s">إلى</span><input type="date" id="as_to" dir="ltr" value="${to}"></div></div>
      <div class="su-p">${shown.map(m=>`<div class="su-r su-row"><span class="su-ci">${ic(m.inn?'receive':'send')}</span><div class="su-f1"><div>${m.inn?'قبض':'صرف'}${m.code?` <span class="lt-c-code">${E(m.code)}</span>`:''} <span class="su-m su-s">${D(m.d)}</span></div><div class="su-m su-s" dir="auto">${E(m.who)}${m.note?' — '+E(m.note):''}</div></div>
        <div style="text-align:left"><b class="${m.inn?'su-pos':'su-neg'}">${m.inn?'+'+M(m.inn):'−'+M(m.out)}</b><div class="su-m su-s">${M(m.bal)}</div></div></div>`).join('')
        ||'<div class="su-m" style="padding:8px 4px">لا توجد حركات</div>'}
        ${rows.length>shown.length?`<div class="su-m su-s" style="padding:8px 4px">يظهر آخر ${shown.length} من ${rows.length} حركة — حدّد الفترة لعرض غيرها (الإجماليات أعلاه تشمل كل الحركات).</div>`:''}</div>
      <div class="share-hide su-actions"><button class="su-btn" id="as_close">إغلاق</button></div>
      <div class="su-ft"><b>مكة للهواتف الذكية</b><span class="su-wa">✆</span><span dir="ltr">00970568992022</span></div></div>`;
    w.querySelector('#as_close').addEventListener('click',()=>w.remove());
    w.querySelector('#as_from').addEventListener('change',e=>{from=e.target.value;draw();});
    w.querySelector('#as_to').addEventListener('change',e=>{to=e.target.value;draw();});};
  w.addEventListener('click',e=>{if(e.target===w)w.remove();});draw();}

// ---------- actions ----------
const acctOpts=()=>[['','—']].concat(S().accounts.map(a=>[a.id,a.name]));
function act(a,d){const s=S(),U=A().uid;
  if(a==='accStmt')accDetail(d.id);
  else if(a==='addAcc') form('حساب جديد',[{id:'name',label:'الاسم',wide:1},{id:'type',label:'النوع',options:[['cash','صندوق'],['bank','بنك']]},{id:'opening',label:'رصيد افتتاحي',type:'number'}],
    v=>{if(need(v.name,'أدخل الاسم'))return false;s.accounts.push({id:U('acc'),name:v.name,type:v.type,opening:n(v.opening)});done();});
  else if(a==='editAcc'){const ac=s.accounts.find(x=>x.id===d.id);if(!ac)return;
    const moves=accBal(ac)-n(ac.opening),cur0=accBal(ac);
    form('تعديل الحساب',[{id:'name',label:'الاسم',wide:1,value:ac.name},{id:'type',label:'النوع',value:ac.type,options:[['cash','صندوق'],['bank','بنك']]},
      {id:'opening',label:'الرصيد الافتتاحي',type:'number',value:ac.opening},
      {id:'current',label:'أو: الرصيد الحالي المطلوب (يُحسب الافتتاحي تلقائياً)',type:'number',value:cur0,wide:1}],
      v=>{if(need(v.name,'أدخل الاسم'))return false;
        ac.name=v.name;ac.type=v.type;
        // if the "current balance" box was changed, derive the opening balance from it; otherwise use the opening box
        ac.opening=(v.current!==''&&n(v.current)!==cur0)?n(v.current)-moves:n(v.opening);
        done();});}
  else if(a==='addSupplier') form('مورّد جديد',[{id:'name',label:'اسم المورّد',wide:1},{id:'phone',label:'الهاتف'},{id:'address',label:'العنوان'},{id:'notes',label:'ملاحظات',wide:1}],
    v=>{if(need(v.name,'أدخل اسم المورّد'))return false;if(supNames().indexOf(v.name)>=0){A().toast('هذا المورّد موجود مسبقاً');return false;}
      s.suppliers.push({id:U('sup'),name:v.name,phone:v.phone,address:v.address,notes:v.notes});done();});
  else if(a==='editSupplier'){const old=d.name,r=supRec(old)||{};
    form('تعديل المورّد',[{id:'name',label:'اسم المورّد',wide:1,value:old},{id:'phone',label:'الهاتف',value:r.phone||''},{id:'address',label:'العنوان',value:r.address||''},{id:'notes',label:'ملاحظات',wide:1,value:r.notes||''}],
      v=>{if(need(v.name,'أدخل اسم المورّد'))return false;if(v.name!==old&&supNames().indexOf(v.name)>=0){A().toast('هذا المورّد موجود مسبقاً');return false;}
        let rec=supRec(old);if(!rec){rec={id:U('sup')};s.suppliers.push(rec);}
        rec.name=v.name;rec.phone=v.phone;rec.address=v.address;rec.notes=v.notes;
        if(v.name!==old){s.supplierTx.forEach(t=>{if(t.supplier===old)t.supplier=v.name;});s.inventory.forEach(i=>{if(i.supplier===old)i.supplier=v.name;});s.purchases.forEach(p=>{if(p.supplier===old)p.supplier=v.name;});}
        done();});}
  else if(a==='delSupplier'){const nm=d.name,has=supHasTx(nm);
    if(!confirm(has?'المورّد «'+nm+'» لديه حركات (مشتريات / سندات صرف / مخزون / مبيعات). سيتم حذف المورّد وجميع حركاته من حساب الموردين، وتبقى المبيعات والمخزون بدون مورّد. هل تريد المتابعة؟':'حذف المورّد «'+nm+'»؟'))return;
    s.suppliers=(s.suppliers||[]).filter(x=>x.name!==nm);
    if(has){
      s.supplierTx=s.supplierTx.filter(t=>t.supplier!==nm);
      s.inventory.forEach(i=>{if(i.supplier===nm)i.supplier='';});
      // blank the supplier on sales too, so the automatic purchase sync doesn't recreate the supplier's purchases
      s.purchases.forEach(p=>{if((p.supplier||'').trim()===nm){p.supplier='';p.updatedAt=new Date().toISOString();}});
    }
    done();}
  else if(a==='addPurchase'){const sp=supNames();if(need(sp.length,'أضف مورّداً أولاً من «+ إضافة مورد»'))return;
    form('فاتورة مشتريات',[{id:'supplier',label:'المورّد',options:sp.map(x=>[x,x])},{id:'name',label:'المنتج',wide:1},{id:'cost',label:'المبلغ',type:'number'},{id:'date',label:'التاريخ',type:'date',value:today()},
      {id:'pay',label:'الدفع',options:[['debt','ذمة على المورّد'],['paid','مدفوع من حساب']]},{id:'accountId',label:'المدفوع من حساب',options:acctOpts()},{id:'stock',label:'المخزون',options:[['yes','أضفه للمخزون'],['no','بدون مخزون']],wide:1}],
      v=>{if(need(v.name&&n(v.cost),'أدخل المنتج والمبلغ'))return false;const amt=n(v.cost),tx={id:U('stx'),supplier:v.supplier,type:'purchase',amount:amt,date:v.date,notes:v.name};
        if(v.stock==='yes'){const it={id:U('itm'),name:v.name,imei:'',supplier:v.supplier,cost:amt,date:v.date,status:'in'};s.inventory.push(it);tx.itemId=it.id;}
        s.supplierTx.push(tx);
        if(v.pay==='paid')s.supplierTx.push({id:U('stx'),supplier:v.supplier,type:'payment',amount:amt,date:v.date,accountId:v.accountId,notes:v.name});
        done();});}
  else if(a==='editStx'){const t=s.supplierTx.find(x=>x.id===d.id);if(!t)return;
    const sp=supNames();if(sp.indexOf(t.supplier)<0)sp.push(t.supplier);const supOpts=sp.map(x=>[x,x]);
    if(t.type==='purchase'){ if(t.auto&&!confirm('هذه الفاتورة أُنشئت تلقائياً من فاتورة مبيعات. عند تعديلها ستصبح يدوية ولن تتبع فاتورة المبيعات بعد الآن. متابعة؟'))return;
      form('تعديل فاتورة مشتريات'+(t.code?' '+t.code:''),[{id:'supplier',label:'المورّد',value:t.supplier,options:supOpts},{id:'name',label:'المنتج',wide:1,value:t.notes||''},{id:'cost',label:'المبلغ',type:'number',value:t.amount},{id:'date',label:'التاريخ',type:'date',value:String(t.date||'').slice(0,10)}],
      v=>{if(need(n(v.cost),'أدخل المبلغ'))return false;
        if(t.auto){const sale=s.purchases.find(x=>x.id===t.saleId);if(sale)sale.autoPurchase=false;t.auto=false;delete t.saleId;}
        t.supplier=v.supplier;t.notes=v.name;t.amount=n(v.cost);t.date=v.date||t.date;
        const it=t.itemId&&s.inventory.find(x=>x.id===t.itemId);if(it){it.name=v.name||it.name;it.cost=t.amount;it.supplier=v.supplier;it.date=t.date;}done();});}
    else form('تعديل سند صرف'+(t.code?' '+t.code:''),[{id:'supplier',label:'المورّد',value:t.supplier,options:supOpts},{id:'amount',label:'المبلغ',type:'number',value:t.amount},{id:'accountId',label:'من حساب',value:t.accountId||'',options:acctOpts()},{id:'date',label:'التاريخ',type:'date',value:String(t.date||'').slice(0,10)},{id:'notes',label:'ملاحظات',wide:1,value:t.notes||''}],
      v=>{if(need(n(v.amount),'أدخل المبلغ'))return false;t.supplier=v.supplier;t.amount=n(v.amount);t.accountId=v.accountId;t.date=v.date||t.date;t.notes=v.notes;done();});}
  else if(a==='delStx'){if(!confirm('حذف عملية الشراء؟'))return;s.supplierTx=s.supplierTx.filter(x=>x.id!==d.id);done();}
  else if(a==='delAcc'){if(!confirm('حذف الحساب؟ (تبقى المقبوضات المرتبطة به بلا حساب)'))return;s.accounts=s.accounts.filter(x=>x.id!==d.id);done();}
  else if(a==='addItem') form('جهاز جديد في المخزون',[{id:'name',label:'الجهاز',wide:1},{id:'imei',label:'IMEI (اختياري)'},{id:'supplier',label:'المورّد'},{id:'cost',label:'التكلفة',type:'number'},{id:'date',label:'التاريخ',type:'date',value:today()},{id:'debt',label:'ذمة على المورّد؟',options:[['yes','نعم'],['no','لا (مدفوع)']]}],
    v=>{if(need(v.name&&n(v.cost),'أدخل الجهاز والتكلفة'))return false;const it={id:U('itm'),name:v.name,imei:v.imei,supplier:v.supplier,cost:n(v.cost),date:v.date,status:'in'};s.inventory.push(it);
      if(v.debt==='yes'&&v.supplier)s.supplierTx.push({id:U('stx'),supplier:v.supplier,type:'purchase',amount:it.cost,date:v.date,itemId:it.id,notes:v.name});done();});
  else if(a==='delItem'){if(!confirm('حذف الجهاز وذمّته على المورّد؟'))return;s.inventory=s.inventory.filter(x=>x.id!==d.id);s.supplierTx=s.supplierTx.filter(x=>x.itemId!==d.id);done();}
  else if(a==='supPay'){const sp=supNames();if(need(sp.length,'لا يوجد موردون بعد'))return;
    form('سند صرف',[{id:'supplier',label:'المورّد',options:sp.map(x=>[x,x])},{id:'amount',label:'المبلغ',type:'number'},{id:'accountId',label:'من حساب',options:acctOpts()},{id:'date',label:'التاريخ',type:'date',value:today()},{id:'notes',label:'ملاحظات',wide:1}],
      v=>{if(need(n(v.amount),'أدخل المبلغ'))return false;s.supplierTx.push({id:U('stx'),supplier:v.supplier,type:'payment',amount:n(v.amount),date:v.date,accountId:v.accountId,notes:v.notes});done();});}
  else if(a==='addPlan'){const free=s.purchases.filter(p=>!p.plan).sort((x,y)=>(y.date||'').localeCompare(x.date||'')).slice(0,200);if(need(free.length,'لا توجد عمليات بيع'))return;
    form('جدول أقساط',[{id:'pid',label:'عملية البيع',wide:1,options:free.map(p=>[p.id,`${p.customerName} — ${p.productName||''} — ${D(p.date)} — ${p.price}`])},{id:'count',label:'عدد الأقساط',type:'number'},{id:'amount',label:'قيمة القسط',type:'number'},{id:'firstDue',label:'تاريخ أول قسط',type:'date',value:today()}],
      v=>{if(need(n(v.count)>0&&n(v.amount)>0,'أدخل عدد الأقساط وقيمتها'))return false;const p=s.purchases.find(x=>x.id===v.pid),b=Object.assign({},p);
        p.plan={count:n(v.count),amount:n(v.amount),firstDue:v.firstDue};p.updatedAt=new Date().toISOString();A().logHistory('sale','update',b,Object.assign({},p));done();});}
  else if(a==='remind'){const nxt=planRows().find(r=>r.id===d.cid),msg=`السلام عليكم ${d.name}، نذكّركم بوجود مبلغ مستحق ${M(d.late)}${nxt&&nxt.next?` والقسط القادم بتاريخ ${D(nxt.next)}`:''}. شكراً لكم — مكة للهواتف الذكية`;
    const l=waLink(d.cid,msg);if(!l){A().toast('لا يوجد رقم هاتف لهذا العميل');return;}window.open(l,'_blank');}
  else if(a==='addChq'){const cn=s.customers.slice().sort((x,y)=>x.name.localeCompare(y.name,'ar'));if(need(cn.length,'لا يوجد عملاء'))return;
    form('شيك جديد',[{id:'customer',label:'العميل',wide:1,options:cn.map(x=>[x.id,x.name])},{id:'number',label:'رقم الشيك'},{id:'bank',label:'البنك'},{id:'amount',label:'المبلغ',type:'number'},{id:'dueDate',label:'تاريخ الاستحقاق',type:'date',value:today()},{id:'accountId',label:'يُودَع في',options:acctOpts()}],
      v=>{if(need(n(v.amount),'أدخل المبلغ'))return false;const cu=s.customers.find(x=>x.id===v.customer);s.cheques.push({id:U('chq'),customer:cu?cu.name:'',customerId:v.customer,number:v.number,bank:v.bank,amount:n(v.amount),dueDate:v.dueDate,accountId:v.accountId,status:'pending'});done();});}
  else if(a==='chq'){const c=s.cheques.find(x=>x.id===d.id);if(!c)return;c.status=d.st;
    if(d.st==='cashed'){const now=new Date().toISOString(),p={id:U('pay'),customerName:chqName(c),customerId:c.customerId||'',date:today(),amount:c.amount,notes:'تحصيل شيك رقم '+c.number,accountId:c.accountId||'',createdAt:now,updatedAt:now};
      s.payments.push(p);A().logHistory('receipt','create',null,Object.assign({},p));}done();}
  else if(a==='csv'){const rows=[['العميل','0-30','31-60','61-90','+90','الإجمالي']].concat(aging().map(r=>[r.name].concat(r.bk,[r.t])));
    const blob=new Blob(['\ufeff'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\n')],{type:'text/csv'});
    const u=URL.createObjectURL(blob),el=document.createElement('a');el.href=u;el.download='أعمار-الديون.csv';document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);}
}
function link(itemId,pid){if(!pid)return;const s=S(),it=s.inventory.find(x=>x.id===itemId),p=s.purchases.find(x=>x.id===pid);if(!it||!p)return;
  const b=Object.assign({},p);it.purchaseId=pid;it.status='sold';p.cost=n(it.cost);p.profit=n(p.price)-n(it.cost);if(it.supplier)p.supplier=it.supplier;p.autoPurchase=false;p.updatedAt=new Date().toISOString();
  A().logHistory('sale','update',b,Object.assign({},p));done();}

function render(){return ({accounts:vAcc,inv:vInv,plans:vPlans,chq:vChq,rep:vRep,supst:vSupSt,sups:vSups}[sub]||vAcc)();}
function bind(){const root=document.getElementById('tabContent');
  root.addEventListener('click',e=>{const oc=e.target.closest('[data-opensup]');if(oc){A().openSupplierDetail(oc.dataset.opensup);return;}
    const t=e.target.closest('[data-act],[data-sub]');if(!t)return;
    if(t.dataset.sub){sub=t.dataset.sub;A().pgReset();A().render();return;}act(t.dataset.act,t.dataset);});
  root.addEventListener('change',e=>{if(e.target.dataset.link)link(e.target.dataset.link,e.target.value);
    if(e.target.id==='supShowPaid'){supShowPaid=e.target.checked;A().pgReset();A().render();}});
  root.addEventListener('input',e=>{if(e.target.id==='supSearch'){supFilter=e.target.value;A().pgReset();A().render();}});}
window.Ext={addSupPayment:()=>act('supPay',{}),addSupplier:()=>act('addSupplier',{}),addPurchase:()=>act('addPurchase',{}),render,bind,getSub:()=>sub,setSub:k=>{sub=k;A().pgReset();}};
})();
