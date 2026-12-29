
'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}),rs=v=>(v<0?'−':'')+'₹'+fmt.format(Math.abs(v)),sum=a=>a.reduce((x,y)=>x+y,0);
const months='April May June July August September October November December January February March'.split(' ').map((x,i)=>x+' '+(i<9?2026:2027));
function deviceSalaryMonth(now=new Date()){return String(now.getFullYear())+'-'+String(now.getMonth()+1).padStart(2,'0')}
function currentPayrollMonth(now=new Date()){return Math.max(0,Math.min(11,(now.getFullYear()-2026)*12+now.getMonth()-3))}
function deviceMonthInPayrollYear(now=new Date()){return (now.getFullYear()-2026)*12+now.getMonth()-3>=0&&(now.getFullYear()-2026)*12+now.getMonth()-3<12}
const labels={basic:'Basic pay',da:'Dearness allowance',hra:'House rent allowance',flex:'Taxable allowance',bonus:'One-time bonus',pf:'Employee PF / GPF',nps:'Employee NPS',esi:'Employee ESI',pt:'Professional tax',other:'Other deductions',er:'Employer NPS'};
const keys=Object.keys(labels), earnings=keys.slice(0,5), deductions=keys.slice(5,10), amount=(p,ks)=>sum(ks.map(k=>p[k]));
const RULE={version:'IN-TY26-1',limits:[400000,800000,1200000,1600000,2000000,2400000],rates:[0,5,10,15,20,25,30],rebate:1200000,cess:4,standard:75000};
function ok(cond,msg){if(!cond)throw Error(msg)}
function num(x,max=100000000){ok(/^(0|[1-9]\d*)$/.test(String(x))&&Number(x)<=max,'Enter whole rupees from 0 to '+fmt.format(max)+' without commas.');return +x}
function slab(t){return RULE.rates.map((rate,i)=>{let part=Math.max(0,Math.min(t,RULE.limits[i]??t)-(RULE.limits[i-1]||0));return {part,rate,paise:part*rate}})}
function base(t){return sum(slab(t).map(s=>s.paise))}
function tax(cash,er=0,eligible=0,pool=0){
 for(let x of [cash,er,eligible,pool])ok(Number.isSafeInteger(x)&&x>=0&&x<=2000000000,'Outside annual model limits.');
 ok(er+pool<=750000,'Combined employer contributions above ₹7,50,000 require perquisite review.');
 let sd=Math.min(cash+er,RULE.standard),dedP=Math.min(er*100,eligible*14),t=Math.max(0,Math.floor(((cash+er-sd)*100-dedP+500)/1000)*10);
 let raw=base(t),reb=t<=RULE.rebate?Math.min(raw,6000000):0,mr=t>RULE.rebate?Math.max(0,raw-(t-RULE.rebate)*100):0;
 let [bound,rate,lower]=t>20000000?[20000000,25,15]:t>10000000?[10000000,15,10]:t>5000000?[5000000,10,0]:[0,0,0];
 let charge=raw*rate/100,relief=bound?Math.max(0,raw+charge-(base(bound)*(100+lower)/100+(t-bound)*100)):0;
 let pre=raw-reb-mr+charge-relief;
 return {cash,er,eligible,sd,ded:dedP/100,t,raw:raw/100,reb:reb/100,mr:mr/100,charge:charge/100,relief:relief/100,cess:pre*RULE.cess/10000,total:Math.floor((pre*(100+RULE.cess)+50000)/100000)*10};
}
function annual(e){let p=e.pay.filter(Boolean);return tax(e.prior+sum(p.map(x=>amount(x,earnings))),sum(p.map(x=>x.er)),sum(p.map(x=>x.basic+(e.daOK?x.da:0))),e.pool)}
function calculate(e){
 const a=annual(e),rows=[];let due=a.total-e.credit,remaining=a.cash-e.prior;
 for(const p of e.pay){if(!p){rows.push(null);continue}
 const gross=amount(p,earnings),cut=amount(p,deductions);
 const auto=remaining?Number((BigInt(Math.max(0,due))*BigInt(gross)*2n+BigInt(remaining))/(2n*BigInt(remaining))):0;
 const tds=p.actual??auto,net=gross-cut-tds;
 rows.push({gross,cut,tds,net,auto});due-=tds;remaining-=gross}
 return {a,rows,due};
}
function clean(s,max=65){ok(typeof s==='string'&&s.trim()&&s.length<=max&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s),'Invalid or empty text. Limit '+max+' characters.');return s.trim()}
function validate(e){
 ok(/^[A-Z0-9][A-Z0-9_-]{0,17}$/.test(e.id)&&typeof e.id==='string','Use 1–18 letters, digits, - or _ for the ID.');clean(e.name);clean(e.team,45);
 ok(typeof e.daOK==='boolean'&&Number.isInteger(e.start)&&Number.isInteger(e.end)&&e.start>=0&&e.start<=e.end&&e.end<=11&&Array.isArray(e.pay)&&e.pay.length===12,'Check active months.');
 for(let v of [e.prior,e.credit,e.pool])ok(Number.isInteger(v)&&num(v)===v,'Bad annual input.');ok(e.credit<=e.prior,'Prior TDS exceeds prior pay.');
 e.pay.forEach((p,i)=>{if(i<e.start||i>e.end){ok(p===null,'Inactive month has pay.');return}
 ok(p&&Object.keys(p).length===keys.length+1,'Invalid month data.');for(let k of keys)ok(Number.isInteger(p[k])&&num(p[k])===p[k],'Invalid '+k);
 ok(p.actual===null||Number.isInteger(p.actual)&&num(p.actual,600000000)===p.actual,'Invalid recorded TDS.');ok(amount(p,earnings)>0,'Active months require positive earnings.')});
 let r=calculate(e);r.rows.forEach((m,i)=>ok(!m||m.net>=0,e.id+' · '+months[i]+' would have negative net pay. Check deductions and TDS.'));return e
}
function make(id,name,team,values,start=0,end=11,extra={}){
 const p=Object.fromEntries(keys.map((k,i)=>[k,values[i]??0]));return validate({id,name,team,start,end,prior:0,credit:0,pool:0,daOK:false,...extra,pay:months.map((_,i)=>i<start||i>end?null:{...p,bonus:i===start?p.bonus:0,actual:null})})
}
function fresh(demo=false){return {version:RULE.version,demo,org:demo?'Coastline Design Studio':'My organisation',heading:'Salary statement',note:'For personal records. Please report discrepancies to payroll.',accent:'#3544a5',closed:-1,staff:demo?[
make('PF-101','Ananya Rao','Product',[90000,0,36000,24000,0,1800,0,0,200,0,6000]),
make('PF-102','Kabir Shah','Engineering',[115000,0,46000,39000,15000,1800,2000,0,200]),
make('PF-103','Meera Iyer','Design',[55000,0,22000,13000,0,1800,0,0,200]),
make('PF-104','Rohan Verma','Operations',[64000,0,26000,16250,0,1800,0,0,200]),
make('PF-105','Sara Khan','Finance',[78000,0,31000,21000,0,1800,0,0,200,0,4500]),
make('PF-106','Dev Nair','Engineering',[95000,0,38000,32000,0,1800,0,0,200])]:[]}}
let db=fresh(false),month=currentPayrollMonth(),page=0,chosen=new Set(),person='',query='',timer;
const icons=['M3 4h18v16H3z M3 9h18M9 9v11','M3 19h18M6 15v-4M12 15V4M18 15V8','M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z','M12 3l9 4v5q-1 6-9 10-8-4-9-10V7z M8 12l3 3 5-6','M5 12h14M12 5v14','M12 3v12M7 10l5 5 5-5M4 16v5h16v-5','M4 7h16v13H4z M8 7V4h8v3M4 11h16M10 11v2h4v-2','M4 4h16v16H4zM8 9h8M8 13h8M8 17h5','M4 12l5 5L20 6','M4 3h16v18H4z M4 8h16 M4 13h16 M4 17h16 M10 8v13 M15 8v13'];
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>';
const navNames=['Payroll register','Tax planner','Print Studio','Data & audit'],titles=['Payroll register','Tax planner','A4 Print Studio','Data & audit','Salary Slip Generator','Payroll Settings','MP 7th Pay Matrix'];
const btn=(txt,act,cls='',ic=null)=>'<button type="button" class="'+cls+'" onclick="'+act+'">'+(ic===null?'':icon(ic))+txt+'</button>';
const stat=(label,v)=>'<div class="stat"><span>'+esc(label)+'</span><b>'+rs(v)+'</b></div>';
const options=(list,i)=>list.map((v,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+esc(v)+'</option>').join('');
function toast(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',4500)}
function guard(f){try{return f()}catch(x){if($('modal').open&&$('err'))$('err').textContent=x.message;else toast(x.message)}}
const active=()=>db.staff.filter(e=>e.pay[month]),visible=()=>active().filter(e=>(e.name+' '+e.team+' '+e.id).toLowerCase().includes(query.toLowerCase())),selected=()=>active().filter(e=>chosen.has(e.id)),current=()=>active().find(e=>e.id===person)||active()[0];
function go(i){page=i;query='';render();window.scrollTo(0,0)}
function openRegister(i=0){page=i;query='';switchMode(false)}
// Opening the complete workbook in a separate tab keeps the native payroll register's unsaved session intact.
function excelPayrollAvailable(){return location.protocol==='https:'||location.protocol==='http:'}
function openExcelPayroll(){if(!excelPayrollAvailable())return toast(uiMessage('Open PayFlow on the web to use Excel Payroll.','एक्सेल वेतन प्रबंधन के लिए PayFlow वेबसाइट खोलें।'));window.open('workbook.html','_blank','noopener,noreferrer')}
function excelPayrollNav(){return excelPayrollAvailable()?btn('Excel Payroll','openExcelPayroll()','pfExcelPayroll',9):''}
function excelPayrollDisplayName(){return uiMessage('Excel Payroll','एक्सेल वेतन प्रबंधन')}
function excelPayrollAccessibleLabel(){return uiMessage('Excel Payroll (opens in a new tab)','एक्सेल वेतन प्रबंधन (नए टैब में खुलेगा)')}

const pfSidebarMedia=matchMedia('(max-width: 1120px)');
let pfSidebarCollapsed=false,pfSidebarDrawer=false;
try{pfSidebarCollapsed=localStorage.getItem('pf-sidebar-collapsed')==='1'}catch{}
const pfSidebarRoot=()=>inTax?$('personal'):$('pay');
function pfSidebarButton(label,action,style){
 return '<button type="button" class="pfSidebarToggle '+style+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+action+'">'+
 '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14"/></svg></button>';
}

const pfPrefIcon=(path,cls='')=>'<svg class="'+cls+'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
const pfPanelGlyph=()=>pfPrefIcon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14"/>','pfPanelGlyph');
function pfSidebarPrefMarkup(){
 return '<div class="pfPreferences" role="group" aria-label="Appearance and language / रूप और भाषा" translate="no">'+
 '<button type="button" class="pfThemeToggle" onclick="pfToggleTheme()">'+
 pfPrefIcon('<path d="M20.8 14.4A9 9 0 0 1 9.6 3.2 9.2 9.2 0 1 0 20.8 14.4z"/>','pfMoon')+
 pfPrefIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>','pfSun')+'</button>'+
 langWidget()+
 '<button type="button" class="pfLanguageToggle" onclick="setInterfaceLanguage(interfaceLanguage===\'en\'?\'hi\':\'en\')"><span aria-hidden="true"></span></button></div>';
}
function pfSyncSidebarPrefs(){
 const dark=document.documentElement.dataset.theme==='dark',hi=interfaceLanguage==='hi';
 for(const root of document.querySelectorAll('.pfPreferences')){
  const theme=root.querySelector('.pfThemeToggle'),lang=root.querySelector('.pfLanguageToggle');
  const t=uiMessage(dark?'Switch to light mode':'Switch to dark mode',dark?'लाइट मोड चालू करें':'डार्क मोड चालू करें');
  theme.setAttribute('aria-label',t);theme.setAttribute('title',t);theme.setAttribute('aria-pressed',String(dark));
  const l=hi?'भाषा: हिंदी। English में बदलें':'Language: English. Switch to हिंदी';
  lang.setAttribute('aria-label',l);lang.setAttribute('title',l);
  const span=lang.querySelector('span');if(span.textContent!==(hi?'HI':'EN'))span.textContent=hi?'HI':'EN';
  for(const b of root.querySelectorAll('.langPair button'))b.setAttribute('aria-pressed',String(b.dataset.locale===interfaceLanguage));
 }
}
function pfToggleTheme(){
 const dark=document.documentElement.dataset.theme==='dark';
 $('theme').value=dark?'light':'dark';appearance();
}
function pfInstallSidebarPrefs(aside,label,open,id){
 const brand=aside.querySelector('.brand');
 if(brand){
  let button=brand.querySelector('.pfBrandToggle');
  if(!button){
   const mark=brand.querySelector('.mark');
   brand.insertAdjacentHTML('afterbegin','<button type="button" class="pfBrandToggle" translate="no" onclick="pfToggleSidebar()">'+pfPanelGlyph()+'</button>');
   button=brand.querySelector('.pfBrandToggle');if(mark)button.prepend(mark);
  }
  button.setAttribute('title',label);button.setAttribute('aria-label',label);button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-controls',id);
  let expanded=brand.querySelector('.pfExpandedToggle');
  if(!expanded){brand.insertAdjacentHTML('beforeend','<button type="button" class="pfExpandedToggle" translate="no" onclick="pfToggleSidebar()">'+pfPanelGlyph()+'</button>');expanded=brand.querySelector('.pfExpandedToggle')}
  expanded.setAttribute('title',label);expanded.setAttribute('aria-label',label);expanded.setAttribute('aria-expanded',String(open));expanded.setAttribute('aria-controls',id);
  const desktopExpanded=!pfSidebarMedia.matches&&open;
  button.tabIndex=desktopExpanded?-1:0;if(desktopExpanded)button.setAttribute('aria-hidden','true');else button.removeAttribute('aria-hidden');
  expanded.tabIndex=desktopExpanded?0:-1;
 }
 if(!aside.querySelector('.pfPreferences'))aside.insertAdjacentHTML('beforeend',pfSidebarPrefMarkup());
 pfSyncSidebarPrefs();
}

function pfSidebarApply(){
 const root=pfSidebarRoot();if(!root)return;
 const aside=root.querySelector('aside'),main=root.querySelector('main'),header=root.querySelector('.workspace-header,.pfHeader');
 if(!aside||!main||!header)return;
 const id=inTax?'pfCaSidebar':'pfPayrollSidebar',mobile=pfSidebarMedia.matches,open=mobile?pfSidebarDrawer:!pfSidebarCollapsed;
 aside.id=id;aside.setAttribute('aria-label',uiMessage('Workspace sidebar','कार्यस्थान साइडबार'));
 root.classList.toggle('pfRailCollapsed',!mobile&&pfSidebarCollapsed);
 root.classList.toggle('pfDrawerOpen',mobile&&open);
 aside.inert=mobile&&!open;main.inert=mobile&&open;
 if(mobile&&open){aside.setAttribute('role','dialog');aside.setAttribute('aria-modal','true')}else{aside.removeAttribute('role');aside.removeAttribute('aria-modal')}
 let toggle=header.querySelector('.pfSidebarLaunch');
 const label=mobile?(open?uiMessage('Close sidebar','साइडबार बंद करें'):uiMessage('Open sidebar','साइडबार खोलें')):open?uiMessage('Collapse sidebar','साइडबार छोटा करें'):uiMessage('Expand sidebar','साइडबार बड़ा करें');
 if(!toggle){header.insertAdjacentHTML('afterbegin',pfSidebarButton(label,'pfToggleSidebar()','pfSidebarLaunch'));toggle=header.querySelector('.pfSidebarLaunch')}
 toggle.setAttribute('aria-label',label);toggle.setAttribute('title',label);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-controls',id);
 pfInstallSidebarPrefs(aside,label,open,id);
 if(!aside.querySelector('.pfSidebarClose'))aside.insertAdjacentHTML('afterbegin',pfSidebarButton(uiMessage('Close sidebar','साइडबार बंद करें'),'pfCloseDrawer()','pfSidebarClose'));
 if(!root.querySelector('.pfDrawerOverlay'))root.insertAdjacentHTML('afterbegin','<button type="button" class="pfDrawerOverlay" tabindex="-1" aria-hidden="true" onclick="pfCloseDrawer()"></button>');
 const nav=aside.querySelector('.nav');
 if(nav&&!nav.querySelector('.pfRailSwitch,.pfPayrollLink'))nav.insertAdjacentHTML('beforeend',btn(inTax?'Payroll register':'Personal tax studio',inTax?'openRegister()':'switchMode(true)','pfRailSwitch',inTax?6:1));
 for(const b of aside.querySelectorAll('.nav button')){
  const excel=b.classList.contains('pfExcelPayroll'),name=excel?excelPayrollDisplayName():b.textContent.trim();if(!name)continue;const label=excel?excelPayrollAccessibleLabel():name;b.setAttribute('aria-label',label);b.setAttribute('title',label);b.dataset.railName=name;
 }
}
function pfToggleSidebar(){
 if(pfSidebarMedia.matches){
  pfSidebarDrawer=!pfSidebarDrawer;pfSidebarApply();
  if(pfSidebarDrawer)pfSidebarRoot()?.querySelector('.pfSidebarClose')?.focus({preventScroll:true});
  else pfSidebarRoot()?.querySelector('.pfSidebarLaunch')?.focus({preventScroll:true});
 }else{
  const hadBrandFocus=document.activeElement?.matches('.pfBrandToggle,.pfExpandedToggle');pfSidebarCollapsed=!pfSidebarCollapsed;try{localStorage.setItem('pf-sidebar-collapsed',pfSidebarCollapsed?'1':'0')}catch{}pfSidebarApply();if(hadBrandFocus)pfSidebarRoot()?.querySelector(pfSidebarCollapsed?'.pfBrandToggle':'.pfExpandedToggle')?.focus({preventScroll:true});
 }
}
function pfCloseDrawer(restore=true){
 if(!pfSidebarDrawer)return;
 pfSidebarDrawer=false;pfSidebarApply();
 if(restore)pfSidebarRoot()?.querySelector('.pfSidebarLaunch')?.focus({preventScroll:true});
}
function pfSidebarListeners(){
 pfSidebarMedia.addEventListener('change',()=>{pfSidebarDrawer=false;pfSidebarApply()});
 document.addEventListener('click',e=>{
  if(pfSidebarDrawer&&e.target.closest('aside .nav button,aside .returnCA')){pfCloseDrawer(false);queueMicrotask(()=>pfSidebarRoot()?.querySelector('.pfSidebarLaunch')?.focus({preventScroll:true}))}
 },true);
 document.addEventListener('keydown',e=>{
  if(!pfSidebarDrawer||!pfSidebarMedia.matches)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();pfCloseDrawer();return}
  if(e.key!=='Tab')return;
  const scope=pfSidebarRoot()?.querySelector('aside');
  const items=[...(scope?.querySelectorAll('button:not([disabled]),select:not([disabled]),a[href],input:not([disabled])')||[])].filter(x=>x.offsetParent!==null);
  if(!items.length)return;
  const first=items[0],last=items[items.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 },true);
}


function markView(){
 pfSidebarApply();
 syncRoute();
 const root=inTax?$('personal'):$('pay');
 const nav=root.querySelector('.nav'),active=nav?.querySelector('.on');
 if(active){active.setAttribute('aria-current','page');if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft+=active.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-active.offsetWidth)/2}
 document.title=(inTax?heads[section]:titles[page])+' · PayFlow';
}
function openClassicFromHeader(){if(inTax)openRegister(4);else if(page!==4)go(4);$('title').focus({preventScroll:true});window.scrollTo(0,0)}
const classicHeaderButton=()=>btn('Salary Slip Generator','openClassicFromHeader()','primary slip-header-button',7);
function period(i){month=i;chosen.clear();query='';render()}
const picker=()=>'<select aria-label="Employee" onchange="person=this.value;render()">'+active().map(e=>'<option '+(person===e.id?'selected':'')+' value="'+e.id+'">'+esc(e.name)+' · '+e.id+'</option>').join('')+'</select>';




function mxSummaryText(row,cell){
 const next=row.cells[cell];
 return '<p>Level '+row.level+' · Cell '+cell+'</p>'+stat('Basic Pay',row.cells[cell-1])+(next!=null?stat('Next same-level cell',next):'<p>No later verified cell shown.</p>');
}















function render(){scheduleVault();
 person=current()?.id||'';$('nav').innerHTML=btn('Dashboard','switchPage(9)','',0)+excelPayrollNav()+navNames.map((x,i)=>btn(x,'go('+i+')',i===page?'on':'',i)).join('')+btn('Salary Slip Generator','go(4)',page===4?'on':'',7)+btn('Payroll Settings','go(5)',page===5?'on':'',3)+btn('MP 7th Pay Matrix','matrixOpen()',page===6?'on':'',0);$('title').textContent=titles[page];
 $('classic-header').innerHTML=classicHeaderButton();$('classic-header').firstElementChild.toggleAttribute('data-current',page===4);if(page===4)$('classic-header').firstElementChild.setAttribute('aria-current','page');
 $('actions').innerHTML='<select aria-label="Payroll month" id="month" onchange="period(+this.value)">'+options(months,month)+'</select>'+(page===0?btn('Add employee','edit()','primary',4):page<3&&person?picker():'');
 $('notice').innerHTML='<span>'+esc(db.org)+' &nbsp; · &nbsp; '+(db.demo?'Fictional sample':'Local workspace')+' &nbsp; · &nbsp; '+(month<=db.closed?'Locked figures':'Draft estimates')+(deviceMonthInPayrollYear()?'':' &nbsp; · &nbsp; '+esc(uiMessage('Device month outside FY 2026–27; select a supported month','डिवाइस का माह FY 2026–27 के बाहर है; समर्थित माह चुनें')))+'</span>'+(db.demo?btn('Start empty','resetData(false)','flat'):(vault?'<span class="saveState">'+esc(vaultState)+'</span>':'<span class="chip">Save backup to keep changes</span>'));
 $('content').innerHTML=page===0?register():page===3?audit():page===4?classicWorkspace():page===5?frSettings():page===6?matrixWorkspace():!person?'<div class="glass pad">No active staff in this month. Choose another month or add staff in Payroll.</div>':page===1?plan():studio();
 if(!person&&(page===1||page===2))$('content').innerHTML='<section class="glass emptyPF"><h2>No active employees</h2><p>Select another month or add an employee in Payroll.</p>'+btn('Open payroll','go(0)','primary')+'</section>';
 if(page===0)list();if(page===1&&person)simulate();if(page===2&&person)preview();slipHeader();if(page===4)classicRefresh();preparePrint();if(!inTax)markView()
}
const metric=(title,value,desc,i,hero=false)=>'<div class="glass metric '+(hero?'hero':'')+'">'+(hero?'<svg class="wave" viewBox="0 0 350 160" preserveAspectRatio="none">'+Array.from({length:14},(_,j)=>'<path fill="none" stroke="#fff" opacity=".17" d="M100 '+(184-j*2)+'Q240 '+(172-j*6)+' 290 '+(92-j*4)+'T380 '+(56-j*6)+'"/>').join('')+'</svg>':'')+'<div><div class="row">'+icon(i)+title+'</div><strong>'+rs(value)+'</strong><small>'+desc+'</small></div></div>';

const payrollDefaults={da:58,hra:5,nps:10,er:14};
const payRates=()=>db.payrollRates||payrollDefaults;
function payRate(x){ok(/^(?:\d{1,2}(?:\.\d{1,2})?|100(?:\.0{1,2})?)$/.test(String(x)),'Rates must be 0–100 with at most two decimals.');return +x}
function payAuto(basic,nps=true,r=payRates()){
 const calc=(b,k)=>Math.floor((b*Math.round(r[k]*100)+5000)/10000);
 const da=calc(basic,'da'),hra=calc(basic,'hra'),base=basic+da;
 return {da,hra,nps:nps?calc(base,'nps'):0,er:nps?calc(base,'er'):0};
}
function editRates(){
 modal('Payroll rates / वेतन दरें','<p>DA and HRA use Basic Pay; both NPS contributions use Basic + DA. Amounts round to the nearest rupee. Rates apply when you calculate new or edited entries; saved figures do not change.</p><div class="fields">'+Object.keys(payrollDefaults).map(k=>'<label>'+esc(labels[k])+' (%)<input id="rate_'+k+'" type="number" min="0" max="100" step=".01" value="'+payRates()[k]+'" required></label>').join('')+'</div>','Save rates / दरें सहेजें',()=>{db.payrollRates=Object.fromEntries(Object.keys(payrollDefaults).map(k=>[k,payRate($('rate_'+k).value)]))});
}
function applyEmployeeRates(){guard(()=>{const b=num(val('basic'));ok(b>0,'Enter Basic Pay first.');const nps=$('applyNPS').checked;let p=payAuto(b,nps);for(let [k,v] of Object.entries(p))$('f_'+k).value=v;toast('Calculated DA, HRA and NPS. Review before saving.')})}
function fullPayrollWorkbookError(){const e=Error('This is a complete Payroll Pro multi-sheet workbook. Open it in Excel Payroll (not the register template or individual salary slip).');e.code='PAYFLOW_FULL_WORKBOOK';return e}
function handoffFullPayrollWorkbook(file){
 // A user-approved, one-use local File transfer to the same exact window and origin. Never upload or persist the file.
 if(!excelPayrollAvailable()||typeof MessageChannel!=='function'||!globalThis.crypto?.getRandomValues){openExcelPayroll();toast('Choose the same Excel workbook in Excel Payroll.');return}
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''),origin=location.origin,url=new URL('workbook.html',location.href);
 if(url.origin!==origin){toast('Choose the same file directly in Excel Payroll.');return}url.hash='handoff='+nonce;
 let child=null,port=null,timer=null,finished=false,sent=false;
 const cleanup=failed=>{if(finished)return;finished=true;window.removeEventListener('message',ready);if(timer!==null)clearTimeout(timer);port?.close();if(failed)toast('If the workbook did not arrive, open Excel Payroll and choose the file there again.')};
 const ready=event=>{if(finished||!child||event.source!==child||event.origin!==origin||event.data?.type!=='payflow-workbook-ready'||event.data?.nonce!==nonce)return;
  window.removeEventListener('message',ready);const channel=new MessageChannel();port=channel.port1;
  port.onmessage=e=>{if(finished||e.data?.nonce!==nonce)return;
   if(!sent&&e.data.type==='payflow-workbook-ack'){sent=true;try{port.postMessage({type:'payflow-workbook-file',nonce,file})}catch{sent=false;cleanup(true)}}
   else if(sent&&e.data.type==='payflow-workbook-received')cleanup(false);
  };
  try{child.postMessage({type:'payflow-workbook-port',nonce},origin,[channel.port2])}catch{channel.port2.close();cleanup(true)}
 };
 window.addEventListener('message',ready);
 try{child=window.open(url.href,'_blank');if(!child){cleanup(true);return}}catch{cleanup(true);return}
 timer=setTimeout(()=>cleanup(true),20000)
}
function offerFullPayrollWorkbook(file){
 if(!excelPayrollAvailable()){toast('Open PayFlow online and choose Excel Payroll for this complete workbook.');return}
 modal('Complete Excel Payroll workbook','<p>This file contains the full multi-sheet payroll template. The native register and individual salary-slip tools use smaller, different templates.</p><p>Open this file in Excel Payroll in a new tab. Your current workspace stays intact. The file is passed locally without uploading it; if transfer is unavailable, choose it again in that tab.</p>','Open this workbook in Excel Payroll',()=>handoffFullPayrollWorkbook(file))
}
const payrollSheetHead=['Employee ID','Full name','Department','Basic Pay','NPS applicable (Yes/No)','Other earnings','PF / GPF','ESI','Professional tax','Other deductions','Recorded TDS'];
function payrollTemplate(){guard(()=>writePayrollWorkbook('PayFlow_Employee_Template.xlsx',[payrollSheetHead]))}
function payrollXLSX(){
 guard(()=>{let arr=active();ok(arr.length,'No active employees this month.');if(!confirm('Export all '+arr.length+' employees to an unencrypted Excel file?'))return;
 const headings=['Month','Employee ID','Full name','Department','Basic Pay','DA','HRA','Taxable allowance','Bonus','Gross Salary','PF / GPF','Employee NPS','ESI','Professional tax','Other deductions','TDS','Total Deduction','Net Salary','Employer NPS (separate)'];
 const lines=arr.map(e=>{const p=e.pay[month],r=calculate(e).rows[month];return [months[month],e.id,e.name,e.team,p.basic,p.da,p.hra,p.flex,p.bonus,r.gross,p.pf,p.nps,p.esi,p.pt,p.other,r.tds,r.cut+r.tds,r.net,p.er]});
 writePayrollWorkbook('Monthly_Salary_Register_'+months[month].replace(' ','_')+'.xlsx',[headings,...lines,['TOTAL','','','',...headings.slice(4).map((_,i)=>sum(lines.map(row=>row[4+i])))]]);
 })
}
function payrollStage(rows,m=month){
 ok(m>db.closed,'Month is locked.');ok(rows.length>=2&&rows.length<=2001,'Add 1–2,000 employees below the template header.');
 ok(payrollSheetHead.every((x,i)=>String(rows[0][i]??'').trim()===x)&&!rows[0].slice(11).some(x=>String(x??'').trim()),'Use the PayFlow register Excel template and keep its exact headers unchanged. Full multi-sheet payroll goes in Excel Payroll.');
 const ids=new Set(db.staff.map(e=>e.id));
 return rows.slice(1).map((row,i)=>({row,line:row.worksheetRow??i+2})).filter(({row})=>row.some(x=>String(x??'').trim()!=='')).map(({row,line})=>{
 try{ok(!row.slice(11).some(x=>String(x??'').trim()),'Extra columns are not supported by the register template.');const types=row.worksheetTypes||{};ok(!Object.entries(types).some(([i,t])=>t==='d'||t==='b'&&Number(i)!==4),'A date or Boolean was used where a payroll text or amount was required.');const [rawId,name,team,b,rawFlag,...extras]=Array.from({length:11},(_,j)=>String(row[j]??'').trim());const flag=types[4]==='b'?rawFlag==='1'?'Yes':rawFlag==='0'?'No':rawFlag:rawFlag;
 const id=rawId.toUpperCase(),basic=num(b);ok(basic>0,'Basic Pay must be positive.');ok(!ids.has(id),'Duplicate employee ID '+id);ids.add(id);ok(/^(yes|no)$/i.test(flag),'Enter Yes or No for NPS applicable.');
 const nps=/^yes$/i.test(flag),p=payAuto(basic,nps);let [flex,pf,esi,pt,other]=extras.slice(0,5).map(x=>num(x||'0'));
 const actual=extras[5]===''?null:num(extras[5],600000000);
 const e=make(id,name,team,[basic,p.da,p.hra,flex,0,pf,p.nps,esi,pt,other,p.er],m,11,{daOK:nps});e.pay[m].actual=actual;return validate(e)
 }catch(err){throw Error('Employee row '+line+': '+err.message)}
 })
}
async function payrollImport(el){
 const f=el.files[0];el.value='';if(!f)return;const m=month,session=db;try{
 ok(f.size<=10000000,'Choose an .xlsx under 10 MB.');const rows=await readPayrollWorkbook(f);
 ok(m===month&&session===db,'Payroll workspace changed; reopen import.');const arr=payrollStage(rows,m);ok(arr.length,'No data rows in the workbook.');
 modal('Review bulk payroll / सामूहिक वेतन की समीक्षा','<p>'+arr.length+' new employees · '+months[m]+' · Gross '+rs(sum(arr.map(e=>calculate(e).rows[m].gross)))+'</p><p>One Basic Pay amount repeats from this month through March. Blank recorded TDS uses the existing planning estimate; a supplied TDS applies only to this month. Review actual TDS before use.</p>'+(rows.cachedFormulaCount?'<p>Using '+rows.cachedFormulaCount+' saved Excel formula result(s). PayFlow does not recalculate workbook formulas. Verify the source values before generating payroll.</p>':'')+'<label><input id="bulkScope" type="checkbox"> I verified employee inputs and eligibility for the existing resident salary-only, new-regime scope.</label>','Generate all / सभी का वेतन बनाएँ',()=>{
 ok($('bulkScope').checked,'Confirm the review before generating payroll.');ok(db===session&&m===month,'Payroll workspace changed.');const next=payrollStage(rows,m);db.staff=db.staff.concat(next);query='';chosen.clear();toast('Generated payroll for '+next.length+' employees.')
 })
 }catch(x){if(x.code==='PAYFLOW_FULL_WORKBOOK')offerFullPayrollWorkbook(f);else toast(x.message)}
}
function printAllPayroll(){printSlips('all')}

function payrollApplyAll(){
 guard(()=>{
  const m=month,session=db,arr=active();
  ok(m>db.closed,'Month is locked.');ok(arr.length,'No active employees this month.');
  modal('Calculate all employees / सभी कर्मचारियों का वेतन','<p>'+months[m]+' · '+arr.length+' active employees. Recalculates DA, HRA, Employee NPS and Employer NPS for this month only. Keeps Basic Pay, other earnings/deductions and recorded TDS. Projected TDS may change.</p><p>NPS is recalculated for employees who already have NPS entries. Enable it individually for other eligible staff.</p><label><input id="confirmAllPay" type="checkbox"> I verified the rates and want to replace these amounts for all active employees.</label>','Apply to all / सभी पर लागू करें',()=>{
   ok($('confirmAllPay').checked,'Confirm the bulk change before applying.');ok(db===session&&m===month&&m>db.closed,'Payroll month or workspace changed.');
   const next=db.staff.map(e=>{
    if(!e.pay[m])return e;const p=e.pay[m],copy=structuredClone(e);
    copy.pay[m]={...p,...payAuto(p.basic,Boolean(p.nps||p.er))};return validate(copy);
   });
   db.staff=next;toast('Calculated '+arr.length+' employees for '+months[m]+'.');
  })
 })
}
function payrollHistory(id){
 const e=db.staff.find(row=>row.id===id);if(!e)return;
 const calculated=calculate(e).rows;
 const head=['Month','Status','Gross Salary','TDS','Total Deduction','Net Salary','Employer NPS (separate)'];
 const rows=e.pay.map((p,i)=>{
 if(!p)return '';const r=calculated[i], status=i<=db.closed?'Locked':p.actual===null?'Projected TDS':'Recorded TDS';
 return '<tr><th scope="row">'+esc(months[i])+'</th><td>'+status+'</td>'+[r.gross,r.tds,r.cut+r.tds,r.net,p.er].map(v=>'<td>'+rs(v)+'</td>').join('')+'</tr>';
 }).join('');
 modal('Payroll history / मासिक वेतन इतिहास','<p>'+esc(e.name)+' · '+esc(e.id)+'</p><p>Only this payroll year is shown. Unlocked rows and projected TDS may change; Employer NPS is outside cash pay.</p><div class="scroll"><table><thead><tr>'+head.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>','');
}
/* Payroll XLSX: local first worksheet only, no external resource resolution. */
const payrollXlsx = (() => {
 const M='http://schemas.openxmlformats.org/spreadsheetml/2006/main', R='http://schemas.openxmlformats.org/officeDocument/2006/relationships', P='http://schemas.openxmlformats.org/package/2006/relationships';
 const decoder=new TextDecoder(), encoder=new TextEncoder(), LIMIT=30*1024*1024;
 function crc(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
 function documentOf(s){if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('Unsupported workbook XML');const d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('Invalid workbook XML');return d}
 const elements=(d,name)=>Array.from(d.getElementsByTagNameNS('*',name));
 const rich=e=>elements(e,'t').filter(t=>t.parentElement?.localName!=='rPh').map(t=>t.textContent).join('');
 const direct=(node,name)=>Array.from(node.children||[]).filter(x=>x.localName===name);
 const cacheError=(cell,reason)=>Error(cell+': '+reason+' Recalculate and save the Excel workbook, then import again.');
 function exactCachedNumber(val,cell){
  const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(val);
  const exponent=m&&Number(m[5]||0);if(!m||val.length>128||!Number.isFinite(Number(val))||!Number.isInteger(exponent)||Math.abs(exponent)>128)throw cacheError(cell,'Invalid saved numeric formula result.');
  const whole=m[2]||'0',frac=m[3]??m[4]??'',digits=whole+frac,point=whole.length+exponent;
  if(Math.max(digits.length,point)-Math.min(point,0)>256)throw cacheError(cell,'Saved numeric formula result is too large.');
  let a=point<=0?'0':digits.slice(0,point)+'0'.repeat(Math.max(0,point-digits.length));
  let b=point<=0?'0'.repeat(-point)+digits:digits.slice(point);
  a=a.replace(/^0+(?=\d)/,'');b=b.replace(/0+$/,'');
  const result=a+(b?'.'+b:'');return m[1]==='-'&&result!=='0'?'-'+result:result;
 }
 function checkedDate(val,cell){
  const m=/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(val);
  const offset=/[+-](\d{2}):(\d{2})$/.exec(val);if(!m||+m[1]<1900||+m[1]>2200||new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).toISOString().slice(0,10)!==val.slice(0,10)||offset&&(+offset[1]>14||+offset[1]===14&&+offset[2]!==0))throw cacheError(cell,'Invalid saved date result.');return val;
 }
 function readCell(c,shared,cell,externalWorkbook,sharedMasters){
  const formulas=direct(c,'f'),values=direct(c,'v'),t=c.getAttribute('t')??'n',v=values[0]?.textContent??'';
  if(formulas.length>1||values.length>1||[...formulas,...values].some(x=>x.children?.length)||!['n','str','b','d','s','inlineStr','e'].includes(t))throw cacheError(cell,'Malformed formula or value cache.');
  const formula=formulas[0];
  if(t==='e')throw cacheError(cell,'The workbook contains an Excel error result.');
  if(formula){
   const text=formula.textContent.trim(),kind=formula.getAttribute('t')||'normal',si=formula.getAttribute('si');
   if(!['normal','shared','array','dataTable'].includes(kind)||text.length>32767||(!text&&kind!=='shared'&&kind!=='dataTable')||(kind==='shared'&&(!/^\d{1,9}$/.test(si||'')||!sharedMasters.has(si))))throw cacheError(cell,'Invalid saved formula metadata.');
   // Never execute formula text or resolve dependencies. Linked workbooks/functions are not trusted even when a cache exists.
   const dependency=kind==='shared'?(sharedMasters.get(si)||''):text;
   if(externalWorkbook||/\[[^\]\r\n]{1,255}\](?:[A-Za-z0-9_. :\-\u0080-\uFFFF]|''){0,128}'?!|(?:https?|file):\/\/|\\\\|[^\r\n]+\|[^\r\n]+!|\b(?:WEBSERVICE|RTD)\s*\(/i.test(dependency))throw Error(cell+': External-linked formula results are not imported. Remove the external dependency or enter a verified local value, then save the workbook.');
   if(values.length!==1||!v.trim())throw cacheError(cell,'No saved formula result is available.');
   if(/^#(?:DIV\/0!|N\/A|NAME\?|NUM!|REF!|VALUE!|NULL!|SPILL!|CALC!|GETTING_DATA|BLOCKED!|CONNECT!|FIELD!|UNKNOWN!|BUSY!)$/i.test(v.trim()))throw cacheError(cell,'The saved formula result is an Excel error.');
   if(t==='n')return exactCachedNumber(v.trim(),cell);
   if(t==='str'){if(v.length>32767)throw cacheError(cell,'Saved text result is too long.');return v}
   if(t==='b'){if(v!=='0'&&v!=='1')throw cacheError(cell,'Invalid saved Boolean formula result.');return v}
   if(t==='d')return checkedDate(v,cell);
   if(t!=='s')throw cacheError(cell,'Unsupported saved formula result type.');
  }
  if(t==='s'){if(!/^(0|[1-9]\d*)$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)>=shared.length)throw cacheError(cell,'Invalid shared-text index.');const value=shared[Number(v)];if(formula&&(!value.trim()||value.length>32767||/^#(?:DIV\/0!|N\/A|NAME\?|NUM!|REF!|VALUE!|NULL!|SPILL!|CALC!|GETTING_DATA|BLOCKED!|CONNECT!|FIELD!|UNKNOWN!|BUSY!)$/i.test(value.trim())))throw cacheError(cell,'Invalid or empty saved formula text result.');return value}
  if(t==='inlineStr')return rich(c);
  if(t==='d'&&v)return checkedDate(v,cell);
  if(t==='b'&&v!==''&&v!=='0'&&v!=='1')throw cacheError(cell,'Invalid Boolean cell value.');
  return v;
 }
 async function read(file){
  if(file.size>LIMIT)throw Error('Workbook is too large');
  const b=new Uint8Array(await file.arrayBuffer()), v=new DataView(b.buffer), u=(p)=>v.getUint16(p,true), n=(p)=>v.getUint32(p,true), entries=new Map();
  let p=b.length-22;for(;p>=Math.max(0,b.length-65557);p--)if(n(p)===0x06054b50 && p+22+u(p+20)===b.length)break;
  if(p<Math.max(0,b.length-65557)||u(p+4)||u(p+6)||u(p+8)!==u(p+10)||u(p+10)>3000)throw Error('Select a regular .xlsx workbook');
  const total=u(p+10), end=p;p=n(p+16);
  for(let j=0;j<total;j++){if(p+46>end||n(p)!==0x02014b50)throw Error('Invalid workbook ZIP');const k=u(p+28);if(p+46+k>end)throw Error('Invalid workbook ZIP');const name=decoder.decode(b.subarray(p+46,p+46+k));if(entries.has(name))throw Error('Duplicate workbook entry');entries.set(name,[u(p+8),u(p+10),n(p+16),n(p+20),n(p+24),n(p+42)]);p+=46+k+u(p+30)+u(p+32)}
  async function xml(path){const e=entries.get(path);if(!e)throw Error('Missing workbook component');const [flags,method,sum,z,l,start]=e;if((flags&1)||l>LIMIT||start+30>end||n(start)!==0x04034b50)throw Error('Unsupported workbook component');const pos=start+30+u(start+26)+u(start+28);if(pos+z>end)throw Error('Invalid workbook component');let bytes=b.subarray(pos,pos+z);if(method===8){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), chunks=[];let count=0;for(;;){const {value,done}=await reader.read();if(done)break;count+=value.length;if(count>l){await reader.cancel();throw Error('Workbook component expanded beyond its limit')}chunks.push(value)}bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())}else if(method!==0)throw Error('Unsupported compression');if(bytes.length!==l||crc(bytes)!==sum)throw Error('Corrupt workbook component');return documentOf(decoder.decode(bytes))}
  const wb=await xml('xl/workbook.xml'), sheets=elements(wb,'sheet'),first=sheets[0];if(!first)throw Error('Workbook has no worksheets');
  const names=new Set(sheets.map(x=>x.getAttribute('name'))),fullNames=['Employee_Master','Pay_Matrix_7CPC','Arrear_Sheet','Salary_Register','Settings_Config','Tax_Form16_Calc'];
  if(fullNames.every(name=>names.has(name)))throw fullPayrollWorkbookError();
  const relationships=elements(await xml('xl/_rels/workbook.xml.rels'),'Relationship');
  const externalWorkbook=elements(wb,'externalReference').length>0||[...entries.keys()].some(x=>/^xl\/externalLinks\//i.test(x))||relationships.some(x=>x.getAttribute('Type')?.endsWith('/externalLink'));
  const rel=relationships.find(e=>e.getAttribute('Id')===(first.getAttributeNS(R,'id')||first.getAttribute('r:id')) && e.getAttribute('Type')?.endsWith('/worksheet'));
  const target=rel?.getAttribute('Target');if(!target||rel.getAttribute('TargetMode')==='External'||!/^(?:\/xl\/)?worksheets\/[\w.-]+\.xml$/i.test(target))throw Error('Unsupported worksheet location');
  const shared=entries.has('xl/sharedStrings.xml')?elements(await xml('xl/sharedStrings.xml'),'si').map(rich):[];
  const rows=elements(await xml(target.startsWith('/')?target.slice(1):'xl/'+target),'row');
  if(rows.length>10001)throw Error('Workbook has over 10,000 data rows');
  const sheetName=(first.getAttribute('name')||'First worksheet').replace(/[\u0000-\u001f\u007f]/g,'').slice(0,80)||'First worksheet',sharedMasters=new Map(),colName=i=>i<26?String.fromCharCode(65+i):colName(Math.floor(i/26)-1)+colName(i%26);
  for(const row of rows)for(const c of direct(row,'c'))for(const f of direct(c,'f'))if(f.getAttribute('t')==='shared'&&f.textContent.trim()){
   const si=f.getAttribute('si');if(!/^\d{1,9}$/.test(si||'')||sharedMasters.has(si))throw cacheError(sheetName+'!'+(c.getAttribute('r')||'unknown cell'),'Invalid shared formula metadata.');sharedMasters.set(si,f.textContent.trim());
  }
  let cachedFormulaCount=0,lastRow=0;
  const data=rows.map(row=>{const r=row.getAttribute('r'),rowNo=r==null?lastRow+1:Number(r);if(!Number.isInteger(rowNo)||rowNo<=lastRow||rowNo>1048576)throw Error(sheetName+': Invalid or duplicate worksheet row.');lastRow=rowNo;const out=[],seen=new Set(),types=Object.create(null);
   for(const c of direct(row,'c')){const ref=c.getAttribute('r'),match=ref==null?null:/^([A-Z]{1,3})([1-9]\d*)$/.exec(ref);if(ref!=null&&(!match||Number(match[2])!==rowNo))throw Error(sheetName+': Invalid worksheet cell coordinate.');const i=match?Array.from(match[1]).reduce((s,ch)=>s*26+ch.charCodeAt(0)-64,0)-1:out.length;const cell=sheetName+'!'+(ref||colName(i)+rowNo);if(i>127)throw Error(cell+': Workbook has over 128 columns.');if(seen.has(i))throw Error(cell+': Duplicate worksheet cell.');seen.add(i);
    out[i]=readCell(c,shared,cell,externalWorkbook,sharedMasters);const t=c.getAttribute('t');if(t==='b'||t==='d')types[i]=t;if(direct(c,'f').length)cachedFormulaCount++;
   }const result=Array.from(out,v=>v??'');Object.defineProperties(result,{worksheetRow:{value:rowNo},worksheetTypes:{value:types}});return result;
  });Object.defineProperty(data,'cachedFormulaCount',{value:cachedFormulaCount});return data;
 }
 function write(filename,rows){
 const esc=x=>String(x).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/[&<>"']/g,y=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[y]));
 const col=i=>i<26?String.fromCharCode(65+i):col(Math.floor(i/26)-1)+col(i%26);
 const prefix='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((x,j)=>{const r=col(j)+(i+1);return typeof x==='number'&&Number.isFinite(x)?'<c r="'+r+'"><v>'+x+'</v></c>':'<c r="'+r+'" t="inlineStr"><is><t xml:space="preserve">'+esc(x??'')+'</t></is></c>'}).join('')+'</row>').join('');
 const files={
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="'+P+'"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':'<workbook xmlns="'+M+'" xmlns:r="'+R+'"><sheets><sheet name="Payroll" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+P+'"><Relationship Id="rId1" Type="'+R+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+M+'"><sheetData>'+sheet+'</sheetData></worksheet>'};
 const local=[],central=[];let offset=0,cdSize=0;
 function header(l,s){const a=new Uint8Array(l);const d=new DataView(a.buffer);d.setUint32(0,s,true);return {a,u:(p,x)=>d.setUint16(p,x,true),n:(p,x)=>d.setUint32(p,x,true)}}
 for(const [name,data] of Object.entries(files)){const key=encoder.encode(name), val=encoder.encode(prefix+data),sum=crc(val),h=header(30,0x04034b50),c=header(46,0x02014b50);
  h.u(4,20);h.u(12,33);h.n(14,sum);h.n(18,val.length);h.n(22,val.length);h.u(26,key.length);c.u(4,20);c.u(6,20);c.u(14,33);c.n(16,sum);c.n(20,val.length);c.n(24,val.length);c.u(28,key.length);c.n(42,offset);local.push(h.a,key,val);central.push(c.a,key);offset+=30+key.length+val.length;cdSize+=46+key.length}
 const e=header(22,0x06054b50);e.u(8,Object.keys(files).length);e.u(10,Object.keys(files).length);e.n(12,cdSize);e.n(16,offset);
 const blob=new Blob([...local,...central,e.a],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 return {read,write};
})();
const readPayrollWorkbook=payrollXlsx.read,writePayrollWorkbook=payrollXlsx.write;
function payrollCompare(){
 const h=Object.keys(payrollDefaults);
 modal('Payroll backtest / पुराने महीनों की जाँच','<p>Compare saved amounts to the rates you enter here. TDS and other entries stay fixed. This does not change saved payroll or determine the statutory rate.</p><label>Payroll month<select id="testMonth">'+options(months,month)+'</select></label><div class="fields">'+h.map(k=>'<label>'+esc(labels[k])+' (%)<input id="test_'+k+'" type="number" min="0" max="100" step=".01" value="'+payRates()[k]+'" required></label>').join('')+'</div><label><input id="testAllNPS" type="checkbox"> Include NPS for all employees (otherwise only those with saved NPS entries)</label>'+btn('Compare saved month','comparePayrollMonth()')+'<div id="testResult" role="status"></div>','');
 comparePayrollMonth();
}
function comparePayrollMonth(){guard(()=>{
 const m=+$('testMonth').value, rates=Object.fromEntries(Object.keys(payrollDefaults).map(k=>[k,payRate($('test_'+k).value)]));
 const arr=db.staff.filter(e=>e.pay[m]);if(!arr.length){$('testResult').textContent='No saved entries for this month.';return}
 const names=['DA','HRA','Employee NPS','Employer NPS (separate)','Gross Salary','Total Deduction','Net Salary'];
 const data=arr.map(e=>{
 const p=e.pay[m],r=calculate(e).rows[m],a=payAuto(p.basic,$('testAllNPS').checked||Boolean(p.nps||p.er),rates);
 const g=r.gross-p.da-p.hra+a.da+a.hra,d=r.cut+r.tds-p.nps+a.nps;
 return {e, before:[p.da,p.hra,p.nps,p.er,r.gross,r.cut+r.tds,r.net],after:[a.da,a.hra,a.nps,a.er,g,d,g-d]}
 });
 const vals=({before,after})=>before.map((v,i)=>'<td>'+rs(v)+' → '+rs(after[i])+'</td>').join('');
 const totals={before:names.map((_,i)=>sum(data.map(r=>r.before[i]))),after:names.map((_,i)=>sum(data.map(r=>r.after[i])))};
 $('testResult').innerHTML='<p>'+arr.length+' employees · Saved → Recalculated</p><div class="scroll"><table><thead><tr><th scope="col">Employee</th>'+names.map(n=>'<th scope="col">'+esc(n)+'</th>').join('')+'</tr></thead><tbody>'+data.map(r=>'<tr><th scope="row">'+esc(r.e.id+' · '+r.e.name)+'</th>'+vals(r)+'</tr>').join('')+'</tbody><tfoot><tr><th scope="row">Total</th>'+vals(totals)+'</tr></tfoot></table></div>';
})}



function choose(id,on){on?chosen.add(id):chosen.delete(id)}
function openStudio(){if(selected().length)person=selected()[0].id;go(2)}
const input=(k,l,v,max=12,numeric=true)=>'<label>'+l+'<input id="f_'+k+'" maxlength="'+max+'" '+(numeric?'inputmode="numeric"':'')+' value="'+esc(v)+'"></label>',val=k=>$('f_'+k).value.trim();
function modal(title,body,save,act){
 $('modal').innerHTML='<form id="form" class="stack"><div class="row between"><h2>'+esc(title)+'</h2>'+btn('Close',"$(&quot;modal&quot;).close()","flat")+'</div>'+body+'<p id="err" role="alert" style="color:var(--active)"></p>'+(save?'<button class="primary">'+save+'</button>':'')+'</form>';
 $('form').onsubmit=ev=>{ev.preventDefault();guard(()=>{if(act)act();$('modal').close();render()})};$('modal').showModal();$('modal').scrollTop=0
}
function edit(id){
 const old=db.staff.find(e=>e.id===id),p=old?.pay[month]||{},locked=month<=db.closed,fixed=old&&old.start<=db.closed;
 if(!old&&locked)return toast('Choose an unlocked month first.');
 let e=old||{id:'',name:'',team:'',start:month,end:11,prior:0,credit:0,pool:0};
 modal(old?e.name+' · '+months[month]:'Add employee · '+months[month],
 '<small>Enter payable amounts after attendance adjustments. Same-month payments only. Previous salary must exclude any employer NPS and requires a simple salary-only declaration.</small><fieldset class="fields" style="border:0;padding:0;margin:0" '+(fixed?'disabled':'')+'>'+input('id','Employee ID',e.id,18,false)+input('name','Full name',e.name,65,false)+input('team','Department',e.team,45,false)+input('prior','Prior gross this year',e.prior)+input('credit','Prior employer TDS',e.credit)+input('pool','Employer PF + super (year)',e.pool)+'<label><input id="daOK" type="checkbox" '+(e.daOK?'checked':'')+'> DA qualifies for NPS</label></fieldset><div class="row between"><h3>Pay from '+months[e.start]+'</h3><label>Last paid month<select id="end" '+(locked?'disabled':'')+'>'+options(months,e.end)+'</select></label></div><div class="fields">'+keys.map(k=>input(k,labels[k],p[k]??0)).join('')+input('actual','TDS withheld · blank for auto',p.actual??'')+'</div><small>PF, ESI, professional tax and recoveries are manual cash entries. Bonus and recorded TDS apply only to this month. Other employer contributions are for the annual limit check.</small>'+
 (old&&!locked?'<label><input type="checkbox" id="roll"> Apply recurring entries from this month through exit, replacing later recurring amounts. Preserve bonuses and recorded TDS.</label>':'')+
 (!locked?'<div class="row"><label><input id="applyNPS" type="checkbox" '+(!old||p.nps||p.er?'checked':'')+'> NPS applicable</label>'+btn('Calculate from Basic Pay','applyEmployeeRates()')+'</div><small>Calculation uses the configured payroll rates; review before saving.</small>':'')+(locked?'<b>Month locked. Read only.</b>':'<label><input type="checkbox" id="scope"> Confirm resident salary only, new regime, valid identification, no special income, other relief, taxable accretions or unmodelled benefits.</label>'),locked?'':'Save employee',()=>{
 ok($('scope').checked,'Confirm eligibility first. Refer unsupported cases for review.');let end=+$('end').value;ok(end>=month,'Exit cannot precede the edited month.');
 let item={id:val('id').toUpperCase(),name:val('name'),team:val('team'),start:e.start,end,prior:num(val('prior')),credit:num(val('credit')),pool:num(val('pool')),daOK:$('daOK').checked};
 ok(!db.staff.some(x=>x!==old&&x.id===item.id),'Duplicate employee ID.');
 const values=Object.fromEntries(keys.map(k=>[k,num(val(k))]));let roll=!old||$('roll')?.checked;
 item.pay=months.map((_,i)=>{if(i<item.start||i>end)return null;const prev=e.pay?.[i];if(i<month||i>month&&!roll&&prev)return prev;
 return {...values,actual:i===month?(val('actual')===''?null:num(val('actual'),600000000)):prev?.actual??null,bonus:i===month?values.bonus:prev?.bonus??0}});
 validate(item);if(old&&end<e.end)ok(confirm('Remove projected entries after '+months[end]+' including any recorded amounts?'),'No changes made.');
 if(old)db.staff[db.staff.indexOf(old)]=item;else db.staff.push(item);chosen.delete(id);person=item.id;query='';toast('Employee saved')
 });
 if(old)$('f_id').disabled=true;
 if(old&&!fixed&&!locked){let remove=document.createElement('button');remove.type='button';remove.textContent='Remove draft employee';remove.onclick=()=>{if(confirm('Remove '+old.id+' and all associated draft months?')){db.staff=db.staff.filter(x=>x!==old);chosen.delete(id);$('modal').close();render()}};$('form').append(remove)}if(locked)$('form').querySelectorAll('input').forEach(x=>x.disabled=true)
}
function bonus(){let arr=selected();if(!arr.length||month<=db.closed)return toast('Select employees in an unlocked month.');
 modal('One-time bonus','<p>'+months[month]+' · '+arr.length+' employees. Adds to existing bonuses.</p>'+input('add','Additional ₹ per employee',0)+'<p id="delta"></p>','Apply to selection',()=>{
 let add=num(val('add'));ok(add>0,'Enter a positive amount.');let next=db.staff.map(e=>{if(!chosen.has(e.id))return e;let t=structuredClone(e);t.pay[month].bonus+=add;return validate(t)});db.staff=next;chosen.clear();toast('Bonuses applied')});
 $('f_add').oninput=()=>$('delta').textContent=/^\d{1,9}$/.test(val('add'))?'Increase in gross pay '+rs(+val('add')*arr.length):'Check amount'
}
function lockMonth(){
 if(month!==db.closed+1)return toast(db.closed===11?'All periods locked.':'Next period to lock is '+months[db.closed+1]+'.');
 if(active().some(e=>e.end===month&&calculate(e).due!==0))return toast('Resolve final withholding differences in Tax planner first.');
 if(!confirm('Lock '+months[month]+' for all employees? Projected TDS becomes fixed for planning. This cannot be undone in this session. Export a backup first.'))return;
 active().forEach(e=>{let p=e.pay[month];if(p.actual===null)p.actual=calculate(e).rows[month].tds});db.closed=month;render()
}

function scenario(e,from,add,shift){
 let t=structuredClone(e),before=calculate(e),count=0;
 t.pay.forEach((p,i)=>{if(!p||i<from)return;count++;if(shift){ok(add<=p.flex,'Exceeds flexible allowance in '+months[i]);p.flex-=add}p.er+=add});
 ok(count,'No unlocked months left.');const after=calculate(validate(t)),moved=count*add,saved=before.a.total-after.a.total;
 ok(after.a.ded-before.a.ded>=moved-0.00001,'Exceeds the remaining 14% deduction limit. Reduce the contribution.');
 let first=t.pay.findIndex((p,i)=>p&&i>=from);return {first,tds:after.rows[first].tds,moved,saved,delta:saved-(shift?moved:0),total:after.a.total}
}



function preview(){
 for(let k of ['org','heading','note'])$('f_'+k).oninput=()=>{db[k]=$('f_'+k).value.trim();scheduleVault();$('notice').firstElementChild.textContent=db.org+' · '+(db.demo?'Fictional sample':'Local workspace')+' · '+(month<=db.closed?'Locked figures':'Draft estimates');redraw()};
 $('ink').onchange=()=>{db.accent=$('ink').value;scheduleVault();redraw()};redraw()
}
function redraw(){if(inTax)return;let box=$('preview');if(!box)return;box.innerHTML=slip(current());box.firstChild.style.zoom=Math.min(1,(box.clientWidth-26)/790);preparePrint()}
window.addEventListener('resize',redraw);


window.onafterprint=preparePrint;
const head=['id','name','team',...keys];
function csvCell(v){let s=String(v);if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function saveFile(name,data,type){let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([data],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function csv(name,rows){saveFile(name,'\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function template(){csv('Employee_template.csv',[head,['EMP01','Sample Name','Design',60000,0,24000,16000,0,1800,0,0,200,0,0]])}
function exportCSV(){
 let arr=chosen.size?selected():visible();if(!arr.length)return toast('No rows to export.');
 if(!confirm('Export '+arr.length+' '+(chosen.size?'selected':'visible')+' employees to plaintext CSV?'))return;
 csv('Payroll_'+months[month].replace(' ','_')+'.csv',[['status','month',...head,'gross','nonTaxDeductions','tds','net'],...arr.map(e=>{let r=calculate(e).rows[month];return [db.demo?'SAMPLE':'DRAFT',months[month],e.id,e.name,e.team,...keys.map(k=>e.pay[month][k]),r.gross,r.cut,r.tds,r.net]})])
}
function parseCSV(src){
 let fields=[],s='',q=false,end=false,rows=[];
 for(let i=0;i<=src.length;i++){
 let c=src[i]??'\n';if(q){if(c==='"'){if(src[i+1]==='"'){s+='"';i++}else{q=false;end=true}}else s+=c;continue}
 if(c===','||c==='\n'||c==='\r'){fields.push(s);s='';end=false;if(c!==','){if(fields.length>1||fields[0]!=='')rows.push(fields);fields=[];if(c==='\r'&&src[i+1]==='\n')i++}}
 else if(c==='"'&&s===''&&!end)q=true;else{ok(!end&&c!=='"','Malformed CSV quotation.');s+=c}
 }
 ok(!q&&rows.length>1&&JSON.stringify(rows.shift())===JSON.stringify(head),'Use the exact template columns and at least one complete row.');return rows
}
function stageCSV(src){
 ok(month>db.closed,'Month is locked.');let ids=new Set(db.staff.map(e=>e.id));
 return parseCSV(src.replace(/^\ufeff/,'')).map((row,i)=>{try{
 ok(row.length===head.length,'Incorrect column count.');let [id,name,team,...values]=row.map(x=>x.trim());id=id.toUpperCase();ok(!ids.has(id),'Duplicate ID '+id);ids.add(id);return make(id,name,team,values.map(x=>num(x)),month)
 }catch(x){throw Error('Row '+(i+2)+' · '+x.message)}})
}
function backup(){guard(()=>{checkDB(db);saveFile('PayFlow_'+(db.demo?'sample':'workspace')+'.json',JSON.stringify(db),'application/json')})}
function checkDB(x){
 ok(x.version===RULE.version&&typeof x.demo==='boolean'&&['#3544a5','#076757','#202938'].includes(x.accent)&&Number.isInteger(x.closed)&&x.closed>=-1&&x.closed<=11&&Array.isArray(x.staff),'Invalid workspace or version.');
 if(x.payrollRates!==undefined){ok(x.payrollRates&&typeof x.payrollRates==='object','Invalid payroll rates.');for(const k of Object.keys(payrollDefaults))ok(payRate(x.payrollRates[k])===x.payrollRates[k],'Invalid payroll rates.');}clean(x.org);clean(x.heading,48);ok(typeof x.note==='string'&&x.note.length<=135&&!/[\u0000-\u001f]/.test(x.note),'Invalid note.');let ids=new Set();
 for(let e of x.staff){validate(e);ok(!ids.has(e.id),'Duplicate employee ID.');ids.add(e.id);ok(e.pay.every((p,i)=>!p||i>x.closed||p.actual!==null),'Missing locked withholding.')}return x
}
function replace(x){db=x;month=currentPayrollMonth();chosen.clear();page=0;query='';person='';render()}
function resetData(demo){if(confirm('Replace current session with '+(demo?'fictional samples':'an empty workspace')+'? Unsaved changes will be lost.'))replace(fresh(demo))}
async function loadFile(el,kind){
 try{let f=el.files[0];if(!f)return;el.value='';ok(f.size<=20000000,'Choose a file under 20 MB.');let s=await f.text();
 if(kind==='csv'){
 const arr=stageCSV(s);modal('Review CSV import','<p>'+arr.length+' new employees starting '+months[month]+'. Gross this month '+rs(sum(arr.map(e=>calculate(e).rows[month].gross)))+'.</p><small>'+arr.slice(0,8).map(e=>esc(e.id+' · '+e.name)).join('<br>')+'</small><label><input id="scope" type="checkbox"> All meet the resident salary-only scope. No prior salary, qualifying DA, employer PF or superannuation, special income or other adjustments. All amounts verified.</label>','Add all employees',()=>{ok($('scope').checked,'Confirm scope to continue.');db.staff=db.staff.concat(arr);page=0;query='';chosen.clear()})
 }else{let x=checkDB(JSON.parse(s));if(confirm('Restore '+x.staff.length+' employees from '+x.org+'? This replaces the current session.'))replace(x)}
 }catch(x){toast(x.message)}
}
const cases=[[60000,0,0,0],[475000,400000,0,0],[875000,800000,20000,0],[1275000,1200000,60000,0],[1285000,1210000,61500,10400],[1325000,1250000,67500,52000],[1375000,1300000,75000,78000],[1675000,1600000,120000,124800],[2075000,2000000,200000,208000],[2475000,2400000,300000,312000],[5075000,5000000,1080000,1123200],[5076000,5001000,1080300,1124240],[10075000,10000000,2580000,2951520],[20075000,20000000,5580000,6673680]];
function selfTest(){
 let tests=cases.map(([cash,t,raw,total])=>[rs(cash)+' → '+rs(total),()=>{let a=tax(cash);return a.t===t&&a.raw===raw&&a.total===total}]);
 tests.push(['Employer NPS counted once',()=>tax(1500000,100000,900000).total===tax(1500000).total],['NPS capped',()=>tax(1500000,150000,900000).ded===126000],['Reconcile twelve payments',()=>calculate(make('X','Test','QA',[150000])).due===0],['Partial year with prior pay',()=>calculate(make('Y','Test','QA',[150000],6,11,{prior:900000,credit:75000})).due===0]);
 return tests.map(([name,fn])=>{try{return [name,fn()]}catch{return [name,false]}})
}
function runChecks(){let t=selfTest();$('checks').innerHTML='<strong>'+t.filter(x=>x[1]).length+' / '+t.length+' passed</strong>'+t.map(([s,b])=>'<small class="'+(b?'success':'bad')+'">'+(b?'Pass':'FAIL')+' · '+s+'</small>').join('')}

const media=matchMedia('(prefers-color-scheme:dark)');
function appearance(){let t=$('theme').value;document.documentElement.dataset.theme=t==='auto'?(media.matches?'dark':'light'):t;try{localStorage.setItem('pf-theme',t)}catch{}pfSyncSidebarPrefs()}

let inTax=true,section=0,yr=1,masked=true,docmode=0,revision=0,drafts={},busy=false;
const names=['Documents','Diagnostics','Optimizer','Year on year','Print Studio','Reconcile','Filing','Finances','Govt pay','Dashboard'],heads=['Personal Tax Auditor','Compliance review','Old vs. new regime','Year-on-year comparison','A4 Print Studio','Source reconciliation','Filing & credits','Financial planning','Government pay','Dashboard'],years=['FY 2025–26','TY 2026–27'];
const groups=[
['Identity & statement',{name:'Employee name',pan:'PAN',tan:'Employer TAN',account:'Bank account',year:'FY / AY / tax year'}],
['Salary components',{basic:'Basic salary',da:'Dearness allowance',hra:'HRA received',lta:'LTA received',flex:'Special / other allowances',bonus:'Bonus & other taxable pay',gross:'Gross salary',er:'Employer NPS',epfer:'Employer recognised PF',superann:'Employer superannuation',accrual:'Taxable accretion on prior excess'}],
['Interest & housing',{savings:'Savings interest',fd:'Fixed deposit interest',income:'Other ordinary income',rent:'Actual rent paid',loan:'Eligible self-occupied interest',travel:'Eligible LTA expense'}],
['Deductions & contributions',{pf:'Employee EPF',pt:'Professional tax paid',c:'80C investments excluding EPF',nps:'Personal NPS · 80CCD(1B)',health:'80D · self & family',parents:'80D · parents',cashCuts:'Other payslip deductions'}],
['Statement cross-checks',{standard:'Reported standard deduction',reported:'Reported taxable income',reportedTax:'Reported annual tax incl. cess',tds:'Total TDS deducted',paid:'Advance / other paid tax'}]
];
const fields=Object.assign({},...groups.map(g=>g[1])),ids=Object.keys(fields),nums=ids.slice(5),required=['basic','gross','tds'],moneyFields=nums.filter(k=>!['standard','reported','reportedTax','paid'].includes(k));
function newBook(){return {v:{},origin:{},units:{},age:0,gov:false,daOK:true,city:0,mode:'new',inc:false,agg:false,senior:false,seniorFamily:false,pfType:0,state:'MP',flags:{},notes:[],source:'',imported:false,review:false,monthly:false,shift:0,confirmed:false}}
let books=[newBook(),newBook()];
const book=()=>books[yr],has=(b,k)=>b.v[k]!==undefined&&String(b.v[k]).trim()!=='',valN=(b,k)=>has(b,k)?Number(b.v[k])*(b.units[k]?12:1):0;
function setDemo(y){
 let b=newBook();b.source='Illustrative example';b.review=true;b.confirmed=true;
 Object.assign(b.v,{name:'Sample employee',year:years[y],basic:840000,da:0,hra:336000,lta:24000,flex:240000,bonus:60000,gross:1500000,er:60000,epfer:29360,superann:0,accrual:0,savings:9600,fd:12000,income:0,rent:216000,loan:0,travel:20000,pf:29360,pt:2500,c:85000,nps:25000,health:19000,parents:23000,cashCuts:0,standard:75000,tds:110000,paid:0});
 b.pfType=1;return b
}
function mpPT(g){return g>400000?[2500,208,212]:g>300000?[2000,166,174]:g>225000?[1500,125,125]:[0,0,0]}
function pfEst(w,y){let low=Math.round(Math.min(15000,w)*.12),hi=Math.round(Math.min(25000,w)*.12),sep=Math.round((16*Math.min(15000,w)+14*Math.min(25000,w))*.12/30);return {low,hi,sep,annual:y?5*low+sep+6*hi:12*low}}
const ten=n=>Math.floor((n+5)/10)*10;
function taxBand(t,old,age){
 const first=[250000,300000,500000][age],slices=old?[[0,first,0],[first,500000,5],[500000,1000000,20],[1000000,t,30]]:RULE.rates.map((r,i)=>[RULE.limits[i-1]||0,RULE.limits[i]||t,r]);
 return slices.map(([l,h,r])=>{let amount=Math.max(0,Math.min(h,t)-l);return {amount,rate:r,p:amount*r}})
}
function liability(p,old=false,age=0){
 const t=Math.max(0,Math.floor((Math.round(p*100)+50000)/100000)*10),slabs=taxBand(t,old,age),raw=sum(slabs.map(s=>s.p));
 const rebate=t<=(old?500000:1200000)?Math.min(raw,old?1250000:6000000):0;
 const mr=!old&&t>1200000?Math.max(0,raw-(t-1200000)*100):0;
 const [cap,s,prev]=old&&t>50000000?[50000000,37,25]:t>20000000?[20000000,25,15]:t>10000000?[10000000,15,10]:t>5000000?[5000000,10,0]:[0,0,0];
 let charge=raw*s/100,sr=cap?Math.max(0,raw+charge-(sum(taxBand(cap,old,age).map(x=>x.p))*(100+prev)/100+(t-cap)*100)):0;
 let pre=raw-rebate-mr+charge-sr;
 return {t,slabs,raw:raw/100,rebate:rebate/100,mr:mr/100,charge:charge/100,sr:sr/100,cess:pre*4/10000,total:Math.floor((pre*104+50000)/100000)*10,normal:Math.floor((raw*104+50000)/100000)*10}
}
function compute(b,y,old=false,shift=0){
 const x=Object.fromEntries(nums.map(k=>[k,valN(b,k)])),parts=x.basic+x.da+x.hra+x.lta+x.flex+x.bonus;
 const cash=(has(b,'gross')?Math.max(0,x.gross-(b.inc?x.er:0)):parts)-shift;
 const er=x.er+shift,baseDA=x.basic+(b.daOK?x.da:0),pool=x.epfer+x.superann+er,perk=Math.max(0,pool-750000)+x.accrual;
 let salary=cash+er+perk,limit=old&&!b.gov?10:14,eligible=Math.min(er*100,baseDA*limit);
 let rate=(b.city===1||(b.city===2&&y))?50:40;
 let hra=old?Math.max(0,Math.min(x.hra*100,x.rent*100-baseDA*10,baseDA*rate,salary*100)):0;
 let lta=old?Math.min(x.lta,x.travel):0,afterEx=Math.max(0,(salary-lta)*100-hra);
 let sd=Math.min(afterEx,(old?50000:75000)*100),pt=old?Math.min(2500,x.pt):0;
 let salaryP=Math.max(0,afterEx-sd-pt*100),loan=old?Math.min(x.loan,200000):0;
 let other=x.savings+x.fd+x.income,pre=Math.max(0,salaryP+(other-loan)*100);
 let c=old?Math.min(150000,x.c+(b.agg?0:x.pf)):0,nps=old?Math.min(x.nps,50000):0;
 let selfCap=b.age||b.seniorFamily?50000:25000,parentCap=b.senior?50000:25000;
 let health=old?Math.min(x.health,selfCap)+Math.min(x.parents,parentCap):0;
 let interest=old?b.age?Math.min(x.savings+x.fd,50000):Math.min(x.savings,10000):0;
 let d=Math.min(pre,eligible+(c+nps+health+interest)*100),ti=pre-d,li=liability(ti,old,b.age);
 let paid=x.tds+x.paid,net=cash-x.pf-x.pt-x.cashCuts-li.total;
 return {...li,ti,old,x,parts,cash,rate,er,baseDA,pool,perk,salary,limit,employer:eligible/100,hra:hra/100,lta,sd:sd/100,pt,salaryHead:salaryP/100,loan,other,c,nps,health,selfCap,parentCap,interest,chapter:d/100,reduction:salary+other-ti/100,paid,balance:paid-li.total,net,etr:salary+other?li.total/(salary+other)*100:0}
}
function gap(o,n,age){
 if(o.total<=n.total)return 0;
 let lo=0,hi=Math.ceil(o.ti/100);while(lo<hi){let mid=Math.floor((lo+hi)/2);if(liability(o.ti-mid*100,true,age).total<=n.total)hi=mid;else lo=mid+1}return lo
}
function pair(b,y){
 let o=compute(b,y,true),n=compute(b,y),win=o.total<n.total?o:n,actual=b.mode==='old'?o:n;
 let left=getMonths(b,y),room=left?Math.max(0,Math.floor(Math.min(n.x.flex/12,(n.baseDA*.14+1e-7-n.er)/left,(750000-n.pool)/left,(n.cash-n.baseDA)/left))):0;
 return {o,n,win,actual,room,tie:o.total===n.total,gap:gap(o,n,b.age),saving:Math.abs(o.total-n.total)}
}
function analyticalChecks(){
 const tests=[
 ['₹12.75 lakh salary rebate',()=>compute({ ...newBook(),v:{gross:1275000}},1).total===0],
 ['Marginal relief + cess',()=>liability(1210000*100).total===10400],
 ['Senior age bands',()=>[0,1,2].every((a,i)=>liability(1000000*100,true,a).total===[117000,114400,104000][i])],
 ['Surcharge threshold relief',()=>liability(5001000*100).total===1124240&&liability(50001000*100,true).total===19257290],
 ['MP professional tax schedule',()=>mpPT(400001)[1]*11+mpPT(400001)[2]===2500&&mpPT(400000)[0]===2000],
 ['EPF September transition',()=>pfEst(40000,1).annual===29360&&pfEst(40000,0).annual===21600],
 ['NPS inclusion & perquisite',()=>{let b=setDemo(1);b.v.epfer=710000;return compute(b,1).perk===20000&&compute(b,1).employer===60000}],
 ['HRA city & break-even',()=>{let b=setDemo(1);Object.assign(b.v,{rent:600000,hra:420000});b.city=2;let q=pair(b,1);return compute(b,0,true).hra===336000&&q.o.hra===420000&&liability(1000000*100,true,0).raw===112500&&gap({ti:100000000,total:117000},{total:0},0)===499996}]
 ];return tests.map(([s,f])=>{try{return [s,!!f()]}catch{return [s,false]}})
}
const flags={gain:'Capital gains',qual:'Only qualifying listed LTCG ≤ ₹1.25 lakh without loss',two:'Two house properties',many:'More than two properties',foreign:'Overseas assets, income or signing rights',business:'Business or professional income',nonresident:'Non-resident or RNOR',banned:'Director, unlisted shares, agricultural income > ₹5,000 or other filing exclusion',complex:'Special-rate income, rental income, losses or other complex items',newClaim:'Old-only claims included in new computation'};
const labelReg=r=>r.old?'Old':'New',ready=b=>has(b,'gross')||has(b,'basic'),outside=b=>['gain','business','nonresident','foreign','complex'].some(k=>b.flags[k]);
function statusOf(b){return !ready(b)?'Awaiting salary':outside(b)?'Partial estimate · review required':!b.confirmed?'Draft · check missing amounts':'Reviewed inputs · estimate'}
function balance(r,b){return risk(b)||(r.balance===0?'No difference':(r.balance>0?'Estimated refund ':'Estimated payable ')+rs(Math.abs(r.balance)))}
function issueList(b,y){
 const {win,o,n,actual,tie,room,saving}=pair(b,y),x=n.x,f=b.flags,list=[],add=(level,title,desc,k)=>list.push({level,title,desc,k});
 let missing=required.filter(k=>!has(b,k));
 if(missing.length||!b.confirmed)add(1,'Confirm your annual inputs',missing.length?'Missing '+missing.map(k=>fields[k]).join(', ')+'. Blank entries are provisionally zero.':'Verify the statement and confirm any blank amounts are zero.',missing[0]||'gross');
 if(has(b,'pan')&&!/^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(b.v.pan))add(1,'PAN format','Verify all ten characters against the document.','pan');
 if(has(b,'tan')&&!/^[A-Z]{4}[0-9]{5}[A-Z]$/i.test(b.v.tan))add(1,'TAN format','Check the employer tax account number.','tan');
 if(has(b,'year')&&sourceYear(b.v.year)!==-1&&sourceYear(b.v.year)!==y)add(2,'Year mismatch','Recheck the financial year, assessment year or tax year before continuing.','year');
 if(!ready(b))add(1,'Salary is missing','Enter gross pay or the full component breakdown.','gross');
 if(x.er&&has(b,'gross')&&!b.confirmed)add(1,'Check gross salary definition','Form 16 or 130 may already include employer NPS. If included, select the gross inclusion option to avoid counting it twice.','er');
 if(n.parts&&has(b,'gross')&&Math.abs(n.parts-n.cash)>1)add(1,'Gross and components differ','Cash gross takes priority. Unreconciled difference '+rs(Math.abs(n.parts-n.cash))+'. Verify the employer NPS inclusion setting.','gross');
 if(n.baseDA>n.cash||b.inc&&x.gross<x.er)add(2,'Salary base inconsistent','Check gross, DA and employer NPS before using the comparison.','basic');
 if(!has(b,'pt')&&b.state==='MP'&&n.cash)add(1,'MP professional tax','Indicative full-year PT '+rs(mpPT(n.cash)[0])+'. Use actual tax paid.','pt');
 if(x.pt>2500)add(1,'Professional tax exceeds ceiling','Check arrears or incorrect monthly entry. Old deduction limited to ₹2,500.','pt');
 if(f.many||f.foreign||f.business||f.banned||f.nonresident||f.gain&&!f.qual||actual.t>5000000)add(2,'ITR-1 exclusion found','Selected regime total '+rs(actual.t)+'. Check ITR-2 for non-business income or the applicable business return. Reassess after a regime change.');
 if(f.two)add(1,'Two properties need a check','Up to two can qualify in both years. Confirm there are no carried losses. This model covers self-occupied interest only.');
 if(f.gain&&f.qual)add(1,'Limited LTCG exception','Eligible §112A / §198 gains up to ₹1.25 lakh can qualify without carried losses. Special-income tax is outside this estimate.');
 if(outside(b))add(2,'Incomplete tax base','Figures cover resident salary and ordinary interest only. Do not use these totals as a final refund or filing decision.');
 if(win.t>5000000&&actual.t<=5000000)add(2,'Lower-tax choice exceeds ₹50 lakh','The recommended regime would require a different return.');
 if(f.newClaim)add(2,'Check new-regime claims','Remove HRA, LTA, PT, self-occupied interest, personal 80C, 80D and personal NPS from the new regime.');
 if(has(b,'standard')&&x.standard!==actual.sd)add(1,'Standard deduction mismatch','Reported '+rs(x.standard)+' vs calculated '+rs(actual.sd)+'. Check the regime and income period.','standard');
 if(has(b,'reported')&&Math.abs(x.reported-actual.t)>5)add(1,'Taxable income differs','Reported '+rs(x.reported)+' vs selected regime '+rs(actual.t)+'.','reported');
 if(has(b,'reportedTax')&&Math.abs(x.reportedTax-actual.total)>5)add(1,'Reported tax differs','Check tax, cess, relief and employer estimates. Difference '+rs(Math.abs(x.reportedTax-actual.total))+'.','reportedTax');
 if(!risk(b)&&ready(b)){
 let over=x.tds-win.total;
 add(over===0?0:over>0?3:1,over===0?'TDS matches lower tax':over>0?'Excess TDS vs lower tax':'TDS shortfall vs lower tax','TDS '+rs(x.tds)+' vs '+rs(win.total)+'. '+balance(win,b)+' after other credits. Verify Form 26AS, AIS and proof of payments.','tds')
 }
 if(n.mr>0){let extra=n.normal-n.total,seen=has(b,'tds')&&x.tds>n.total&&Math.abs(n.normal-x.tds)<=Math.max(50,n.normal*.02);
 add(seen?1:0,seen?'Possible missed marginal relief':'Marginal relief applied','New tax before relief with cess '+rs(n.normal)+', after relief '+rs(n.total)+'. Difference '+rs(extra)+'. This is already in the balance above, never add twice.','tds')}
 for(const [k,v,m] of [['c',x.c+(b.agg?0:x.pf),150000],['nps',x.nps,50000],['loan',x.loan,200000],['health',x.health,o.selfCap],['parents',x.parents,o.parentCap],['er',x.er,actual.employer]])if(v>m)add(1,fields[k]+' exceeds limit','Input '+rs(v)+' exceeds the modelled deduction of '+rs(m)+'. Verify supporting documents.',k);
 if(n.pool>750000)add(1,'Employer contributions exceed ₹7.5 lakh','Included excess '+rs(n.pool-750000)+' as salary perquisite. Confirm taxable accretion separately.','accrual');
 if(n.cash&&(x.basic+x.da)<n.cash/2)add(1,'Wage composition review','Basic + DA is below half of cash gross. Review statutory remuneration, excluded components and the 50% add-back. This ratio alone does not prove a breach.','basic');
 if(!b.pfType&&y&&x.pf)add(1,'Check the revised EPF wage ceiling','From 17 September 2026 the ceiling is ₹25,000. Select your EPF basis to compare monthly contributions. Higher contributions may be legitimate.','pf');
 if(b.pfType===1){let pe=pfEst((x.basic+x.da)/12,y);add(Math.abs(pe.annual-x.pf)>12?1:0,'EPF · capped 12% illustration','Estimated '+rs(pe.annual)+' vs entered '+rs(x.pf)+'. '+(y?'September split '+rs(pe.sep)+' using 16 days before 17 September and 14 after. ':'')+'Confirm actual PF wages, membership, service days and any higher contributions.','pf')}
 if(ready(b)&&!outside(b))add(3,tie?'Equal modelled tax':labelReg(win)+' regime saves '+rs(saving),'Confirm eligibility and the filing deadline before choosing a regime.');
 if(room)add(3,'Potential employer NPS headroom',rs(room)+' per month over '+getMonths(b,y)+' eligible months. Confirm employer approval and future months before restructuring.','flex');
 return list.sort((a,b)=>[2,1,3,0].indexOf(a.level)-[2,1,3,0].indexOf(b.level))
}


const aliases={
basic:'basic(?: pay| salary| wages)?',da:'da|dearness allowance',hra:'hra(?: received)?|house rent allowance(?: received)?',lta:'lta(?: received)?|leave travel (?:allowance|assistance|concession)',flex:'special allowance|other allowances?|taxable allowances?',bonus:'bonus|arrears and bonus',gross:'gross (?:total )?salary(?: \\(.*?\\))?|gross (?:pay|earnings)|salary as per provisions contained in section 17\\(1\\)',er:'(?:employer|corporate)(?:.s)? (?:contribution (?:to|towards) )?(?:nps|national pension scheme)|80ccd\\s*\\(2\\)|124\\(2\\)',epfer:'employer(?:.s)? (?:epf|pf|provident fund)',superann:'employer superannuation',accrual:'taxable accretion',savings:'(?:interest (?:on|from) )?savings?(?: bank)?(?: account)?(?: interest)?',fd:'(?:interest (?:on|from) )?(?:fd|fixed deposits?)(?: interest)?',income:'other ordinary income|other taxable income',rent:'(?:actual )?rent paid(?: annually)?',loan:'(?:home loan interest|interest on (?:housing loan|borrowed capital)|section 24\\s*\\(?b\\)?)',travel:'eligible lta(?: expense)?',pf:'(?:employee(?:.s)? )?(?:epf|provident fund|pf)(?: contribution)?',pt:'professional tax(?: paid)?|tax on employment(?: under section 16\\(iii\\))?|pt',c:'(?:section |u/s )?80c(?: deductions?)?|deduction under section 80c',nps:'(?:section |u/s )?80ccd\\s*\\(1b\\)|(?:personal|employee) nps',health:'(?:section |u/s )?80d(?: self)?|health insurance(?: self)?',parents:'(?:80d |health insurance )?parents(?: health insurance)?',cashCuts:'other deductions',standard:'standard deduction(?: under section 16\\(ia\\))?',reported:'(?:net )?taxable income|total income',reportedTax:'total tax(?: liability| payable)?|tax payable(?: on total income)?',tds:'(?:total (?:amount of )?)?(?:tds(?: deducted| paid)?|tax deducted at source|tax deducted|amount of tax deducted)(?: by (?:the )?employer)?',paid:'advance tax|self assessment tax'
};
function readAmt(s){
 s=numberIN(s).trim().replace(/^(₹|INR|Rs\.?)\s*/i,'');
 ok(/^(?:\d+|\d{1,3}(?:,\d\d)*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s),'Enter a non-negative amount with up to two decimal places.');
 let v=Number(s.replaceAll(',',''));ok(v<=100000000,'Amount exceeds input limit.');return v
}
function regexText(s){return s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')}
function extract(raw){
 let t=numberIN(raw).replace(/\u00a0/g,' ').replace(/[ \t]+/g,' ')
  .replace(/^([ \t]*)(सकल वेतन|कुल सकल वेतन)(?=[ \t:–-]|$)/gm,'$1Gross Salary')
  .replace(/^([ \t]*)(मूल वेतन)(?=[ \t:–-]|$)/gm,'$1Basic Salary')
  .replace(/^([ \t]*)(व्यावसायिक कर|वृत्ति कर)(?=[ \t:–-]|$)/gm,'$1Professional Tax')
  .replace(/^([ \t]*)(स्रोत पर कर कटौती|आयकर|टीडीएस)(?=[ \t:–-]|$)/gm,'$1TDS'),out={},notes=[],amb=new Set();
 function put(k,v){if(v==null||amb.has(k))return;if(out[k]!=null&&out[k]!==v){delete out[k];amb.add(k);notes.push('Several values for '+fields[k]+'. Enter the annual total.')}else out[k]=v}
 for(let [k,re] of [['pan',/\b[A-Z]{5}\d{4}[A-Z]\b/g],['tan',/\b[A-Z]{4}\d{5}[A-Z]\b/g]])for(let m of t.toUpperCase().matchAll(re))put(k,m[0]);
 let yy=t.match(/(?:assessment year|tax year|financial year|a\.?y\.?|f\.?y\.?|t\.?y\.?)\s*[:\-]?\s*20\d\d\s*[-–/]\s*(?:20)?\d\d/i);if(yy)put('year',yy[0].trim());
 let nm=t.match(/(?:name (?:and address )?of (?:the )?(?:employee|assessee|taxpayer)|employee name|^name)\s*[:\-]?\s*([^\n|]{2,68})/im);if(nm)put('name',nm[1].split(/\b(?:PAN|TAN|address|date of birth|employee id)\b/i)[0].trim().slice(0,65));
 let ac=t.match(/(?:bank )?account (?:no\.?|number)\s*[:\-]?\s*(\d{6,24})/i);if(ac)put('account',ac[1]);
 for(let k of nums){
 let pat=aliases[k];if(!pat)continue;
 if(k==='da')pat+='|महंगाई भत्ता|महँगाई भत्ता';
 if(k==='hra')pat+='|गृह भाड़ा भत्ता|मकान किराया भत्ता';
 if(k==='pf')pat+='|कर्मचारी भविष्य निधि';
 if(k==='tds')pat+='|income tax deducted';
 
 if(k==='c')pat+='|section 123|deduction under section 123';
 if(k==='health')pat+='|section 126|deduction under section 126';
 if(k==='nps')pat+='|(?:section )?124\\(3\\)';
 if(k==='standard')pat+='|standard deduction under section 19(?:\\(1\\))?';
 if(k==='gross')pat+='|total amount of gross salary|salary as per section 16';
 if(k==='tds')pat+='|tax deducted at source u/s 192|total tds claimed|total amount of tax deducted at source';
 if(k==='pf')pat+='|employee contribution to provident fund';
 if(k==='reportedTax')pat+='|total tax and cess';
 if(k==='fd')pat+='|fd interest income';
 let re=new RegExp('(?:^|[|;]|\\b[0-9]{1,2}[.)] ?)\\s*(?:[a-z][.)] ?|\\([a-z]\\) ?)?(?:'+pat+')(?:\\s*\\(?(?:rs\\.?|inr|₹)\\)?)?\\s*[:=–-]?\\s*(?:rs\\.?|inr|₹)?\\s*([0-9][0-9,]*(?:\\.\\d{1,2})?)(?![0-9,.])','gim');
 for(let m of t.matchAll(re))try{
 let tail=t.slice(m.index+m[0].length,m.index+m[0].length+100).split('\n')[0];
 if(/[-–]\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d+)?$/i.test(m[0])||/^\s*(?:₹|rs\.?|inr)?\s*[-+–]?\s*\d/i.test(tail)||/^\s*[-–](?!\/)/.test(tail)){
 delete out[k];amb.add(k);notes.push('Signed or multiple values for '+fields[k]+'. Verify the period and amount manually.');continue
 }
 put(k,readAmt(m[1]))}catch{notes.push('Check amount for '+fields[k])}
 }
 if(out.name)out.name=out.name.replace(/\b(?:[A-Z]{5}\d{4}[A-Z]|[A-Z]{4}\d{5}[A-Z]|\d{7,})\b/gi,'').trim();
 if(out.c!==undefined)notes.push('80C may include EPF. Confirm whether the imported amount is a total.');
 if(out.health!==undefined)notes.push('Verify the 80D split between family and parents.');
 return {out,notes}
}
function csvRows(src){
 let rows=[],r=[],s='',q=false;
 for(let i=0;i<=src.length;i++){let c=src[i]??'\n';if(c==='"'){if(q&&src[i+1]==='"'){s+='"';i++}else q=!q}
 else if(!q&&[',','\r','\n'].includes(c)){r.push(s.trim());s='';if(c!==','){if(r.some(Boolean))rows.push(r);r=[]}}
 else s+=c}ok(!q&&rows.length>=2,'Incomplete CSV. Use one header row and one employee row.');return rows
}
function structuredInput(text,isCSV){
 let d;if(isCSV){let rows=csvRows(text.replace(/^\ufeff/,''));if(rows[0].length===2&&/^(field|key|label)$/i.test(rows[0][0])){ok(rows.slice(1).every(row=>row.length===2)&&new Set(rows.slice(1).map(r=>r[0])).size===rows.length-1,'Duplicate or malformed field rows.');d=Object.fromEntries(rows.slice(1))}else{ok(new Set(rows[0]).size===rows[0].length,'Duplicate CSV headers.');ok(rows.length===2&&rows[0].length===rows[1].length,'Choose one annual record or one monthly row at a time.');d=Object.fromEntries(rows[0].map((k,i)=>[k,rows[1][i]]))}}
 else{d=JSON.parse(text);if(Array.isArray(d)&&d.length===1)d=d[0];ok(d&&typeof d==='object'&&!Array.isArray(d),'Use a single JSON object.');if(d.v&&d.units&&d.flags)return restorePersonal(d)}
 let out={},notes=[];const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 for(let [key,v] of Object.entries(d)){
 if(v==null||v===''||typeof v==='object')continue;
 let k=ids.find(k=>[norm(k),norm(fields[k])].includes(norm(key)))||nums.find(k=>new RegExp('^(?:'+aliases[k]+')$','i').test(key.replaceAll('_',' ')));
 if(!k)continue;ok(out[k]===undefined,'Duplicate column for '+fields[k]);out[k]=nums.includes(k)?readAmt(v):clean(String(v),80)
 }
 return {out,notes}
}
function restorePersonal(d){
 const b=newBook();
 for(let k of ids){if(d.v[k]==null||d.v[k]==='')continue;b.v[k]=nums.includes(k)?readAmt(d.v[k]):clean(String(d.v[k]),80);b.origin[k]='restored';b.units[k]=!!d.units[k]&&moneyFields.includes(k)}
 for(let k of ['gov','daOK','inc','senior','seniorFamily','agg','monthly'])b[k]=!!d[k];
 for(let k of ['age','city','pfType'])if([0,1,2].includes(d[k]))b[k]=d[k];
 for(let k of Object.keys(flags))b.flags[k]=!!d.flags[k];
 b.shift=Number.isSafeInteger(d.shift)&&d.shift>=0?d.shift:0;b.state=['MP','Other','None'].includes(d.state)?d.state:'MP';b.mode=d.mode==='old'?'old':'new';b.imported=true;b.source='JSON';b.notes=['Review restored inputs before relying on the calculation.'];return {restored:b,out:b.v,notes:b.notes}
}
let pdfLib,pdfSource='',pdfLoading=null;
function pdfEngine(){
 if(pdfLib)return Promise.resolve(pdfLib);
 if(!pdfLoading)pdfLoading=loadPDFEngine().catch(error=>{pdfLoading=null;throw error});
 return pdfLoading;
}
async function loadPDFEngine(){
 const names=["pdf","pdf.worker"],hashes=["2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685","51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1"];
 const embedded=location.protocol==='file:'&&Boolean($('bundle-pdf'));
 async function get(i){
  const label=names[i];
  let bytes;
  if(embedded){
   const gz=Uint8Array.from(atob($('bundle-'+label).textContent.trim()),c=>c.charCodeAt(0));
   bytes=await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }else{
   ok(location.protocol!=='file:','This is the web build. Open PayFlow online, or use the standalone offline HTML for PDF text extraction.');
   const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),15000);
   try{
    const response=await fetch('/pdf-assets/v5.6.205/'+label+'.min.mjs',{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:abort.signal});
    if(!response.ok)throw Error('Unavailable');
    bytes=await response.arrayBuffer();
   }catch{throw Error('The PDF reader could not load. Check your connection and retry. Payroll and manual entry still work.')}
   finally{clearTimeout(timeout)}
  }
  const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  ok(id===hashes[i],'PDF reader integrity check failed. Refresh and retry.');
  return bytes;
 }
 const [appBytes,workerBytes]=await Promise.all([get(0),get(1)]);
 const app=URL.createObjectURL(new Blob([appBytes],{type:'text/javascript'})),worker=URL.createObjectURL(new Blob([workerBytes],{type:'text/javascript'}));
 try{
  const lib=await import(app);lib.GlobalWorkerOptions.workerSrc=worker;pdfLib=lib;pdfSource=embedded?'embedded PDF.js':'verified local PDF.js';return lib;
 }catch{URL.revokeObjectURL(worker);throw Error('The PDF reader could not start. Refresh and try again.')}
 finally{URL.revokeObjectURL(app)}
}
let ocrRuntime=null,forceScan=false;
const ocrDependencies=[["/ocr-assets/v1/tesseract.min.js","10fff78484067759c43028a02a72d76d0b90eb17302bb23b58a9ec5410bc928b",62961],["/ocr-assets/v1/worker.min.js","38645599043239c0eb6db08a6504a92dcdc292200535f3e9339cd77c4443b842",111162],["/ocr-assets/v1/tesseract-core-lstm.wasm.js","775a35df6f2ae100e02609443e6bd5cafcd07983dd6175454ca4a432a7730687",3954181],["/ocr-assets/v1/eng.traineddata.gz","45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91",2952873],["/ocr-assets/v1/hin.traineddata.gz","f3b6a0d320df38d886178cdd727b90dbf9df3db053adb32bd9cf73f0463cda07",1389692]];
const ocrRoute='https://payflow-ocr.invalid';
async function checkedOCRAssets(progress){
 if(ocrRuntime)return ocrRuntime;
 const load=async()=> {
  ok(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1','Open PayFlow online to use scanned PDF OCR.');
  let received=0,last=-1,total=ocrDependencies.reduce((sum,row)=>sum+row[2],0);
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),35000);
  const files=await Promise.all(ocrDependencies.map(async ([url,expected,expectedSize])=>{
   const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'force-cache',signal:abort.signal});
   if(!res.ok)throw Error('OCR engine could not load.');
   const stream=res.body.getReader(),body=new Uint8Array(expectedSize);
   let at=0;
   for(;;){
    const {done,value}=await stream.read();if(done)break;
    if(at+value.length>expectedSize)throw Error('OCR engine integrity check failed.');
    body.set(value,at);at+=value.length;received+=value.length;
    const pct=Math.floor(100*received/total);if(pct>last){last=pct;progress('Preparing OCR engine · '+pct+'%')}
   }
   if(at!==expectedSize)throw Error('OCR engine integrity check failed.');
   const bytes=body.buffer;
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
   if(hash!==expected)throw Error('OCR engine integrity check failed.');
   return bytes;
  })).catch(e=>{abort.abort();throw e}).finally(()=>clearTimeout(timer));
  const [client,worker,core,eng,hin]=files;
  const blob=(value,type)=>URL.createObjectURL(new Blob([value],{type}));
  const clientURL=blob(client,'text/javascript');
  const coreURL=blob(core,'text/javascript');
  const models={eng:blob(eng,'application/octet-stream'),hin:blob(hin,'application/octet-stream')};
  const shim=`{const rawImport=self.importScripts.bind(self),rawFetch=self.fetch.bind(self);const base=${JSON.stringify(ocrRoute)};const models=${JSON.stringify(models)};const core=${JSON.stringify(coreURL)};
  self.importScripts=(...urls)=>rawImport(...urls.map(url=>{if(url!==base+'/core.js')throw Error('Unexpected OCR script');return core;}));
  self.fetch=(url,options)=>{const u=String(url);if(u.startsWith('data:application/octet-stream;base64,AGFzbQ')){const wasm=Uint8Array.from(atob(u.slice(u.indexOf(',')+1)),c=>c.charCodeAt(0));return Promise.resolve(new Response(wasm,{headers:{'Content-Type':'application/wasm'}}));}const key=u.match(/^https:\\/\\/payflow-ocr\\.invalid\\/data\\/(eng|hin)\\.traineddata\\.gz$/)?.[1];if(!key)throw Error('Unexpected OCR network request');return rawFetch(models[key],options);};}
  `;
  const workerURL=URL.createObjectURL(new Blob([shim,worker],{type:'text/javascript'}));
  try{
   await new Promise((yes,no)=>{const tag=document.createElement('script');tag.src=clientURL;tag.onload=()=>{tag.remove();yes()};tag.onerror=()=>{tag.remove();no(Error('OCR script failed to start.'))};document.head.append(tag)});
   if(!window.Tesseract?.createWorker)throw Error('OCR engine not available.');
   return {workerURL};
  }catch(e){[workerURL,coreURL,...Object.values(models)].forEach(URL.revokeObjectURL);throw e}
  finally{URL.revokeObjectURL(clientURL)}
 };
 ocrRuntime=load().catch(e=>{ocrRuntime=null;throw e});return ocrRuntime;
}
function ocrBounded(promise,ms){
 let id;return Promise.race([promise,new Promise((_,no)=>{id=setTimeout(()=>no(Error('OCR timed out. Try fewer pages.')),ms)})]).finally(()=>clearTimeout(id));
}
async function launchOCR(progress){
 progress('Preparing OCR engine · 0%');
 const {workerURL}=await checkedOCRAssets(progress);
 progress('Starting local OCR…');
 const start=window.Tesseract.createWorker('eng+hin',1,{workerPath:workerURL,workerBlobURL:false,corePath:ocrRoute+'/core.js',langPath:ocrRoute+'/data',cacheMethod:'none',logger:msg=>{if(msg.status==='recognizing text')progress('OCR recognition · '+Math.round(msg.progress*100)+'%')}});
 try{return await ocrBounded(start,65000)}
 catch(e){start.then(w=>w.terminate(),()=>{});throw e}
}
async function pageOCR(page,worker){
 const first=page.getViewport({scale:1});
 const scale=Math.min(2.8,Math.sqrt(3200000/(first.width*first.height)));
 const viewport=page.getViewport({scale});
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 try{
  await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport,background:'#fff'}).promise;
  return await ocrBounded(worker.recognize(canvas),55000);
 }finally{canvas.width=canvas.height=1}
}
const OCR_PAGE_CAP=32;

async function pdfRead(file,progress,scanAll=false){
 let lib=await pdfEngine(),task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,enableXfa:false,useWorkerFetch:false,stopAtErrors:false});
 task.onPassword=(fn,why)=>{const p=prompt(why===2?'Incorrect password. Try again or cancel.':'Encrypted PDF. Enter the password for local use only.');if(p===null)task.destroy();else fn(p)};
 let pageTexts=[],doc,worker,ocrUnavailable=false,scanned=0,ocrPages=0;const ocrNotes=[];
 try{
 doc=await task.promise;ok(doc.numPages<=600,'Split PDFs longer than 600 pages.');let lines=[],size=0;
 for(let i=1;i<=doc.numPages;i++){
 let startLine=lines.length;progress('Reading page '+i+' of '+doc.numPages);
 let page=await doc.getPage(i),data=await page.getTextContent(),row=[],last,before=size;
 for(let it of data.items){if(!it.str&&!it.hasEOL)continue;let y=it.transform?.[5];if(last!==undefined&&Math.abs(y-last)>3){lines.push(row.join(' '));row=[]}if(it.str)row.push(it.str);last=y;if(it.hasEOL){lines.push(row.join(' '));row=[];last=undefined}size+=it.str?.length||0;ok(size<6000000,'Too much text. Split the statement.')}
 if(row.length)lines.push(row.join(' '));
 const pageTextSize=size-before;
 if(scanAll||pageTextSize<100){
  const op=await page.getOperatorList();
  const raster=[lib.OPS.paintImageXObject,lib.OPS.paintInlineImageXObject,lib.OPS.paintImageXObjectRepeat,lib.OPS.paintImageMaskXObject,lib.OPS.paintImageMaskXObjectGroup].filter(Number.isInteger);
  if(scanAll||op.fnArray.some(x=>raster.includes(x))||pageTextSize===0){
   scanned++;
   if(scanned>OCR_PAGE_CAP)ocrNotes.push('Page '+i+': OCR limit reached. Split the PDF to scan more pages.');
   else if(ocrUnavailable)ocrNotes.push('Page '+i+': OCR engine unavailable. Check this page manually.');
   else try{
    if(!worker)worker=await launchOCR(progress);
    progress('Running local OCR on page '+i+' of '+doc.numPages);
    const {data:result}=await pageOCR(page,worker);
    if(result.confidence>=72&&result.text.trim()){
     const clean=result.text.normalize('NFKC').replace(/[०-९]/g,x=>String('०१२३४५६७८९'.indexOf(x)));
     size+=clean.length;ok(size<6000000,'Too much text. Split the statement.');lines.push(clean);ocrPages++;
     ocrNotes.push('Page '+i+': OCR read locally. Verify all amounts against the scan.');
    }else ocrNotes.push('Page '+i+': OCR confidence too low. No OCR values filled; review this page manually.');
   }catch(e){ocrUnavailable=true;const reason=e.name==='AbortError'?'OCR setup timed out. Try the PDF again.':e.message==='OCR engine integrity check failed.'?'OCR files failed verification. Refresh and retry.':e.message==='Open PayFlow online to use scanned PDF OCR.'?e.message:'OCR could not start or read this page. Retry, or check it manually.';ocrNotes.push('Page '+i+': '+reason)}
  }
 }
 pageTexts.push(lines.slice(startLine).join('\n'));page.cleanup()
 }return {pageTexts,text:lines.join('\n'),ocrNotes,ocrPages}
 }finally{if(worker)await worker.terminate().catch(()=>{});await task.destroy().catch(()=>{})}
}
function sourceYear(y){
 const value=String(y??'').normalize('NFKC').replace(/[०-९]/g,n=>String('०१२३४५६७८९'.indexOf(n)));
 const span=value.match(/\b(20\d{2})\s*[-–/]\s*(\d{4}|\d{2})(?!\d)/);
 if(!span)return -1;
 const start=Number(span[1]),end=span[2].length===2?Math.floor(start/100)*100+Number(span[2]):Number(span[2]);
 if(end!==start+1)return -1;
 const kind=value.slice(0,span.index);
 if(!/(?:assessment|financial|tax|\b(?:A|F|T)\.?\s*Y\.?|आकलन|निर्धारण|वित्त|कर)/i.test(kind))return -1;
 const sy=start-(/assessment|\bA\.?\s*Y\.?|आकलन|निर्धारण/i.test(kind)?1:0);
 return sy===2025?0:sy===2026?1:2
}
const uiMessage=(en,hi)=>interfaceLanguage==='hi'?hi:en;

const artwork=`<svg class="art" viewBox="0 0 160 158" aria-hidden="true"><defs><linearGradient id="paperfront" x2=".7" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#bfd8ff"/></linearGradient><linearGradient id="lens" y2="1" x2=".5"><stop stop-color="#a2fff1"/><stop offset="1" stop-color="#56bdd9"/></linearGradient></defs><rect x="23" y="29" width="82" height="106" rx="12" transform="rotate(-15 62 77)" fill="#a1bbff" stroke="#dfe6ff"/><g transform="rotate(8 83 74)"><path d="M53 14 H102 L127 39V117 Q127 129 115 129 H53Q41 129 41 117 V26Q41 14 53 14" fill="url(#paperfront)" stroke="white" stroke-width="1.5"/><path d="M102 14 V31Q102 39 110 39 H127" fill="#879eec"/><g stroke="#829bdc" stroke-linecap="round" stroke-width="6"><path d="M58 56H104M58 72H89M58 88H102M58 104H84"/></g><path d="M57 33H79" stroke="#4561c4" stroke-width="7" stroke-linecap="round"/></g><circle cx="114" cy="111" r="31" fill="url(#lens)" stroke="#c6fafa" stroke-width="2"/><path d="M101 110L111 120L128 102" fill="none" stroke="#135676" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const wrap=(s,c='')=>`<section class="glass pad ${c}">${s}</section>`;
const pill=(i,s)=>`<span class="level l${i}">${s}</span>`;
const toggles=(arr,i,fn)=>`<div class="shelf">${arr.map((s,j)=>btn(s,fn+'('+j+')',j===i?'on':'')).join('')}</div>`;
const fieldSelect=(id,label,list,v)=>`<label>${label}<select id="pref-${id}" onchange="pref('${id}',+this.value)">${options(list,v)}</select></label>`;
const checkbox=(id,l,v,flag=false)=>`<label><input type="checkbox" onchange="pref('${id}',this.checked,${flag})" ${v?'checked':''}>${l}</label>`;
function touch(unreview=true){revision++;drafts={};if(unreview){book().creditsOK=false;book().confirmed=false;book().done={}}scheduleVault()}
function pref(k,v,flag=false){checkpoint('Updated '+k);if(flag)book().flags[k]=v;else book()[k]=v;touch(k!=='remaining');draw()}
function yearGo(i){yr=i;activeDoc=0;sourceFocus='';importStatus='';draw()}
function taxGo(i){section=i;draw();window.scrollTo(0,0)}
function toggleDoc(i){docmode=i;draw()}
function switchMode(t){inTax=t;document.body.classList.toggle('personal',t);document.body.classList.remove('invalidprint');$('print').innerHTML='';if(t)draw();else render();window.scrollTo(0,0)}
function themeNow(){let next=document.documentElement.dataset.theme==='light'?'dark':'light';$('theme').value=next;appearance();draw()}
function maskValue(s,k){
 if(!masked||!s)return s;
 if(k==='pan'||k==='tan')return s.length===10?s.slice(0,5)+'****'+s.slice(-1):'**********';
 if(k==='account')return s.length>5?'•••• '+s.slice(-4):'••••';
 return s
}
function modeName(b,k){
 if(!has(b,k))return ['#ef9828',b.imported?'Not detected in '+(b.source||'file')+' · Add manually':required.includes(k)?'Required · Enter amount':'Optional · Blank'];
 let source=b.origin[k];return source==='manual'?['#4883ef','Manually edited']:['#1cad81',source==='restored'?'Restored · review':source?'Auto-detected from '+source:'Example']
}
function fieldStatus(b,k){let [color,s]=modeName(b,k),i=yearDocs(b).findIndex(d=>b.links?.[k]?.includes(d.hash));return `${i>=0?btn('Source',"chooseDoc("+i+",'"+k+"')",'flat'):''}<i style="--dot:${color}"></i>${esc(s)}${b.units[k]&&has(b,k)?' · '+rs(valN(b,k))+'/yr':''}`}
function inputRow(b,k){
 const priv=['pan','tan','account'].includes(k)&&masked;
 return `<div class="field ${nums.includes(k)?'pfMoney':''}"><label for="v-${k}">${esc(fields[k])}${required.includes(k)?' *':''}</label><div class="row"><input autocomplete="off" spellcheck="false" id="v-${k}" maxlength="${nums.includes(k)?18:80}" inputmode="${nums.includes(k)?'decimal':'text'}" value="${esc(maskValue(b.v[k]??'',k))}" placeholder="${nums.includes(k)?'Enter amount':'Enter value'}" oninput="changeVal('${k}',this)" ${priv?'onfocus="privateEdit(this,\''+k+'\')" onblur="privateBlur(this,\''+k+'\')"':''}>${moneyFields.includes(k)?`<select aria-label="${esc(fields[k])} period" onchange="changeUnit('${k}',this.value==='M')"><option value="A">Annual</option><option value="M" ${b.units[k]?'selected':''}>Monthly</option></select>`:''}</div><span class="origin" id="origin-${k}">${fieldStatus(b,k)}</span></div>`
}
function privateEdit(el,k){el.type='password';el.value=book().v[k]||'';el.select()}
function privateBlur(el,k){el.value=maskValue(book().v[k]||'',k);el.type='text'}
function changeUnit(k,m){checkpoint('Period · '+fields[k]);book().units[k]=m;touch();refreshField(k)}
function setUnits(i){let b=book();if(moneyFields.some(k=>has(b,k)&&!!b.units[k]!==!!i)&&!confirm('Reinterpret the displayed recurring amounts as '+(i?'monthly × 12':'annual')+'? This changes their annual totals.'))return;
 checkpoint('Changed entry period');b.monthly=!!i;for(let k of moneyFields)b.units[k]=!!i;touch();draw()}
function changeVal(k,el){
 if(!el.dataset.changed){checkpoint('Edited '+fields[k]);el.dataset.changed='1';el.addEventListener('blur',()=>delete el.dataset.changed,{once:true})}let b=book(),raw=el.value.trim();if(['pan','tan'].includes(k))raw=raw.toUpperCase();
 try{if(!raw)delete b.v[k];else b.v[k]=nums.includes(k)?readAmt(raw):clean(raw,80);el.setCustomValidity('')}
 catch(e){el.setCustomValidity(e.message);el.reportValidity();el.onblur=()=>{el.value=b.v[k]??'';el.setCustomValidity('');if(masked&&['pan','tan','account'].includes(k))privateBlur(el,k)};return}
 b.origin[k]='manual';if(b.links)delete b.links[k];touch();refreshField(k)
}
function refreshField(k){let b=book();$('origin-'+k).innerHTML=fieldStatus(b,k);$('guide').innerHTML=missingCard(b);$('fast').innerHTML=quick(b);$('liveBox').innerHTML=summaryPF(b);$('checked').checked=false;$('ptcalc').innerHTML=ptInfo(b);$('filename').textContent=statusOf(b)}
function focusField(k){if(section!==0)taxGo(0);stepTo(groups.findIndex(g=>k in g[1])||1);const el=$('v-'+k);if(el){el.scrollIntoView({block:'center'});el.focus({preventScroll:true})}}
function missingCard(b){
 const missing=ids.filter(k=>!has(b,k)),critical=missing.filter(k=>required.includes(k));
 if(!b.imported)return '';
 return wrap(`<h3>${missing.length?missing.length+' empty fields':'All fields populated'} · ${critical.length} required fields missing</h3><p class="note">Check the extracted amounts before using them. Select an empty field below to fill it. Rent matters if you are claiming HRA; savings and FD interest may affect either regime.</p>${b.notes.map(s=>'<p class="note">'+esc(s)+'</p>').join('')}<div class="taglist">${missing.map(k=>btn(esc(fields[k])+(required.includes(k)?' *':''),"focusField('"+k+"')")).join('')}</div>`,'warnbox')
}
let pfStep=1;
const stageNames=['Profile & Settings','Income & Salary','Interest & Housing','Deductions (80C / 80D)','Cross-checks & Review'];
function stepTo(i){pfStep=i;draw();const tabs=document.querySelector('#personal .pfTabs');if(tabs&&tabs.getBoundingClientRect().top<0)tabs.scrollIntoView({block:'start'})}
function summaryPF(b){
 const {win,tie}=pair(b,yr);
 return `<h3>Live Tax Summary</h3>${[['Gross Salary',win.salary],['Total Deductions',win.reduction],['Taxable Income',win.t],['Estimated Tax Due',win.total]].map(([label,val])=>`<div class="pfStat"><span>${label}</span><strong>${rs(val)}</strong></div>`).join('')}<span class="pfBadge">${ready(b)?tie?'Equal tax in both regimes':'Optimal Regime: '+labelReg(win):'Default: New Regime'}</span><div class="pfGo">${pfStep<4?btn('Save & Continue to '+['Salary','Housing','Deductions','Review'][pfStep]+' →','stepTo('+(pfStep+1)+')','primary'):btn('Compare regimes →','taxGo(2)','primary')}${btn('Review filing flags','taxGo(1)','flat')}</div>`
}
function quick(b){
 const {win,n,o,tie,saving}=pair(b,yr);
 return `<h3>Tax Regime Comparison</h3>${[n,o].map(r=>`<div class="pfStat"><span>${r.old?'Old Regime':'New Regime (Default)'}: <strong>${rs(r.total)}</strong></span>${!tie&&ready(b)&&win.old===r.old?'<span class="pfBadge">Recommended (Lower Tax)</span>':''}</div><div class="pfTrack"><div style="width:${100*r.total/Math.max(n.total,o.total,1)}%"></div></div>`).join('')}<div class="pfInfo">ⓘ　${ready(b)?(tie?'Equal tax':labelReg(win)+' regime saves '+rs(saving))+' · '+balance(win,b):'Upload a document or enter amounts to calculate tax liability.'}</div>${btn('Compare & Optimize Regimes →','taxGo(2)')}`
}
function clearBook(example){if((Object.keys(book().v).length||yearDocs().length||book().plan||book().govPlan)&&!confirm('Replace entries for '+years[yr]+'?'))return;checkpoint('Replaced year');books[yr]=example?setDemo(yr):newBook();if(!yr&&example){books[0].v.epfer=21600;books[0].v.pf=21600}touch(false);draw()}
function backupBook(){if(!confirm('Export unencrypted worksheet? Keep private.'))return;saveFile('Personal_tax_'+(2025+yr)+'.json',JSON.stringify(restorePersonal(book()).restored),'application/json')}
function usePayroll(){
 let e=current();if(!e)return toast('Select an active employee in Payroll first.');
 if(!confirm('Replace TY 2026–27 with '+e.id+' annual payroll figures? This includes projected months.'))return;
 let d=calculate(e),b=newBook(),p=e.pay.filter(Boolean);
 for(let k of ['basic','da','hra','flex','bonus','pf','pt','er'])b.v[k]=sum(p.map(x=>x[k]));
 Object.assign(b.v,{name:e.name,year:years[1],gross:d.a.cash,tds:sum(d.rows.map(x=>x?.tds||0))+e.credit,epfer:e.pool,cashCuts:sum(p.map(x=>x.esi+x.other+x.nps))});
 b.daOK=e.daOK;b.source='Payroll';b.imported=true;b.notes=['Forecast including earlier pay and fixed or projected TDS. Employer PF includes the reported superannuation pool. Review prior basic, employee NPS and deductions separately.'];for(let k in b.v)b.origin[k]='Payroll';
 yr=1;checkpoint('Payroll projection');books[1]=b;touch();draw()
}
function ptInfo(b){let p=mpPT(compute(b,yr).cash);return b.state==='MP'?`MP estimate · ${rs(p[1])} × 11 + ${rs(p[2])} in March = ${rs(p[0])}. <button type="button" class="flat" onclick="applyPT()">Use estimate</button>`:b.state==='None'?'No PT selected. Enter zero if exempt.':'Enter actual tax paid in your state. Maximum modelled deduction ₹2,500.'}
function applyPT(){checkpoint('Applied PT estimate');let b=book();b.v.pt=mpPT(compute(b,yr).cash)[0];b.units.pt=false;b.origin.pt='manual';touch();draw();focusField('pt')}
function uploadControl(y){return `<input type="file" class="fileinput" id="file-${y}" multiple accept=".pdf,.json,.csv" onchange="batch(this.files,${y},books[${y}].monthly);this.value=''">`}
function selectFile(y){if(busy)return toast('Reading another document.');$('file-'+y).click()}

function personalCSV(){csv('Annual_tax_fields.csv',[['field','value'],...ids.map(k=>[k,''])])}
function testsOpen(){let t=analyticalChecks();modal('CA self-audit · Engine tests','<small>These checks validate calculation examples. They do not certify your return.</small>'+t.map(([s,v])=>'<div class="row between">'+s+pill(v?0:2,v?'Passed':'Failed')+'</div>').join(''),'')}



function breakdown(r,win,tie){
 return wrap(`<div class="row between"><h2>${labelReg(r)} regime</h2>${tie?pill(0,'Equal tax'):r===win?pill(0,'Lower tax'):''}</div>
 <div class="cashBig">${rs(r.total)}</div><small>${balance(r,book())} · Effective rate ${r.etr.toFixed(2)}%</small>
 ${[['Cash gross',r.cash],['Employer NPS included',r.er],['Excess + taxable accretion',r.perk],['HRA exemption · '+r.rate+'% test',r.hra],['Eligible LTA',r.lta],['Standard deduction',r.sd],['Professional tax',r.pt],['Net salary income',r.salaryHead],['Interest & other income',r.other],['Home loan interest',r.loan],['80C incl. EPF',r.c],['80D insurance',r.health],['Personal NPS',r.nps],['Employer NPS · '+r.limit+'% limit',r.employer],['Eligible deposit interest',r.interest],['Taxable income',r.t]].map(([l,v])=>stat(l,v)).join('')}
 <details><summary>Slab tax · ${rs(r.raw)}</summary>${r.slabs.map(s=>stat(rs(s.amount)+' × '+s.rate+'%',s.p/100)).join('')}</details>
 ${stat('Rebate',-r.rebate)+stat('Rebate marginal relief',-r.mr)+stat('Surcharge',r.charge)+stat('Surcharge relief',-r.sr)+stat('Cess · 4%',r.cess)+stat('Rounded annual tax',r.total)+stat('TDS + other credits',r.paid)+stat('Estimated cash after tax',r.net)}`,r===win&&!tie?'winner':'')
}
function npsResult(b,y){
 let {n,room}=pair(b,y);let m=Math.min(room,b.shift),add=m*getMonths(b,y),r=compute(b,y,false,add),save=n.total-r.total;
 return {m,add,r,save,room}
}
function npsPanel(){
 let b=book(),{m,add,r,save,room}=npsResult(b,yr);
 return `<div class="row between"><h3>${rs(m)} / month</h3><small>Maximum modelled shift ${rs(room)}/mo</small></div><div class="two"><div>${stat('New annual contribution',r.er)+stat('Revised taxable income',r.t)+stat('Annual tax after change',r.total)}</div><div>${stat('Tax saved',save)+stat('Retirement increase',add)+stat('Spendable cash change',save-add)}</div></div><p class="note">${!room?'No available allowance or contribution headroom. ':''}This illustration covers ${getMonths(b,yr)} pay periods and keeps basic and eligible DA fixed. Employer approval is required. Recheck remaining pay periods, retirement access and benefits. Do not backdate contributions.</p>`
}
function moveNPS(v){book().shift=+v;touch(false);$('npsResults').innerHTML=npsPanel()}

let frSettingsSection=0;

function frSaveRates(ev){
 ev.preventDefault();guard(()=>{
  db.payrollRates=Object.fromEntries(Object.keys(payrollDefaults).map(k=>[k,payRate($('frRate_'+k).value)]));
  toast('Payroll rates saved. Existing salary figures were not changed.');render()
 })
}
function frFold(title,copy,actions=''){
 return '<details class="frFold"><summary>'+title+'</summary><p>'+copy+'</p>'+(actions?'<div class="row">'+actions+'</div><br>':'')+'</details>';
}
function frRail(){
 return '<section class="frRail" aria-label="Payroll context"><h2>Payroll context</h2><p>'+esc(months[month])+' · '+(month<=db.closed?'Locked figures':'Draft estimates')+'</p><p>'+active().length+' active employees</p><h3>Local workspace</h3><p>Your data stays in this browser. Nothing is uploaded.</p>'+btn('Backup JSON','backup()')+'</section>';
}

function frShownTotals(arr){
 if(!arr.length)return '';
 const rows=arr.map(e=>({r:calculate(e).rows[month],er:e.pay[month].er}));
 const get=f=>rs(sum(rows.map(f)));
 return '<tfoot><tr><td></td><th scope="row">Visible totals</th><td>'+get(x=>x.r.gross)+'</td><td>'+get(x=>x.r.cut+x.r.tds)+'</td><td>'+get(x=>x.r.tds)+'</td><td>'+get(x=>x.r.net)+'</td><td>'+get(x=>x.er)+'</td><td></td></tr></tfoot>';
}
function frTaxDifference(b,o,n){
 const fields=[['Taxable income','ti'],['Income tax','total'],['Standard deduction','sd'],['Eligible HRA','hra'],['80C incl. EPF','c'],['80D insurance','health'],['Personal NPS','nps'],['Employer NPS','employer'],['Professional tax','pt']];
 return '<div class="scroll"><table><thead><tr><th scope="col">Comparison</th><th scope="col">Old regime</th><th scope="col">New regime</th></tr></thead><tbody>'+fields.map(([name,k])=>'<tr><th scope="row">'+name+'</th><td>'+rs(k==='ti'?o.ti/100:o[k])+'</td><td>'+rs(k==='ti'?n.ti/100:n[k])+'</td></tr>').join('')+'</tbody></table></div>';
}


function baseline(){
 if(!ready(books[1])){yr=1;taxGo(0);toast('Enter current salary first.');return}
 if((Object.keys(books[0].v).length||yearDocs(books[0]).length)&&!confirm('Replace previous year with a fictional 90% baseline?'))return;
 let b=structuredClone(books[1]);for(let k of ['docs','links','events','done','plan','govPlan','creditsOK','remaining'])delete b[k];for(let k of nums)if(has(b,k)){b.v[k]=Math.round(valN(b,k)*.9);b.units[k]=false;b.origin[k]='demo'}
 for(let k of ['name','account','pan','tan','reported','standard','reportedTax'])delete b.v[k];
 b.v.year=years[0];b.origin.year='demo';b.source='90% demo';b.monthly=false;b.shift=0;b.imported=false;b.notes=[];b.confirmed=false;books[0]=b;touch(false);draw()
}
const pct=(x,y)=>x?((y-x)/Math.abs(x)*100).toFixed(2)+'%':'—';

function words(n){
 let low='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
 function say(v){if(v<20)return low[v];if(v<100)return tens[Math.floor(v/10)]+(v%10?' '+low[v%10]:'');for(let [unit,word] of [[10000000,'crore'],[100000,'lakh'],[1000,'thousand'],[100,'hundred']])if(v>=unit)return say(Math.floor(v/unit))+' '+word+(v%unit?' '+say(v%unit):'')}
 return 'Rupees '+say(Math.abs(Math.round(n)))+' only'
}
function printContent(){
 const b=book(),{win:r,o,n}=pair(b,yr),{m,add,r:revised,save}=npsResult(b,yr),prior=pair(books[0],0).actual;
 const identity=esc(b.v.name||'Employee')+' · PAN '+esc(maskValue(b.v.pan||'not supplied','pan'))+' · TAN '+esc(maskValue(b.v.tan||'not supplied','tan'));
 const note=`<div class="stamp">PAYFLOW &nbsp; / &nbsp; ${years[yr]} &nbsp; / &nbsp; PERSONAL WORKSHEET</div>`;
 if(docmode)return note+`<h1>Employer NPS restructuring request</h1><p>${identity}</p><div class="block">${esc(statusOf(b))} · New regime · ${yr?'§124(2)':'§80CCD(2)'} · Fixed annual compensation</div>
 <div class="letter"><p>To the HR and Payroll team,</p><p>Please review my eligibility for employer contributions under the National Pension System. Subject to policy and my written approval, I request a prospective shift of ${rs(m)} per eligible month from my special allowance to employer NPS. Please keep basic pay and eligible DA unchanged.</p></div>
 <h2>Prospective proposal</h2>
 ${stat('Eligible basic and DA',n.baseDA)+stat('Existing employer NPS',n.er)+stat('Additional employer NPS · '+getMonths(b,yr)+' months',add)+stat('Revised employer NPS',revised.er)+stat('Remaining annual special allowance',Math.max(0,n.x.flex-add))+stat('Current annual tax',n.total)+stat('Revised annual tax',revised.total)+stat('Estimated annual tax reduction',save)+stat('Annual change in spendable cash',save-add)}
 <div class="block">${words(add)} in additional retirement funding. ${!m?'Select a positive, eligible shift in the optimizer before submission.':''}</div>
 <div class="letter"><p>Please confirm the effective pay period, applicable contribution limits, effect on other benefits and documents required. Recompute projected salary TDS using actual prior deductions and eligible remaining months. Do not adjust past salary retrospectively.</p><p>Regards,<br>${esc(b.v.name||'Employee')}</p></div><p class="signature">Date ____________________ &nbsp;&nbsp; Signature ____________________</p><small>Personal request and planning estimate. No CA attestation or employer approval.</small>`;
 return note+`<h1>ITR-1 computation & filing guide</h1><p>${identity}</p>
 <div class="block">${esc(statusOf(b))} · ${labelReg(r)} regime model · ${balance(r,b)}<br>${issueList(b,yr).some(i=>i.level===2)?'Review critical findings before choosing a return.':'Verify eligibility before filing.'}</div>
 <div class="duo"><div><h2>Salary & other income</h2>${stat('Cash gross',r.cash)+stat('Employer NPS',r.er)+stat('Perquisite & accretion',r.perk)+stat('HRA / LTA exemption',r.hra+r.lta)+stat('Standard deduction',r.sd)+stat('Professional tax',r.pt)+stat('Income from salary',r.salaryHead)+stat('House interest offset',r.loan)+stat('Savings + FD + other',r.other)+stat('80C + personal NPS',r.c+r.nps)+stat('80D + deposit relief',r.health+r.interest)+stat('Employer NPS deduction',r.employer)+stat('Total taxable income',r.t)}</div>
 <div><h2>Tax & credits</h2>${stat('Slab tax',r.raw)+stat('Rebate',r.rebate)+stat('Rebate marginal relief',r.mr)+stat('Surcharge',r.charge)+stat('Surcharge relief',r.sr)+stat('Cess',r.cess)+stat('Total annual tax',r.total)+stat('TDS',r.x.tds)+stat('Other tax paid',r.x.paid)+(risk(b)?'':stat('Net credit (+) / due (−)',r.balance))+stat('Old regime',o.total)+stat('New regime',n.total)+stat('Tax difference',Math.abs(o.total-n.total))}</div></div>
 <div class="block">${risk(b)||balance(r,b)+' · '+words(Math.abs(r.balance))}<br>${yr&&ready(books[0])?'Previous FY · '+labelReg(prior)+' regime · Gross '+rs(prior.cash)+' · Tax '+rs(prior.total)+' · Tax change '+rs(r.total-prior.total):'Period · '+(yr?'Income-tax Act, 2025 · Tax year 2026–27':'Income-tax Act, 1961 · AY 2026–27')}</div>
 <h2>Before submitting at incometax.gov.in</h2>
 <p>1. Check residency, return eligibility, regime election and year. Match employer records with ${yr?'Form 130':'Form 16'}, AIS, Form 26AS and bank interest statements.</p><p>2. Enter gross salary, exemptions, house income and eligible deductions once. Check credits against TAN. Verify bank account ${esc(maskValue(b.v.account||'on the portal','account'))}.</p>
 <p>3. Recheck fees and interest. For any balance use e-Pay Tax for the applicable year and Act. Validate the return, submit, e-verify and retain acknowledgement.</p>
 <small>Personal estimate only · No filing, tax payment or CA certification. Confirm every figure and any special income.</small>`
}
function draftKey(){return yr+'-'+docmode+'-'+masked}
function sheet(){
 let k=draftKey();return `<article class="paper taxpaper" id="editSheet" contenteditable="true" spellcheck="false" aria-label="Editable A4 document">${drafts[k]||printContent()}</article>`
}
function resetSheet(){delete drafts[draftKey()];draw()}

function sizePage(){let e=$('editSheet');if(!e)return;let zoom=Math.min(1,Math.max(.25,($('taxpreview').clientWidth-28)/794));e.style.zoom=zoom;printTax()}

function printNow(){
 if(!ready(book()))return toast('Enter salary figures first.');
 if(outside(book()))return toast('Resolve unsupported income or residency before printing.');
 if(!printTax())return;
 if(!book().confirmed&&!confirm('Figures have not been confirmed. Print as a personal draft?'))return;
 window.print()
}

function sources(){
 return `<details class="glass compact"><summary>Calculation scope & official references</summary><div class="help"><p>Checked 17 December 2026. Ordinary Indian resident salary, interest and eligible self-occupied housing only. PAN and bank masking changes display only. Keep downloads private. Data stays on this device. Download a backup before leaving. No online filing or professional certification.</p>
 <p>FY 2025–26 uses AY 2026–27. TY 2026–27 uses the new Act. In both years confirm residency, supporting documents, employee category, tax credits and form eligibility. Tax after annual rounding may differ from actual assessment.</p>
 <p>${[
 ['Current Act §§16–19, 124, 153, 156, 202, 516','https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf'],
 ['Finance Act 2026','https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1'],
 ['Rules 164 and 279','https://www.incometaxindia.gov.in/documents/20117/13428530/notification-22-2026%2B1.pdf/4fb75298-2d6d-e61d-bf57-1a7195245db3'],
 ['Previous year rates','https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1'],
 ['ITR-1 notification','https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-04/Notification%20No.45_2026.pdf'],
 ['MP professional tax','https://mptax.mp.gov.in/mpvatweb/download/home/MPCTD_Registration_Checklist%26_Rates.pdf'],
 ['EPFO wage ceiling','https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310973'],
 ['Labour Code FAQs','https://www.labour.gov.in/static/uploads/2026/03/a4ccf4c6d97c4f1f36a6d83f8c64213d.pdf']
 ].map(([name,url])=>'<a rel="noopener noreferrer" target="_blank" href="'+url+'">'+name+'</a>').join(' · ')}</p>
 <p>Mozilla PDF.js 5.6.205 · Apache 2.0. Uses verified parser files from this site or the embedded offline copies. Documents stay in your browser. Image-only and sparse scanned pages use local English/Hindi OCR (up to 32 pages per file). The verified OCR engine and language files load from PayFlow itself. Review the original when OCR is unavailable or unclear.</p></div></details>`
}
function draw(){
 if(!inTax)return;
 let b=book(),pass=analyticalChecks().filter(t=>t[1]).length;
 $('personal').innerHTML=`<aside class="glass">${$('pay').querySelector('.brand').outerHTML.replace('id="logo"','id="logoCA"').replace('url(#logo)','url(#logoCA)')}<nav class="nav" aria-label="Tax workspaces">${names.map((n,i)=>(i===1?excelPayrollNav()+btn('Payroll register','openRegister()','pfPayrollLink',6):'')+btn(n,'taxGo('+i+')',i===section?'on':'',[7,3,1,0,2,6,3,1,0,0][i])).join('')}</nav><div class="tail desk-tail"><section class="deskTools" aria-label="Personal CA settings"><span class="cap">Personal CA</span><div class="desk-control-grid"><select aria-label="Professional tax state" onchange="pref('state',this.value)"><option value="MP">MP</option><option value="Other" ${b.state==='Other'?'selected':''}>Other state · manual</option><option value="None" ${b.state==='None'?'selected':''}>PT exempt</option></select>
 </div></section><small class="privacy-note">Your data stays in this browser. Nothing is uploaded. Download a backup before closing.</small><small class="filing-language">ITR-1 and A4 documents keep their English filing labels.</small></div></aside>
 <main class="stack studioMain">
 <header class="pfHeader"><div><div class="trail">PayFlow　/　${section===9?'Home':'Personal CA　/　'+names[section]}</div><div class="row"><h1>${heads[section]}</h1><select aria-label="Year" onchange="yearGo(+this.value)">${years.map((n,i)=>`<option value="${i}" ${yr===i?'selected':''}>${n}</option>`).join('')}</select>${btn('CA Self-Audit: '+pass+'/8 '+(pass===8?'Verified ✓':'passed'),'testsOpen()',pass===8?'pfBadge':'bad')}</div></div><div class="row">${deskBar()}${classicHeaderButton()}</div></header>
  <div class="labels"><span class="chip">${yr?'Tax year 2026–27':'AY 2026–27'}</span><span id="filename">${statusOf(b)}</span><span>·</span><span>${vault?'Saved on device':'Private session'}</span></div>
 ${[editor,diagnostics,optimizer,yoy,studioCA,evidence,filing,finance,govPay,dashboard][section]()}${section===2?opportunities(b):''}${sources()}</main>`;
 const drop=$('drop');if(drop){const tabs=document.querySelector('#personal .pfTabs'),active=tabs.querySelector('.selected');tabs.scrollLeft=active.getBoundingClientRect().left-tabs.getBoundingClientRect().left-(tabs.clientWidth-active.offsetWidth)/2;drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};drop.ondragleave=()=>drop.classList.remove('over');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');batch(e.dataTransfer.files,yr,b.monthly)}}
 markView();if(section===4)wireSheet();else{$('print').innerHTML='';document.body.classList.remove('invalidprint')}
}
const HI={"Download register template":"रजिस्टर टेम्पलेट डाउनलोड करें","Import register template (.xlsx)":"रजिस्टर टेम्पलेट आयात करें (.xlsx)","Export register · Excel":"रजिस्टर Excel में सहेजें","Excel Payroll":"एक्सेल वेतन प्रबंधन","Import Excel, edit month and figures, export HTML or A4":"Excel आयात करें, माह और राशियाँ संपादित करें, HTML या A4 में सहेजें","Save backup to keep changes":"बदलाव सुरक्षित रखने के लिए बैकअप लें","Excel Payroll (opens in a new tab)":"एक्सेल वेतन प्रबंधन (नए टैब में खुलेगा)","Dashboard":"डैशबोर्ड","Income, deductions and regime comparison":"आय, कटौतियाँ और कर व्यवस्था की तुलना","Import a slip or enter monthly figures":"पर्ची जोड़ें या महीने की राशि भरें","Employees, monthly pay and deductions":"कर्मचारी, मासिक वेतन और कटौतियाँ","Pay levels, cells and projections":"वेतन स्तर, सेल और अनुमान","Tax worksheets and salary statements":"कर गणना और वेतन विवरण","Rates and payroll preferences":"दरें और पेरोल सेटिंग्स","MP 7th Pay Matrix":"म.प्र. सातवाँ वेतन मैट्रिक्स","Selected matrix cell":"चुनी गई वेतन कोष्ठिका","Find cells":"कोष्ठिकाएँ खोजें","Show full matrix":"पूरा मैट्रिक्स दिखाएँ","Source matrix":"मूल वेतन मैट्रिक्स","Apply to Payroll":"पेरोल में लगाएँ","Apply to Salary Slip":"वेतन पर्ची में लगाएँ","Next same-level cell":"इसी स्तर की अगली कोष्ठिका","Actual vs approved and next increment":"वास्तविक बनाम स्वीकृत वेतन और अगली वेतनवृद्धि","Compare and project":"तुलना और अनुमान","Month-wise arrears scenario":"माहवार एरियर अनुमान","Compare arrears months":"एरियर की माहवार तुलना","No active employees":"कोई सक्रिय कर्मचारी नहीं है","Select another month or add an employee in Payroll.":"दूसरा महीना चुनें या पेरोल में कर्मचारी जोड़ें।","Open payroll":"पेरोल खोलें","Import & Auto-Fill":"आयात और स्वतः भरना","Employee & Month Details":"कर्मचारी और माह का विवरण","Live Pay Slip Preview":"वेतन पर्ची का पूर्वावलोकन","Record Verified Month":"सत्यापित माह दर्ज करें","Reset Form":"फ़ॉर्म साफ़ करें","Drop PDF or Scanned Slip here":"PDF या स्कैन की हुई पर्ची यहाँ डालें","Save as PDF":"PDF में सहेजें","Print Slip":"पर्ची प्रिंट करें","Generate & Save Slip →":"पर्ची बनाकर सहेजें →","Other deductions":"अन्य कटौतियाँ","Earnings & Allowances":"आय और भत्ते","Monthly TDS & recorded slips":"मासिक TDS और दर्ज पर्चियाँ","Statement Editor":"स्टेटमेंट संपादक","Tax Regime Comparison":"कर व्यवस्थाओं की तुलना","Live Tax Summary":"कर का सारांश","Income & Salary Components":"आय और वेतन के घटक","Identity & Employer Details":"पहचान और नियोक्ता का विवरण","Choose Files":"फ़ाइलें चुनें","＋  Choose Files":"＋ फ़ाइलें चुनें","Gross Salary":"सकल वेतन","Taxable Income":"कर योग्य आय","Total Deductions":"कुल कटौतियाँ","Estimated Tax Due":"अनुमानित देय कर","Enter amount":"राशि दर्ज करें","Load sample":"उदाहरण देखें","Compare & Optimize Regimes →":"कर व्यवस्थाओं की तुलना करें →","Default: New Regime":"डिफ़ॉल्ट: नई व्यवस्था","Upload a document or enter amounts to calculate tax liability.":"कर गणना के लिए दस्तावेज़ चुनें या राशि दर्ज करें।","✓ Auto-Fill Active":"✓ स्वतः भरना चालू","Review imported fields":"आयात किए गए फ़ील्ड जाँचें","Select employee and month":"कर्मचारी और माह चुनें","Select one slip":"एक पर्ची चुनें","PDF / scanned image / Excel / CSV":"PDF / स्कैन की गई इमेज / Excel / CSV","Fill empty fields":"खाली फ़ील्ड भरें","Payroll Settings":"वेतन सेटिंग","India Payroll":"भारत पेरोल","Details":"विवरण","Payroll context":"वेतन संदर्भ","Visible totals":"दिख रही पंक्तियों का योग","Employee State Insurance":"कर्मचारी राज्य बीमा (ESI)","Labour Welfare Fund":"श्रम कल्याण निधि","Employee Provident Fund / GPF":"कर्मचारी भविष्य निधि / GPF","National Pension System":"राष्ट्रीय पेंशन प्रणाली (NPS)","Salary TDS":"वेतन TDS","Save payroll rates":"वेतन दरें सहेजें","Detailed tax breakdown":"कर गणना का विवरण","Tax summary":"कर सारांश","Annual gross":"वार्षिक सकल वेतन","Annual cash gross":"वार्षिक नकद सकल वेतन","Financial year":"वित्तीय वर्ष","Not entered":"नहीं भरा गया","Export all active · Excel":"सभी सक्रिय कर्मचारियों का Excel","Payroll rates":"वेतन दरें","Gross earnings":"सकल वेतन","Monthly Salary Register":"मासिक वेतन रजिस्टर","Total Deduction":"कुल कटौती","Net Salary":"शुद्ध वेतन","Excel template":"Excel टेम्पलेट","Excel import":"Excel आयात","Export register Excel":"रजिस्टर Excel में डाउनलोड करें","All salary slips · PDF":"सभी वेतन पर्चियाँ · PDF","Calculate from Basic Pay":"Basic Pay से गणना करें","NPS applicable":"NPS लागू है","Backtest":"पुराने महीनों की जाँच","History":"वेतन इतिहास","Calculate all":"सभी का वेतन निकालें","Save on this device":"इस डिवाइस पर सहेजें","Resume saved draft":"सहेजा हुआ ड्राफ़्ट खोलें","Device save settings":"डिवाइस पर सेव करने की सेटिंग","Documents":"दस्तावेज़","Diagnostics":"अनुपालन जाँच","Optimizer":"कर बचत तुलना","Year on year":"वर्ष-दर-वर्ष","Print Studio":"प्रिंट स्टूडियो","Personal Tax Auditor":"व्यक्तिगत कर जाँच","Compliance review":"अनुपालन समीक्षा","Old vs. new regime":"पुरानी और नई कर व्यवस्था","Year-on-year comparison":"वर्ष-दर-वर्ष तुलना","A4 Print Studio":"A4 प्रिंट स्टूडियो","Personal CA":"व्यक्तिगत कर केंद्र","Drop your statement here":"अपना दस्तावेज़ यहाँ छोड़ें","ITR-1 or acknowledgement, Form 16 / 130, salary slip, CSV or JSON. Up to 50 MB.":"ITR-1 या उसकी पावती, फ़ॉर्म 16 / 130, वेतन पर्ची, CSV या JSON। अधिकतम 50 MB।","Choose file":"फ़ाइल चुनें","Local parsing · Automatic OCR on image-only pages":"दस्तावेज़ इसी डिवाइस पर पढ़े जाते हैं। स्कैन किए हुए पन्नों पर स्वतः OCR।","OCR all PDF pages on import":"जोड़ते समय PDF के सभी पन्नों पर OCR चलाएँ","Load example":"उदाहरण खोलें","From payroll":"पेरोल से भरें","Reset year":"इस वर्ष की प्रविष्टियाँ मिटाएँ","CSV template":"CSV प्रारूप","Save JSON":"JSON सहेजें","Statement editor":"वेतन और कर विवरण","Annual":"वार्षिक","Monthly":"मासिक","Monthly × 12":"मासिक × 12","Age at year-end":"वर्ष के अंत में आयु","Under 60":"60 वर्ष से कम","60 to 79":"60 से 79 वर्ष","80 or older":"80 वर्ष या अधिक","Rented home location":"किराये के मकान का शहर","Other city · 40%":"अन्य शहर · 40%","Statement regime":"विवरण में चुनी कर व्यवस्था","New · default":"नई · डिफ़ॉल्ट","Old":"पुरानी","New":"नई","EPF basis":"EPF गणना का आधार","Unknown / not applicable":"अज्ञात / लागू नहीं","Capped at 12% · steady wages":"12% की सीमा · स्थिर वेतन","Higher or variable contribution":"अधिक या बदलता अंशदान","Central or state government":"केंद्र या राज्य सरकार","DA qualifies for HRA and NPS":"DA, HRA और NPS की गणना में शामिल है","Gross already includes employer NPS":"सकल वेतन में नियोक्ता का NPS अंशदान पहले से शामिल है","80C amount already includes EPF":"80C की राशि में EPF पहले से शामिल है","Senior parent(s)":"वरिष्ठ नागरिक माता-पिता","Senior member in family policy":"पारिवारिक बीमा में वरिष्ठ सदस्य","I checked the amounts, periods and blank fields.":"मैंने राशियाँ, उनकी अवधि और खाली फ़ील्ड जाँच लिए हैं।","Review filing flags":"रिटर्न भरने से पहले जाँचें","Compare regimes →":"कर व्यवस्थाओं की तुलना करें →","ITR-1 screening":"ITR-1 पात्रता की प्रारंभिक जाँच","TDS reconciliation":"TDS का मिलान","Enter earnings to reconcile":"मिलान के लिए आय भरें","Review findings":"जाँच के नतीजे","Check":"जाँचें","Warning":"सावधानी","Critical":"गंभीर","Opportunity":"सुधार का अवसर","No additional findings.":"जाँच में कोई अतिरिक्त मुद्दा नहीं मिला।","Local processing":"इसी डिवाइस पर गणना","Session only · Save before closing":"इसी सत्र तक · बंद करने से पहले सहेजें","Professional tax state":"व्यावसायिक कर का राज्य","Madhya Pradesh":"मध्य प्रदेश","Other state · manual":"अन्य राज्य · राशि खुद भरें","PT exempt":"व्यावसायिक कर से छूट","PAN masked":"PAN छिपा है","Mask details":"निजी विवरण छिपाएँ","Light mode":"हल्का मोड","Dark mode":"गहरा मोड","Private session":"निजी सत्र","Passed":"पास","Failed":"विफल","Identity & statement":"पहचान और दस्तावेज़","Salary components":"वेतन के घटक","Interest & housing":"ब्याज और आवास","Deductions & contributions":"कटौतियाँ और अंशदान","Statement cross-checks":"दस्तावेज़ से मिलान","Employee name":"कर्मचारी का नाम","Employer TAN":"नियोक्ता का TAN","Bank account":"बैंक खाता","FY / AY / tax year":"वित्त वर्ष / आकलन वर्ष / कर वर्ष","Basic salary":"मूल वेतन","Dearness allowance":"महँगाई भत्ता (DA)","HRA received":"प्राप्त मकान किराया भत्ता (HRA)","LTA received":"प्राप्त अवकाश यात्रा भत्ता (LTA)","Special / other allowances":"विशेष या अन्य भत्ते","Bonus & other taxable pay":"बोनस और अन्य कर योग्य वेतन","Gross salary":"सकल वेतन","Employer NPS":"नियोक्ता का NPS अंशदान","Employer recognised PF":"मान्यता प्राप्त PF में नियोक्ता का अंशदान","Employer superannuation":"सेवानिवृत्ति निधि में नियोक्ता का अंशदान","Taxable accretion on prior excess":"पहले के अतिरिक्त अंशदान पर कर योग्य वृद्धि","Savings interest":"बचत खाते का ब्याज","Fixed deposit interest":"Fixed Deposit का ब्याज","Other ordinary income":"अन्य सामान्य आय","Actual rent paid":"वास्तव में दिया गया किराया","Eligible self-occupied interest":"स्वयं के उपयोग वाले घर के ऋण पर पात्र ब्याज","Eligible LTA expense":"LTA के लिए पात्र खर्च","Employee EPF":"कर्मचारी का EPF अंशदान","Professional tax paid":"भुगतान किया गया व्यावसायिक कर","80C investments excluding EPF":"EPF छोड़कर 80C वाले निवेश","Personal NPS · 80CCD(1B)":"व्यक्तिगत NPS · 80CCD(1B)","80D · self & family":"80D · स्वयं और परिवार","80D · parents":"80D · माता-पिता","Other payslip deductions":"वेतन पर्ची की अन्य कटौतियाँ","Reported standard deduction":"दस्तावेज़ में दी गई मानक कटौती","Reported taxable income":"दस्तावेज़ में दी गई कर योग्य आय","Reported annual tax incl. cess":"दस्तावेज़ में दिया गया वार्षिक कर, उपकर सहित","Total TDS deducted":"कुल कटा TDS","Advance / other paid tax":"अग्रिम कर / अन्य चुकाया गया कर","Check inputs":"दर्ज विवरण जाँचें","Model recommendation":"गणना के आधार पर सुझाव","Partial estimate · further review needed":"आंशिक अनुमान · आगे जाँच ज़रूरी","Enter salary to compare":"तुलना के लिए वेतन दर्ज करें","Both regimes have equal tax":"दोनों व्यवस्थाओं में कर समान है","Shift taxable allowance to employer NPS":"कर योग्य भत्ते का हिस्सा नियोक्ता NPS में स्थानांतरित करें","Monthly restructuring · 14% salary cap":"मासिक पुनर्संरचना · वेतन की 14% सीमा","Previous year":"पिछला वर्ष","Manual entries":"मैन्युअल प्रविष्टियाँ","Import previous year":"पिछले वर्ष का विवरण आयात करें","Enter previous year":"पिछले वर्ष का विवरण दर्ज करें","Current −10% demo":"वर्तमान से 10% कम · उदाहरण","Edit current":"वर्तमान विवरण संपादित करें","Annual figures":"वार्षिक आँकड़े","Change":"बदलाव","Regime":"कर व्यवस्था","Unchanged":"कोई बदलाव नहीं","Switch":"बदलें","Cash gross":"सकल नकद वेतन","Exemptions & deductions":"कर छूट और कटौतियाँ","Taxable income":"कर योग्य आय","EPF entered":"दर्ज EPF","EPF capped example":"सीमित EPF का उदाहरण","Tax liability":"कर देयता","Tax paid / credits":"चुकाया गया कर / कर क्रेडिट","Effective tax rate":"प्रभावी कर दर","Refund (+) / payable (−)":"रिफंड (+) / देय (−)","Cash after annual tax":"वार्षिक कर के बाद नकद राशि","What changed":"क्या बदला","ITR-1 guide":"ITR-1 मार्गदर्शिका","HR proposal":"HR प्रस्ताव","Restore figures":"मूल आँकड़े बहाल करें","Print / PDF":"प्रिंट / PDF","Payroll":"वेतन प्रबंधन","Payroll register":"वेतन रजिस्टर","Tax planner":"कर योजना","Data & audit":"डेटा और जाँच","Workspace":"कार्यस्थल","Add employee":"कर्मचारी जोड़ें","Payroll month":"वेतन माह","Employees":"कर्मचारी","Employee":"कर्मचारी","Employee ID":"कर्मचारी आईडी","Full name":"पूरा नाम","Department":"विभाग","Search name, team or ID":"नाम, विभाग या आईडी खोजें","Search staff":"कर्मचारी खोजें","Net payroll":"कुल देय वेतन","Gross earnings":"सकल आय","Gross":"सकल वेतन","Other deductions":"अन्य कटौतियाँ","Salary TDS":"वेतन पर TDS","All active employees":"सभी सक्रिय कर्मचारी","Draft estimates":"प्रारंभिक अनुमान","Locked figures":"लॉक किए गए आँकड़े","Fictional sample":"काल्पनिक नमूना","Session only":"केवल इस सत्र के लिए","Start empty":"खाली कार्यस्थल खोलें","Export CSV":"CSV डाउनलोड करें","Import employee CSV":"कर्मचारी CSV आयात करें","Backup JSON":"JSON बैकअप लें","Restore a PayFlow backup":"PayFlow बैकअप से बहाल करें","Run self-tests":"स्वचालित जाँच चलाएँ","Save":"सहेजें","Close":"बंद करें","Cancel":"रद्द करें","Annual tax":"वार्षिक कर","Monthly TDS":"मासिक TDS","Annual calculation":"वार्षिक गणना","Cash salary":"नकद वेतन","Standard deduction":"मानक कटौती","Slab tax":"स्लैब के अनुसार कर","Resident rebate":"निवासी करदाता की कर छूट","Health & education cess":"स्वास्थ्य और शिक्षा उपकर","Withholding schedule":"माहवार TDS कटौती","Prior TDS":"पहले कटा TDS","Applied TDS":"लागू TDS","Suggested TDS":"सुझाया गया TDS","Shortfall":"कम कटौती","Excess withheld":"अधिक कटौती","Employer":"नियोक्ता","Document heading":"दस्तावेज़ का शीर्षक","Footer note":"नीचे का नोट","Print selected":"चुनी हुई पर्चियाँ प्रिंट करें","Appearance":"रंग और थीम","System":"सिस्टम के अनुसार","Light":"हल्का","Dark":"गहरा","Load sample":"नमूना खोलें","No matching employees.":"कोई कर्मचारी नहीं मिला।","Net pay":"देय वेतन","Details":"विवरण","Tax":"कर","Slip":"वेतन पर्ची","Clear":"चयन हटाएँ","Bulk bonus":"समूह बोनस","Bulk onboarding":"एक साथ कर्मचारी जोड़ें","Local workspace":"स्थानीय कार्यस्थल","Awaiting salary":"वेतन का विवरण भरें","Draft · check missing amounts":"मसौदा · खाली राशियाँ जाँचें","Reviewed inputs · estimate":"प्रविष्टियाँ जाँची गईं · अनुमान","Filing references":"रिटर्न से जुड़े स्रोत","Opening document locally":"दस्तावेज़ इसी डिवाइस पर खोला जा रहा है","Downloading verified OCR engine and English/Hindi models. No PDF data is sent.":"सत्यापित OCR इंजन और हिंदी/अंग्रेज़ी मॉडल डाउनलोड हो रहे हैं। PDF का डेटा नहीं भेजा जाता।","No fields imported. Existing entries kept.":"कोई फ़ील्ड आयात नहीं हुई। मौजूदा प्रविष्टियाँ सुरक्षित हैं।","No matching fields found. Existing amounts were kept. Fill missing fields from the original PDF.":"कोई मेल खाती फ़ील्ड नहीं मिली। पुरानी राशियाँ सुरक्षित हैं। बाकी जानकारी मूल PDF से भरें।","Monthly statements are reviewed by month in Reconcile. Use the period switch for manual entries. Recurring amounts can be changed individually. TDS and bonus may be one-off. Reported totals and tax credits stay annual. Blank amounts provisionally count as zero.":"आयात से पहले अवधि चुनें। नियमित राशियों की अवधि अलग-अलग बदली जा सकती है। TDS और बोनस एकमुश्त भी हो सकते हैं। दस्तावेज़ में दिए कुल और कर क्रेडिट वार्षिक ही रहते हैं। खाली राशियाँ फ़िलहाल शून्य मानी जाती हैं।","Use gross excluding taxable excess contributions and accretions, which are added separately. Enter eligible LTA and home interest only. Record actual non-PF, non-PT payslip cuts once in Other payslip deductions. Receipts and declarations still matter.":"सकल वेतन में कर योग्य अतिरिक्त अंशदान और उन पर हुई वृद्धि शामिल न करें; ये अलग से जुड़ते हैं। केवल पात्र LTA और गृह ऋण ब्याज भरें। PF और व्यावसायिक कर के अलावा बाकी वास्तविक वेतन कटौतियाँ केवल एक बार दर्ज करें। रसीदें और घोषणाएँ ज़रूरी हैं।","No active staff in this month. Choose another month or add staff in Payroll.":"इस महीने कोई सक्रिय कर्मचारी नहीं है। कोई दूसरा महीना चुनें या वेतन प्रबंधन में कर्मचारी जोड़ें।","Payroll stays in this browser tab. Refreshing loses changes. Backups and spreadsheets contain readable information. Store them privately. Locks prevent accidental edits only.":"वेतन डेटा इसी ब्राउज़र टैब में रहता है। रिफ़्रेश करने पर बदलाव मिट जाते हैं। बैकअप और स्प्रेडशीट में पढ़ी जा सकने वाली जानकारी है; उन्हें निजी रखें। लॉक केवल अनजाने संपादन को रोकता है।","Your data stays in this browser. Nothing is uploaded. Save before closing or enable encrypted autosave.":"आपका डेटा सिर्फ़ इसी ब्राउज़र टैब में रहता है। यह कहीं और नहीं भेजा जाता। टैब बंद या रिफ़्रेश करने से पहले बैकअप सेव कर लें, नहीं तो दर्ज जानकारी मिट जाएगी।","Only the OCR engine and language files may be downloaded. Your PDF is never uploaded.":"केवल OCR इंजन और भाषा फ़ाइलें डाउनलोड होती हैं। आपकी PDF कभी अपलोड नहीं होती।","ITR-1 and A4 documents keep their English filing labels.":"ITR-1 और A4 दस्तावेज़ों में फ़ाइलिंग के लेबल अंग्रेज़ी में रहते हैं।","Edition verified":"संस्करण सत्यापित","Capital gains":"पूँजीगत लाभ","Only qualifying listed LTCG ≤ ₹1.25 lakh without loss":"सूचीबद्ध परिसंपत्तियों से केवल पात्र दीर्घकालीन पूँजीगत लाभ ₹1.25 लाख तक, बिना हानि","Two house properties":"दो आवासीय संपत्तियाँ","More than two properties":"दो से अधिक संपत्तियाँ","Overseas assets, income or signing rights":"विदेश में संपत्ति, आय या हस्ताक्षर का अधिकार","Business or professional income":"व्यवसाय या पेशे से आय","Non-resident or RNOR":"अनिवासी या सामान्य निवासी नहीं (RNOR)","Director, unlisted shares, agricultural income > ₹5,000 or other filing exclusion":"निदेशक पद, गैर-सूचीबद्ध शेयर, ₹5,000 से अधिक कृषि आय या अन्य अपात्रता","Special-rate income, rental income, losses or other complex items":"विशेष दर वाली आय, किराये की आय, हानि या अन्य जटिल मदें","Old-only claims included in new computation":"नई गणना में सिर्फ़ पुरानी व्यवस्था के लिए मान्य दावे शामिल हैं","Needs tax review":"कर समीक्षा ज़रूरी","TDS missing":"TDS दर्ज नहीं है","No difference":"कोई अंतर नहीं","Check the extracted amounts before using them. Select an empty field below to fill it. Rent matters if you are claiming HRA; savings and FD interest may affect either regime.":"आयात की गई राशियाँ इस्तेमाल करने से पहले जाँच लें। नीचे किसी खाली फ़ील्ड को चुनकर भरें। HRA का दावा है तो किराया भरें। बचत खाते और Fixed Deposit का ब्याज दोनों कर व्यवस्थाओं को प्रभावित कर सकता है।","The document year differs from the selected workspace. Verify the target year.":"दस्तावेज़ का वर्ष चुने गए वर्ष से अलग है। सही वर्ष की पुष्टि करें।","The document year could not be confirmed. Check the selected year before using the figures.":"दस्तावेज़ के वर्ष की पुष्टि नहीं हो सकी। राशियों का उपयोग करने से पहले चुना गया वर्ष जाँचें।","OCR read locally. Verify all amounts against the scan.":"पन्ना इसी डिवाइस पर OCR से पढ़ा गया। स्कैन देखकर सभी राशियाँ जाँचें।","OCR confidence too low. No OCR values filled; review this page manually.":"OCR को टेक्स्ट साफ़ नहीं मिला। कोई OCR राशि नहीं भरी गई। पन्ना देखकर खुद दर्ज करें।","OCR limit reached. Split the PDF to scan more pages.":"OCR की पृष्ठ सीमा पूरी हुई। बाकी पन्नों के लिए PDF को छोटे भागों में बाँटें।","OCR engine unavailable. Check this page manually.":"OCR इंजन उपलब्ध नहीं है। यह पन्ना खुद जाँचें।","OCR setup timed out. Try the PDF again.":"OCR शुरू होने में समय सीमा पार हो गई। PDF फिर से खोलें।","OCR files failed verification. Refresh and retry.":"OCR फ़ाइलों की पुष्टि नहीं हो सकी। पहले बैकअप लें, फिर रिफ़्रेश करके दोबारा कोशिश करें।","OCR could not start or read this page. Retry, or check it manually.":"OCR शुरू नहीं हुआ या पन्ना पढ़ नहीं सका। फिर कोशिश करें या पन्ना खुद जाँचें।","Salary Slip Generator":"वेतन पर्ची बनाएँ","PDF / scanned image":"PDF / स्कैन की तस्वीर","Clear slip":"पर्ची साफ़ करें","Employee and month":"कर्मचारी और वेतन माह","Salary month":"वेतन माह","Paid days":"देय दिन","Designation":"पद","Employee code":"कर्मचारी कोड","Pay band":"Pay Band","Grade pay":"Grade Pay","Bank name":"बैंक का नाम","Allowances":"भत्ते","Deductions":"कटौतियाँ","Medical allowance":"चिकित्सा भत्ता","Conveyance allowance":"यातायात भत्ता","Other earnings":"अन्य आय","Interim relief":"अंतरिम राहत","Arrear PF":"बकाया PF","PF loan":"PF ऋण","Income tax / TDS":"आयकर / TDS","Record verified month":"सत्यापित महीना दर्ज करें","Use verified slips in ITR-1":"सत्यापित पर्चियाँ ITR-1 में भरें","Project annual salary":"वार्षिक वेतन का अनुमान","Review OCR matches":"OCR से मिले फ़ील्ड जाँचें","Fill empty fields":"खाली फ़ील्ड भरें","Save slip backup":"पर्ची का बैकअप सेव करें","Import PDF, a scanned image, Excel or CSV. Review matched amounts before using them, or fill the form manually. Historical slips use recorded figures, not current tax rules.":"PDF या स्कैन खोलें और OCR से मिली राशियाँ जाँचें, या फ़ॉर्म खुद भरें। पुरानी पर्चियों पर मौजूदा कर नियम लागू नहीं होते।"};
let interfaceLanguage='en';
try{if(localStorage.getItem('pf-language')==='hi')interfaceLanguage='hi'}catch{}
stageNames.forEach((n,i)=>{for(const prefix of ['', '●　','● '])HI[prefix+(i+1)+'. '+n]=prefix+(i+1)+'. '+['प्रोफ़ाइल और सेटिंग','आय और वेतन','ब्याज और आवास','कटौतियाँ (80C / 80D)','मिलान और समीक्षा'][i]});
['Salary','Housing','Deductions','Review'].forEach((n,i)=>HI['Save & Continue to '+n+' →']='सहेजें और '+['वेतन','आवास','कटौती','समीक्षा'][i]+' पर जाएँ →');
const langWidget=()=>`<div class="langPair" role="group" aria-label="Language / भाषा" translate="no">${['en','hi'].map(code=>`<button type="button" data-locale="${code}" aria-label="${code==='en'?'English':'हिंदी'}" aria-pressed="${interfaceLanguage===code}" onclick="setInterfaceLanguage(this.dataset.locale)">${code.toUpperCase()}</button>`).join('')}</div>`;
const protectSelectors='script,style,#print,.paper,.taxpaper,.person,[contenteditable=true],textarea,[translate=no]';
const localeText=new WeakMap(),localeAttrs=new WeakMap();
const HINDI_MONTHS={January:'जनवरी',February:'फ़रवरी',March:'मार्च',April:'अप्रैल',May:'मई',June:'जून',July:'जुलाई',August:'अगस्त',September:'सितंबर',October:'अक्टूबर',November:'नवंबर',December:'दिसंबर'};
function hindiScreenLabel(s){
 const key=s.trim().replace(/\s+/g,' ');
 let h=Object.hasOwn(HI,key)?HI[key]:null;
 if(!h){
  let counted=key.match(/^(\d+) (?:empty fields|fields to review) · (\d+) required(?: fields)? missing$/);
  if(counted)return counted[1]+' फ़ील्ड खाली · '+counted[2]+' अनिवार्य फ़ील्ड खाली';
  counted=key.match(/^All fields populated · (\d+) required fields missing$/);
  if(counted)return 'सभी फ़ील्ड भरी हुई हैं · '+counted[1]+' अनिवार्य फ़ील्ड खाली';
  counted=key.match(/^Text extraction via (verified|embedded) PDF\.js\. Check annual totals, employer NPS inclusion and any column ambiguities\.$/);
  if(counted)return (counted[1]==='verified'?'सत्यापित':'ऐप में मौजूद')+' PDF.js से टेक्स्ट पढ़ा गया। वार्षिक कुल, सकल वेतन में नियोक्ता का NPS शामिल है या नहीं, और अस्पष्ट कॉलम जाँच लें।';
  counted=key.match(/^Document year verified\. Imported into (.+)\.$/);
  if(counted)return 'दस्तावेज़ का वर्ष जाँचा गया। '+counted[1]+' में आयात किया गया।';
  counted=key.match(/^Page (\d+): (.+)$/);
  if(counted&&Object.hasOwn(HI,counted[2]))return 'पन्ना '+counted[1]+': '+HI[counted[2]];
  if(key.endsWith(' *')&&Object.hasOwn(HI,key.slice(0,-2)))return HI[key.slice(0,-2)]+' *';
  const month=key.match(/^([A-Za-z]+) (20\d\d)$/);
  if(month&&Object.hasOwn(HINDI_MONTHS,month[1]))h=HINDI_MONTHS[month[1]]+' '+month[2];
  else if(/^\d+ active employees$/.test(key))h=key.replace('active employees','सक्रिय कर्मचारी');
  else if(/^OCR recognition · /.test(key))h=key.replace('OCR recognition','OCR पहचान');
  else if(/^Preparing OCR engine · /.test(key))h=key.replace('Preparing OCR engine','OCR इंजन तैयार हो रहा है');
  else if(key==='Starting local OCR…')h='स्थानीय OCR शुरू हो रहा है…';
  else if(/^Reading page \d+ of \d+$/.test(key))h=key.replace(/^Reading page (\d+) of (\d+)$/,'पन्ना $1 / $2 पढ़ा जा रहा है');
  else if(/^Running local OCR on page \d+ of \d+$/.test(key))h=key.replace(/^Running local OCR on page (\d+) of (\d+)$/,'पन्ना $1 / $2 पर स्थानीय OCR चल रहा है');
  else if(/^\d+ fields found · /.test(key))h=key.replace('fields found','फ़ील्ड मिलीं');
  else if(/^CA Self-Audit: \d+\/8 /.test(key))h=key.replace('CA Self-Audit','कर गणना की जाँच').replace('Verified','सत्यापित').replace('passed','पास');
  else if(key.endsWith(' period')&&Object.hasOwn(HI,key.slice(0,-7)))h=HI[key.slice(0,-7)]+' की अवधि';
 }
 return h?s.replace(/\S[\s\S]*\S|\S/,()=>h):s;
}
function syncInterface(){
 document.documentElement.lang=interfaceLanguage==='hi'?'hi-IN':'en-IN';
 for(const pick of document.querySelectorAll('.langPair button'))pick.setAttribute('aria-pressed',String(pick.dataset.locale===interfaceLanguage));
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let node;node=walker.nextNode();){
  const parent=node.parentElement;if(!parent||parent.closest(protectSelectors))continue;
  const current=node.nodeValue,known=localeText.get(node),original=known?.written===current?known.original:current;
  const desired=interfaceLanguage==='hi'?hindiScreenLabel(original):original;
  if(desired!==current){localeText.set(node,{original,written:desired});node.nodeValue=desired}
  else if(known?.written!==current)localeText.delete(node);
 }
 for(const el of document.querySelectorAll('[aria-label],[placeholder]')){
  if(el.closest(protectSelectors))continue;
  let known=localeAttrs.get(el);if(!known){known={};localeAttrs.set(el,known)}
  for(const k of ['aria-label','placeholder']){
   if(!el.hasAttribute(k))continue;
   const c=el.getAttribute(k),old=known[k],original=old?.written===c?old.original:c;
   const desired=interfaceLanguage==='hi'?hindiScreenLabel(original):original;
   if(desired!==c){known[k]={original,written:desired};el.setAttribute(k,desired)}
   else if(old?.written!==c)delete known[k];
  }
 }
}
function setInterfaceLanguage(value){
 interfaceLanguage=value==='hi'?'hi':'en';
 try{localStorage.setItem('pf-language',interfaceLanguage)}catch{}
 if(!inTax&&page===4)classicRefresh();
 syncInterface();pfSidebarApply()
}
function observeInterface(){
 let raf=0;
 const observer=new MutationObserver(()=>{
  if(interfaceLanguage!=='hi'||raf)return;
  raf=requestAnimationFrame(()=>{raf=0;syncInterface()});
 });
 observer.observe(document.body,{childList:true,subtree:true,characterData:true});
 syncInterface()
}

const classicHeaders={org:'Employer',name:'Name of Employee',code:'Employee Code',role:'Designation',month:'Salary month',days:'Days',scale:'Grade',gp:'PB',bank:'Bank name',account:'A/c No.',pan:'PAN NO'};
const classicEarn={basic:'Basic',dp:'DP',da:'DA',hra:'HRA',med:'MED',conv:'CONV.',extra:'MISC.',ir:'IR'};
const classicCut={pf:'PF',hrr:'HRR',adr:'ADR',tds:'Itax',depd:'Depd',misc:'Misc.',vpf:'VPF',arpf:'Ar.PF',gi:'GI',sss:'SSS',sladr:'SLADR',pt:'P.Tax',ewf:'EWF',lnpf:'LN.PF',nps:'Employee NPS'};
const classicPrinted={cpf:'CPF Cont.',balance:'Balance',paid:'Pd.Amt.',er:'Employer NPS (separate)'};
const classicKeys={...classicHeaders,...classicEarn,...classicCut,...classicPrinted};
let classic={month:deviceSalaryMonth()},classicMonthAuto=true,classicRows={},classicMasked=true,classicBusy=false,classicPending=null,classicNotes=[],classicSheetRows=[];
const classicLabel=(en,hi)=>uiMessage(en,hi);
const amountClassic=(raw)=>raw==null||String(raw).trim()===''?0:Math.round(readAmt(String(raw))*100);

const classicFormat=p=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2}).format(p/100);
const classicNum=p=>new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(p/100);
function classicMonth(s){
 const match=String(s.month??'').match(/^(20\d{2})-(0[1-9]|1[0-2])$/);if(!match)return null;
 const year=+match[1],m=+match[2],fy=m<4?year-1:year,index=(m+8)%12;
 return {year,m,fy,index,caption:new Date(Date.UTC(year,m-1,1)).toLocaleString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}),key:match[0]};
}
const classicIdentity=s=>String(s.code||s.name||'').trim().toLowerCase();
const classicPersonal=(k,s)=>{const v=String(s[k]??'');return !classicMasked?v:k==='pan'?(v.length>4?'••••••'+v.slice(-4):v?'••••':''):v?'•••• '+v.slice(-4):''};

function classicField(k,label){
 const literal=['name','code','days','scale','gp','account','pan'].includes(k)||Object.hasOwn(classicEarn,k)||Object.hasOwn(classicCut,k)||Object.hasOwn(classicPrinted,k);
 const stringField=Object.hasOwn(classicHeaders,k),isMonth=k==='month';
 const required=classicRequiredFields.includes(k),na=classicNAKeys.includes(k),absent=required&&!classicHas(classic,k);
 const labelMarkup='<label><span'+(literal?' translate="no"':'')+'>'+esc(label)+(required?'<span class="sQuestion" '+(absent?'':'hidden')+' title="'+esc(classicLabel('Required field','आवश्यक फ़ील्ड'))+'">?</span>':'')+'</span><input '+(literal?'translate="no" ':'')+(['account','pan'].includes(k)&&classicMasked?'type="password" autocomplete="off" ':stringField?'':'placeholder="₹ 0" ')+(isMonth?'type="month"':!stringField||k==='days'?'inputmode="decimal"':'')+' aria-label="'+esc(label)+'" maxlength="'+(stringField?75:16)+'" data-slip-field="'+k+'" value="'+esc(classic[k]??'')+'" oninput="setClassic(this)"></label>';
 return na?'<div class="sRequiredRow">'+labelMarkup+'<button type="button" class="sNA" '+(absent?'':'hidden')+' title="'+esc(classicLabel('Not applicable / zero','लागू नहीं / शून्य'))+'" aria-label="'+esc(classicLabel('Not applicable / zero: ','लागू नहीं / शून्य: ')+label)+'" onclick="classicSetZero(\''+k+'\')">N/A</button></div>':labelMarkup;
}
function classicDraftHasData(){return Object.entries(classic).some(([k,v])=>!(k==='month'&&classicMonthAuto)&&String(v??'').trim()!=='')}
function setClassic(el){const k=el.dataset.slipField;if(k==='month')classicMonthAuto=false;if(['org','name','code'].includes(k)&&classicNormalize(classic[k])!==classicNormalize(el.value))classicReviewContext={level:'',dni:''};if(classicAutoKeys.includes(k)){classicRateState.manual.add(k);classicRateState.managed.delete(k)}classic[k]=el.value;classicRefresh()}
function classicCoverage(s,m){
 const identity=classicIdentity(s);
 const found=Object.values(classicRows).filter(r=>r.who===identity&&r.fy===m.fy).sort((a,b)=>a.index-b.index);
 const all=new Set(found.map(r=>r.index));const latest=found.at(-1);
 const earlierMissing=Array.from({length:m.index},(_,i)=>i).filter(i=>!all.has(i));
 const missingTDSpast=latest?Array.from({length:latest.index+1},(_,i)=>i).some(i=>!found.some(r=>r.index===i&&r.tdsKnown)):true;
 return {found,earlierMissing,missingTDSpast,latest};
}
function classicPeriodName(fy,i){return new Date(Date.UTC(fy,i+3,1)).toLocaleString(interfaceLanguage==='hi'?'hi-IN':'en-IN',{month:'short',timeZone:'UTC'})}
function classicTracker(){
 const m=classicMonth(classic);if(!m)return '<p>'+classicLabel('Choose a salary month to see the financial year.','वित्त वर्ष देखने के लिए वेतन माह चुनें।')+'</p>';
 const identity=classicIdentity(classic),c=classicCoverage(classic,m),find=c.found,sum=find.reduce((acc,r)=>acc+r.tds,0);
 const reported=find.filter(r=>r.tdsKnown).length;
 const supported=[2025,2026].includes(m.fy);
 let outlook='';
 if(supported&&classic.gross!==''&&String(classic.basic??'').trim()&&amountClassic(classic.basic)>0){
  const salary=classicTotals(classic);
  const projected=(k,monthly)=>Math.round((find.reduce((n,x)=>n+x[k],0)+Math.max(0,12-find.length)*monthly))/100;
  const draft=newBook();draft.v={gross:projected('gross',salary.gross-amountClassic(classic.ir)),basic:projected('basic',amountClassic(classic.basic)),da:projected('da',amountClassic(classic.da)),hra:projected('hra',amountClassic(classic.hra))};
  const calc=pair(draft,[2025,2026].indexOf(m.fy)),paidThrough=c.latest?c.latest.index+1:0;
  outlook='<div class="tip"><strong>'+classicLabel('Salary-only estimate','सिर्फ़ वेतन पर अनुमान')+'</strong><br>'+
   classicLabel('Projected annual gross: ','अनुमानित वार्षिक Gross Pay: ')+rs(draft.v.gross)+'<br>'+
   classicLabel('Estimated annual tax, New Regime: ','New Regime में अनुमानित वार्षिक Tax: ')+rs(calc.n.total)+'<br>'+
   classicLabel('Estimated annual tax, Old Regime: ','Old Regime में अनुमानित वार्षिक Tax: ')+rs(calc.o.total)+'<br>'+
   (!c.missingTDSpast&&paidThrough>0&&paidThrough<12?classicLabel('Estimated monthly TDS remaining, New / Old: ','बाकी महीनों की अनुमानित मासिक TDS, New / Old: ')+rs(Math.max(0,calc.n.total-sum/100)/(12-paidThrough))+' / '+rs(Math.max(0,calc.o.total-sum/100)/(12-paidThrough))+'<br>':classicLabel('Monthly TDS still to deduct needs a complete earlier TDS record.','बाकी मासिक TDS के लिए पहले के महीनों का पूरा TDS रिकॉर्ड चाहिए।')+'<br>')+
   '<small>'+classicLabel('Unrecorded salary months use this slip’s recurring pay. Other income and personal deductions are not included.', 'जिन महीनों की पर्ची नहीं है, उनके लिए इस पर्ची का नियमित वेतन माना गया है। दूसरी आय और व्यक्तिगत deductions शामिल नहीं हैं।')+'</small></div>';
 }

 const parts='<p>'+classicLabel('Financial year','वित्त वर्ष')+' '+m.fy+'–'+String(m.fy+1).slice(-2)+' · '+classicLabel('Month','महीना')+' '+(m.index+1)+'/12</p>'+
 '<p>'+classicLabel('Recorded slips: ','दर्ज पर्चियाँ: ')+find.length+'/12 · '+classicLabel('Known TDS total: ','दर्ज TDS का योग: ')+(reported?classicFormat(sum):'—')+' ('+reported+'/12)</p>'+
 (c.earlierMissing.length?'<p>'+classicLabel('Earlier months not recorded: ','पहले के ये महीने दर्ज नहीं हैं: ')+esc(c.earlierMissing.map(i=>classicPeriodName(m.fy,i)).join(', '))+'</p>':'')+
 (!supported?'<p>'+classicLabel('Historical slip only. This tax engine does not calculate liability for this financial year.','यह ऐतिहासिक पर्ची है। इस वित्त वर्ष की Tax Liability इस इंजन से नहीं निकलेगी।')+'</p>':
 '<p>'+classicLabel('Use the ITR-1 Studio to review income, other receipts and deductions before comparing regimes.','कर व्यवस्थाओं की तुलना से पहले ITR-1 Studio में आय, अन्य प्राप्तियाँ और कटौतियाँ जाँचें।')+'</p>'+
 '<div class="row">'+btn('Use verified slips in ITR-1','sendClassicToTax(false)','primary')+btn('Project annual salary','sendClassicToTax(true)')+'</div>');
 return '<div class="stack">'+parts+outlook+'</div>';
}

function slipSample(){
 if(classicDraftHasData()&&!confirm('Replace this draft with fictional figures?'))return;
 classicResetReview();classicRateState.auto=false;classicMonthAuto=false;classic={org:'Demo Employer',name:'Sample Employee',code:'DEMO-01',role:'Designer',month:'2026-04',days:'30',basic:'40000',da:'5000',hra:'10000',pf:'1800',pt:'208',tds:'0',nps:'0',er:'0'};
 classicPending=null;classicNotes=[];classicSheetRows=[];classicMasked=true;render()
}


function slipPDF(){guard(()=>{validateClassic(classic);if(confirm('Choose Save as PDF in the print dialog to download the slip.'))printClassic()})}
function toggleClassicMask(){classicMasked=!classicMasked;render();toast(classicMasked?'PAN and account masked.':'PAN and account visible in the preview and print.')}
function resetClassic(){if(classicDraftHasData()&&!confirm(classicLabel('Clear this slip draft? Recorded months remain.','इस पर्ची का मसौदा साफ़ करें? दर्ज महीने बने रहेंगे।')))return;classicResetReview();classicMonthAuto=true;classic={month:deviceSalaryMonth()};classicMasked=true;classicNotes=[];classicPending=null;classicSheetRows=[];render()}
function validateClassic(s){
 const m=classicMonth(s);ok(m,'Choose the salary month.');ok(s.org?.trim()&&s.name?.trim(),'Enter employer and employee name.');
 ok(String(s.basic??'').trim()!==''&&amountClassic(s.basic)>0,'Enter a positive Basic salary.');if(s.days)ok(/^\d+$/.test(s.days)&&Number(s.days)<=new Date(Date.UTC(m.year,m.m,0)).getUTCDate(),'Paid days must fit the selected month.');
 for(const k of classicNAKeys)ok(classicHas(s,k),'Enter '+classicKeys[k]+' or choose N/A / zero.');
 for(const k of Object.keys(classicPrinted))amountClassic(s[k]);
 const t=classicTotals(s);ok(t.net>=0,'Deductions cannot exceed gross pay.');return {m,t};
}

function backupClassic(){saveFile('payflow-salary-slip-draft.json',JSON.stringify({slip:classic,recordedMonths:classicRows},null,2),'application/json')}
function writeClassicHtml(m){
 saveFile('PayFlow-'+m.key+'.html','<!doctype html><html lang="en"><meta charset="utf-8"><title>Salary slip</title><style>body{margin:0}'+["*{box-sizing:border-box}.classic-paper{width:210mm;min-height:0;padding:13mm 14mm;font:14px/1.45 ui-monospace,'Courier New',monospace;background:white;color:#161616;overflow-wrap:anywhere}\n.classic-paper header,.cl-id{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:10px;flex-wrap:wrap}\n.cl-id>div:last-child{text-align:right}\n.cl-rule{border-block:1px dashed #666;padding:9px 0}\n.cl-table{display:grid;grid-template-columns:1fr 1.6fr;gap:20px;margin:12px 0}\n.cl-table h3{margin:0 0 6px;font-size:15px}\n.cl-line{display:flex;justify-content:space-between;gap:9px;border-bottom:1px dotted #d1d5db;min-height:23px}\n.cl-line b{white-space:nowrap}\n.cl-totals{display:grid;grid-template-columns:1fr 1fr 1.18fr;gap:14px}\n.classic-paper .cl-totals .cl-line{border-bottom:0}\n.classic-paper .cl-totals>div:last-child{text-align:left}\n.cl-ded{display:grid;grid-template-columns:1fr 1fr;column-gap:13px}\n.cl-totals{margin-top:12px}\n.classic-paper footer{font-size:11px;margin-top:15px;color:#4b5563}\n.classic-paper header{display:grid;grid-template-columns:1fr auto 1fr}.classic-paper header strong:last-child{text-align:right}"].join('\n')+'@media print{body>article.classic-paper{display:block!important}} body{background:white}</style><body>'+classicPaper(classic)+'</body></html>','text/html');
}
function downloadClassic(){guard(()=>{const {m}=validateClassic(classic);writeClassicHtml(m)})}
function recordClassic(download=false){
 guard(()=>{const {m,t}=validateClassic(classic);const who=classicIdentity(classic);const i=who+'|'+m.key;
 if(!confirm(classicLabel(classicRows[i]?'Replace this recorded month with the reviewed amounts?':'Have you verified these amounts against the original slip?',classicRows[i]?'इस महीने की पहले दर्ज राशियाँ बदलें?':'क्या आपने मूल पर्ची से राशियों का मिलान कर लिया है?')))return;
 classicRows[i]={fy:m.fy,index:m.index,who,tds:t.tds,tdsKnown:String(classic.tds??'').trim()!=='',gross:t.gross,basic:amountClassic(classic.basic),da:amountClassic(classic.da),hra:amountClassic(classic.hra),year:m.key,orgKey:classicNormalize(classic.org),codeKey:classicNormalize(classic.code),level:classicReviewContext.level,dni:classicReviewContext.dni};
 if(download)writeClassicHtml(m);classicRefresh();toast(classicLabel('Month recorded.','महीना दर्ज हो गया।'))})
}
function sendClassicToTax(forecast){
 guard(()=>{
  const {m,t}=validateClassic(classic);const y=[2025,2026].indexOf(m.fy);ok(y>=0,'This year is not supported in ITR-1 Studio.');
  const c=classicCoverage(classic,m),source=c.found;
  ok(forecast||source.length===12,'Add 12 verified months first, or choose Project annual salary.');
  if(forecast&&!confirm(classicLabel('Assume this month’s recurring salary continues unchanged? Other income, bonuses and deductions are not inferred.','क्या इस महीने का नियमित वेतन आगे भी समान मानें? अन्य आय, बोनस और कटौतियाँ अनुमान से नहीं जोड़ी जाएँगी।')))return;
  if(Object.keys(books[y].v).length&&!confirm(classicLabel('Replace the salary amounts in this tax workspace? Other entered fields will be kept.','क्या इस कर वर्ष में दर्ज वेतन राशियाँ बदलें? अन्य भरे गए फ़ील्ड सुरक्षित रहेंगे।')))return;
  const b=books[y];const assumed=Math.max(0,12-source.length);const total=(key,p)=>Math.round((source.reduce((n,x)=>n+x[key],0)+(forecast?assumed*p:0)))/100;
  const recordedCurrent=source.some(x=>x.year===m.key);const recurring=t.gross-amountClassic(classic.ir);
  for(const [key,p] of Object.entries({gross:recurring,basic:amountClassic(classic.basic),da:amountClassic(classic.da),hra:amountClassic(classic.hra)})){b.v[key]=total(key,p); b.origin[key]='manual';b.units[key]=false}
  const paidThrough=c.latest?c.latest.index+1:0;const known=source.filter(x=>x.tdsKnown),tds=known.reduce((n,x)=>n+x.tds,0);
  if(known.length){b.v.tds=tds/100;b.origin.tds='manual';b.units.tds=false}else{delete b.v.tds;delete b.origin.tds;delete b.units.tds}
  b.imported=true;b.confirmed=false;b.agg=false;b.inc=false;
  b.notes=[forecast?classicLabel('Salary is a projection: '+source.length+' verified months plus '+assumed+' months estimated using the current slip.','वेतन का अनुमान: '+source.length+' सत्यापित महीने और '+assumed+' महीने इस पर्ची के आधार पर अनुमानित।'):classicLabel('Salary totals came from 12 verified monthly slips.','वेतन का योग 12 सत्यापित मासिक पर्चियों से लिया गया।')];
  if(forecast&&!recordedCurrent)b.notes.push(classicLabel('This slip supplies the salary assumption only. Its TDS is not counted unless you record this month.','इस पर्ची का वेतन केवल अनुमान का आधार है। इस महीने को दर्ज किए बिना इसका TDS नहीं जोड़ा जाएगा।'));
  const view=pair(b,y);const tax=view.win.total;
  let remaining=Math.max(0,12-paidThrough);
  if(remaining&&known.length&&!c.missingTDSpast&&Number.isFinite(tax)){const cut=Math.max(0,tax-tds/100)/remaining; if(Number.isFinite(cut))b.notes.push(classicLabel('Salary-only estimate at transfer, before checking other income or tax credits: '+rs(cut)+' per remaining month.','अन्य आय या tax credits जाँचने से पहले, शेष महीनों के लिए वेतन-आधारित संभावित मासिक TDS: '+rs(cut)+'।'))}
  else if(remaining)b.notes.push(classicLabel('No remaining monthly TDS estimate: earlier TDS records are missing.','पहले के TDS रिकॉर्ड अधूरे हैं, इसलिए शेष महीनों की मासिक कटौती का अनुमान नहीं दिखाया गया।'));
  yr=y;section=0;touch(false);switchMode(true)
 })
}
function classicExtract(raw){
 const text=String(raw).normalize('NFKC').replace(/[०-९]/g,x=>String('०१२३४५६७८९'.indexOf(x))).replace(/[\u00a0\t]/g,' ');
 const out={},notes=[];const amb=new Set();
 const put=(k,v)=>{if(!v||amb.has(k))return;if(k in out&&out[k]!==v){delete out[k];amb.add(k);notes.push('Conflicting '+k+' values. Check the original slip.')}else out[k]=v};
 const num=(k,pattern,sep='[:=]')=>{const re=new RegExp('(?:^|[^A-Za-z0-9.])(?:'+pattern+')\\s*'+sep+'\\s*(?:₹|INR|Rs\\.?\\s*)?\\s*([0-9][0-9,]*(?:\\.\\d{1,2})?)(?![0-9,.])','gim');for(const m of text.matchAll(re))try{put(k,String(readAmt(m[1])))}catch{}};
 const aliases={basic:'Basic(?: salary)?|मूल वेतन',dp:'DP',da:'DA|Dearness allowance',hra:'HRA',med:'MED|Medical allowance',conv:'Conv\\.?|Conveyance',ir:'IR|Interim relief',pf:'PF',hrr:'HRR',adr:'ADR',tds:'Itax|Income\\s*Tax|TDS|टीडीएस',depd:'Depd',vpf:'VPF',arpf:'Ar\\.\\s*PF',gi:'GI',sss:'SSS',sladr:'SLADR',pt:'P\\.\\s*Tax|Professional tax|व्यावसायिक कर',ewf:'EWF',lnpf:'LN\\.\\s*PF',nps:'Employee\\s+NPS',er:'Employer\\s+NPS(?:\\s*\\(separate\\))?',grossExpected:'Gross(?: salary)?|सकल वेतन',netExpected:'Net salary|Net pay',cpf:'CPF\\.?\\s*Cont\\.?',balance:'Balance',paid:'Pd\\.\\s*Amt\\.?'};
 for(const [k,pattern] of Object.entries(aliases))num(k,pattern);
 num('cutExpected','Total(?: deductions)?','[:=\\-]');
 const monthWords='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
 const date=text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*[-–/, ]\s*(20\d{2})\b/i);
 if(date)put('month',date[2]+'-'+String(monthWords.indexOf(date[1].slice(0,3).toUpperCase())+1).padStart(2,'0'));
 const day=text.match(/(?:allowances\s*[:=-]?\s*|paid days\s*[:=-]?\s*)(\d{1,2})\s*(?:days)?/i);if(day&&+day[1]<=31)put('days',day[1]);
 const read=(k,re)=>{const m=text.match(re);if(m)put(k,m[1].trim().slice(0,75))};
 read('name',/(?:Name of Employee|Employee Name)\s*[:=]\s*([^\n]+?)(?=\s+(?:BASIC|Designation|Grade|Employee Code)\s*:|\n|$)/i);
 read('code',/Employee (?:Code|ID)\s*[:=]\s*([A-Z0-9-]+(?:[ \t]+\d{2}){0,2})/i);
 read('role',/Designation\s*[:=]\s*([^\n]+?)(?=\s+(?:Grade|Pay Band|PB)\s*:|\n|$)/i);
 read('scale',/(?:Pay Band|Grade)\s*[:=]\s*(\d{3,7}\s*[-–]\s*\d{3,7})/i);
 read('gp',/(?:Grade Pay|PB)\s*[:=]\s*(\d{3,7})/i);
 read('pan',/(?:PAN(?:\s*NO\.?)?)\s*[:=]\s*([A-Z]{5}\d{4}[A-Z])\b/i);
 read('account',/(?:A\/C|Bank Account)\s*(?:No\.?)?\s*[:=]\s*(\d{6,24})\b/i);
 read('bank',/^\s*([^\n:]{2,65}?\bBANK)\s+A\/C\s*(?:No\.?)?\s*[:=]/im);
 const employer=text.match(/^\s*\[([^\]\n]{2,75})\]\s+P\s*A\s*Y\s*-?\s*S\s*L\s*I\s*P\b/im);
 if(employer)put('org',employer[1].trim());
 if(/\bMISC\b/i.test(text))notes.push(classicLabel('Check MISC. under Allowances and Misc. under Deductions manually. The same label appears in two places.','Allowances में MISC. और Deductions में Misc. अलग-अलग जाँचें। यह लेबल दो जगह है।'));
 if(!out.tds)notes.push('TDS not confidently identified. Confirm the deduction, or enter 0 explicitly if none.');
 return {out,notes};
}
function parseSlipCSV(s){
 s=s.replace(/^\uFEFF/,'');let rows=[],row=[],field='',q=0;
 const cell=()=>{row.push(field);field='';q=0;if(row.length>128)throw Error('Too many CSV columns.');};
 const line=()=>{cell();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>2001)throw Error('Too many CSV rows.');};
 for(let i=0;i<s.length;i++){const c=s[i];if(q===1){if(c==='"'){if(s[i+1]==='"'){i++;field+='"'}else q=2}else field+=c;continue}if(c===','){cell();continue}if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;line();continue}if(c==='"'&&!q&&!field){q=1;continue}if(c==='"'||q===2)throw Error('Malformed CSV quotation.');field+=c}
 if(q===1)throw Error('Unclosed CSV quotation.');line();return rows;
}
function mapSlipSheet(source){
 const norm=x=>String(x??'').normalize('NFKC').trim().toLowerCase().replace(/[._/()-]+/g,' ').replace(/\s+/g,' ');
 const hints={org:['employer name'],name:['full name','employee name','name'],code:['employee id','emp code'],month:['month','pay month'],basic:['basic pay','basic salary','मूल वेतन'],da:['dearness allowance'],hra:['house rent allowance'],tds:['salary tds','tds','income tax','recorded tds'],pt:['professional tax'],nps:['employee nps','employee nps deduction'],er:['employer nps','employer nps separate'],pf:['pf / gpf','gpf'],grossExpected:['gross','gross salary','gross pay'],cutExpected:['total deductions','total deduction'],netExpected:['net salary','net pay']};
 const aliases=new Map();for(const [k,v] of Object.entries({...classicHeaders,...classicEarn,...classicCut,...classicPrinted,...hints}))for(const name of [k,...(Array.isArray(v)?v:[v])]){let n=norm(name);if(aliases.has(n)&&aliases.get(n)!==k)aliases.set(n,null);else aliases.set(n,k)}
 for(const [obj] of [[classicHeaders],[classicEarn],[classicCut],[classicPrinted]])for(const [k,v] of Object.entries(obj)){let n=norm(v);if(!aliases.has(n))aliases.set(n,k);else if(aliases.get(n)!==k)aliases.set(n,null)}
 const key=x=>aliases.get(norm(x));const rows=source.filter(r=>r.some(x=>String(x??'').trim()));if(!rows.length)throw Error('This spreadsheet is empty.');
 const h=rows[0].map(key), flat=h.includes('basic')&&(h.includes('name')||h.includes('code')||h.includes('month'));
 const cells=flat?rows.slice(1).filter(r=>norm(r[0])!=='total').map(r=>h.map((k,j)=>[k,r[j],r.worksheetTypes?.[j]])):[rows.filter(r=>r.slice(2).every(x=>!String(x??'').trim())).map(r=>[key(r[0]),r[1],r.worksheetTypes?.[1]])];
 const candidates=cells.map(items=>{const values={},notes=[],blocked=new Set();for(const [k,x,type] of items){
  if(!k||blocked.has(k))continue;let v=String(x??'').trim();if(!v)continue;
  try{if(type==='b'||type==='d'&&k!=='month')throw Error();if(k==='month'){
    if(type==='d')v=v.slice(0,7);
    let m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(v);
    if(!m){const n=/^([A-Za-z]+)[ -]+(\d{4})$/.exec(v);
     const names=['January','February','March','April','May','June','July','August','September','October','November','December'];
     const index=n?names.findIndex(x=>[x.toLowerCase(),x.slice(0,3).toLowerCase()].includes(n[1].toLowerCase())):-1;
     if(index<0)throw Error();v=n[2]+'-'+String(index+1).padStart(2,'0');}
  }else if(k in classicHeaders){if(v.length>135||/[\u0000-\u001f]/.test(v))throw Error()}
  else {v=v.normalize('NFKC').replace(/[०-९]/g,d=>String('०१२३४५६७८९'.indexOf(d))).replace(/^(?:₹|Rs\.?|INR)\s*/i,'');if(!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(v))throw Error();v=v.replaceAll(',','');if(Number(v)>600000000)throw Error()}
  if(k in values&&values[k]!==v)throw Error();values[k]=v;
  }catch{delete values[k];blocked.add(k);notes.push('Check '+k+': invalid or conflicting spreadsheet values.')}
 }return {values,notes}}).filter(c=>Object.keys(c.values).length||c.notes.length);
 if(!candidates.length)throw Error('No recognisable salary-slip fields found. Use named columns or two-column label/value rows.');
 return candidates;
}
async function readSlipSheet(file){
 if(file.size>10*1024*1024)throw Error('Choose a spreadsheet under 10 MB.');
 const n=file.name.toLowerCase();if(n.endsWith('.xlsx')){const rows=await readPayrollWorkbook(file),candidates=mapSlipSheet(rows);if(rows.cachedFormulaCount)for(const item of candidates)item.notes.push('Using saved Excel formula results, not recalculated formulas. Verify the source values.');return candidates}
 if(n.endsWith('.csv'))return mapSlipSheet(parseSlipCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())));
 throw Error('Choose an .xlsx or UTF-8 .csv file.');
}


function classicSelectSheetRow(value, repaint=true){
 const entry=classicSheetRows[Number(value)];if(!entry)return;
 classicPending=entry.values;classicNoteSelected=Number(value);
 classicNotes=[...entry.notes,'Verify every matched value against the file. Blank fields stay blank; existing figures are not overwritten.'];
 if(repaint)render()
}
let classicNoteSelected=-1;

function classicImportPanel(){
 if(!classicPending&&!classicNotes.length&&!classicSheetRows.length)return '';
 const items=classicPending?Object.entries(classicPending).filter(([k])=>Object.hasOwn(classicKeys,k)):[];
 return '<div class="glass pad stack"><h3>Review imported fields</h3>'+(classicSheetRows.length>1?'<label>Select employee and month<select onchange="classicSelectSheetRow(this.value)"><option value="" disabled '+(classicNoteSelected<0?'selected':'')+'>Select one slip</option>'+classicSheetRows.map((x,i)=>'<option value="'+i+'" '+(i===classicNoteSelected?'selected':'')+'>'+esc([i+1,x.values.name||x.values.code,x.values.month].filter(Boolean).join(' · '))+'</option>').join('')+'</select></label>':'')+classicNotes.map(n=>'<p class="note">'+esc(n)+'</p>').join('')+
 (items.length?'<div class="classic-form">'+items.map(([k,v])=>'<div><small>'+esc(classicKeys[k])+'</small><strong>'+esc((k==='pan'||k==='account')&&classicMasked?classicPersonal(k,classicPending):v)+'</strong></div>').join('')+'</div>'+btn(classicRateState.managed.size?'Fill empty fields / replace auto estimates':'Fill empty fields','applyClassicMatches()','primary'):'')+'</div>';
}
function applyClassicMatches(){
 if(!classicPending)return;
 const source=classicPending;
 const identity=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const autoMonthCanChange=classicMonthAuto&&!classicDraftHasData()&&Boolean(classicMonth(source));
 if(['code','name','month'].some(k=>!(k==='month'&&autoMonthCanChange)&&identity(source[k])&&identity(classic[k])&&identity(source[k])!==identity(classic[k]))){toast('This file belongs to a different employee or month. Save your draft, then clear it before importing.');return}
 if(autoMonthCanChange){classic.month=String(source.month);classicMonthAuto=false}
 for(const k of classicRateState.managed)delete classic[k];classicRateState.managed.clear();classicRateState.auto=false;classicRateState.imported=true;
 for(const [k,v] of Object.entries(source))if(Object.hasOwn(classicKeys,k)&&!String(classic[k]??'').trim()){classic[k]=String(v);if(k==='month')classicMonthAuto=false}
 for(const k of classicAutoKeys)if(classicHas(classic,k))classicRateState.manual.add(k);
 if(classicMonth(source)&&identity(source.month)===identity(classic.month))classicMonthAuto=false;
 classicEvidence={source:Object.fromEntries(['org','code','name','month','grossExpected','cutExpected','netExpected'].filter(k=>Object.hasOwn(source,k)).map(k=>[k,source[k]]))};
 classicPending=null;classicSheetRows=[];classicNoteSelected=-1;classicNotes=classicMonthAuto&&!classicMonth(source)?[classicLabel('No salary month was detected in the file. The current device month is selected; verify it before recording.','फ़ाइल में वेतन माह नहीं मिला। डिवाइस का वर्तमान माह चुना है; दर्ज करने से पहले जाँचें।')]:[];render();
}
async function readClassic(file){
 if(!file||classicBusy)return;classicBusy=true;
 const status=s=>{const a=$('classic-status');if(a)a.textContent=s};
 let worker,bitmap;const sheet=/\.(?:csv|xlsx)$/i.test(file.name);
 classicPending=null;classicSheetRows=[];classicNotes=[];classicNoteSelected=-1;
 try{
  if(sheet){
   status('Reading spreadsheet locally');
   classicSheetRows=await readSlipSheet(file);
   if(classicSheetRows.length===1)classicSelectSheetRow(0,false);
   else classicNotes=['Select one employee and month before applying any fields. No amounts have been added.'];
   status('');return
  }
  ok(file.size<=50*1024*1024,'Maximum PDF size is 50 MB.');
  let reading;
  if(/\.pdf$/i.test(file.name)){reading=await pdfRead(file,status,true)}
  else{
   ok(/image\/(png|jpeg|webp)/.test(file.type)&&file.size<=15*1024*1024,'Use a PDF or PNG/JPG/WebP image up to 15 MB.');
   bitmap=await createImageBitmap(file);const scale=Math.min(1,Math.sqrt(3200000/(bitmap.width*bitmap.height)));
   const canvas=document.createElement('canvas');canvas.width=Math.ceil(bitmap.width*scale);canvas.height=Math.ceil(bitmap.height*scale);
   canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height);
   worker=await launchOCR(status);const {data}=await ocrBounded(worker.recognize(canvas),55000);
   reading={text:data.confidence>=72?data.text:'',ocrNotes:data.confidence>=72?[]:['Scan confidence is low. Please enter figures manually.']};
  }
  const result=classicExtract(reading.text);classicPending=result.out;
  classicNotes=[...reading.ocrNotes,...result.notes,'Verify every matched amount. Blank fields stay blank; existing figures are not overwritten.'];
  status('');
 }catch(e){classicPending=null;classicNotes=[sheet?e.message:'Could not read this slip. Existing entries are unchanged. You can enter the figures manually.'];status('');if(sheet&&e.code==='PAYFLOW_FULL_WORKBOOK')offerFullPayrollWorkbook(file)}
 finally{bitmap?.close();if(worker)await worker.terminate().catch(()=>{});classicBusy=false;if(page===4)render()}
}

function initApp(){deskKeys();pfSidebarListeners();classicPreviewListeners();
 try{let saved=localStorage.getItem('pf-theme');if(['auto','light','dark'].includes(saved))$('theme').value=saved}catch{}
 const note=$('pay').querySelector('.tail .privacy-note');if(note)note.textContent="Your data stays in this browser. Nothing is uploaded. Download a backup before closing.";
 $('theme').onchange=appearance;media.addEventListener('change',()=>{appearance();if(inTax)draw()});appearance();render();draw();
 window.addEventListener('resize',()=>{if(inTax&&section===4)sizePage()});
 window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
 observeInterface()
}

/* PayFlow Desk 2 · personal records stay on the device */
const buildId='2.0 · 17 Dec 2026', filesHere=new Map(), kindNames=['Annual salary / Form 16 or 130','Monthly salary slip','AIS / TIS','26AS / tax credit statement','Bank interest','Loan / investment proof','ITR / previous computation','IFMIS monthly CSV'];
const periods=y=>months.map((s,i)=>s.split(' ')[0]+' '+(2025+y+(i>=9?1:0)));
const yearDocs=(b=book())=>b.docs||[],prefs=b=>b.plan||{},numberIN=s=>String(s).normalize('NFKC').replace(/[०-९]/g,d=>String('०१२३४५६७८९'.indexOf(d))).replace(/[−﹣－]/g,'-');
const historyStack=[],forwardStack=[];
let activeDoc=0,sourceFocus='',importStatus='',saveId=0,viewSerial=0,historyPos=0;
const escJS=k=>String(k).replace(/[^a-zA-Z0-9_]/g,'');
function noteAction(msg,b=book()){b.events=[{at:new Date().toISOString(),msg},...(b.events||[])].slice(0,80)}
function checkpoint(msg,b=book()){
 if(b!==book())return;
 historyStack.push({yr,b:structuredClone(b),msg});if(historyStack.length>15)historyStack.shift();forwardStack.length=0;noteAction(msg)
}
function revert(forward){
 let src=forward?forwardStack:historyStack,other=forward?historyStack:forwardStack,last=src.at(-1);if(!last)return toast('No more changes in this session.');
 if(last.yr!==yr&&!confirm('Change '+years[last.yr]+'?'))return;
 src.pop();yr=last.yr;other.push({yr,b:structuredClone(book()),msg:last.msg});books[yr]=last.b;noteAction((forward?'Redo · ':'Undo · ')+last.msg);touch(false);draw();toast('Restored '+years[yr])
}
function risk(b){
 if(outside(b))return 'Unsupported income or residency';
 if(!has(b,'gross')||!has(b,'tds')||!has(b,'basic'))return 'Add gross, basic and TDS';
 if(b.v.year&&sourceYear(b.v.year)>=0&&sourceYear(b.v.year)!==books.indexOf(b))return 'Check the year';
 if(b.v.pan&&yearDocs(b).some(d=>d.out.pan&&d.out.pan.toUpperCase()!==b.v.pan.toUpperCase()))return 'Review PAN mismatch';
 if(!b.confirmed)return 'Confirm your inputs';
 if(!b.creditsOK)return 'Verify tax credits';
 if(b.flags.many||b.flags.banned)return 'Check return eligibility';
 if(b.flags.newClaim||compute(b,books.indexOf(b)).baseDA>compute(b,books.indexOf(b)).cash)return 'Review pay or claims';
 if(yearDocs(b).length&&buckets(b).duplicates.size)return 'Resolve duplicate months';
 if(yearDocs(b).some(d=>d.unresolved))return 'Resolve flagged evidence';
 return ''
}
function consentCredits(x){let b=book();b.creditsOK=x;touch(false);draw()}
function getMonths(b,y){
 if(!y)return 0;if(b.remaining!==undefined)return b.remaining;
 let d=new Date(),elapsed=(d.getFullYear()-2026)*12+d.getMonth()-3;return Math.min(12,Math.max(0,12-elapsed))
}
function periodsLeft(b=book(),y=yr){
 if(!y)return '<small>Prior period · no remaining months</small>';return fieldSelect('remaining','Future eligible pay periods',Array.from({length:13},(_,i)=>String(i)+(i===1?' month':' months')),getMonths(b,y))
}
function switchPage(s){section=s;switchMode(true)}
function searchDesk(){
 modal('Search PayFlow','<input type="search" placeholder="Workspace or salary field" id="findPF" autocomplete="off"><div id="matches" class="stack"></div>','');
 let box=$('findPF');box.oninput=()=>{let query=box.value.toLowerCase().trim();let choices=[...names.map((s,i)=>[s,'switchPage('+i+')']),...(excelPayrollAvailable()?[['Excel Payroll','openExcelPayroll()']]:[]),['Payroll register','openRegister()'],['Salary Slip Generator','openClassicFromHeader()'],['Payroll Settings','openRegister(5)'],['MP 7th Pay Matrix','matrixOpen()'],...ids.map(k=>[fields[k],"switchPage(0);focusField('"+k+"')"])];
 $('matches').innerHTML=choices.filter(([n])=>n.toLowerCase().includes(query)||(n==='Excel Payroll'&&('एक्सेल वेतन प्रबंधन xlsx workbook').includes(query))).slice(0,14).map(([n,fn])=>btn(esc(n),"$('modal').close();"+fn)).join('')||'No matching field.'};box.oninput();box.focus()
}
const idigest=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');
function fileType(str){
 let s=str.toLowerCase();return /26as|tax credit statement/.test(s)?3:/annual information statement|taxpayer information summary|\bais\b|\btis\b/.test(s)?2:/itr[- ]?1|sahaj|acknowledg/.test(s)?6:/form\s*(16|130)/.test(s)?0:/pay\s*slip|salary slip|वेतन पर्ची/.test(s)?1:/interest certificate|fixed deposit certificate/.test(s)?4:/loan statement|insurance receipt/.test(s)?5:0
}
function guessMonth(s){
 let m=s.toLowerCase().match(/(?:month|period|pay slip|payslip|salary slip|salary for)\s*[:=-]?\s*(?:of\s+)?(apr|may|jun|jul|aug|sep|oct|nov|dec|jan|feb|mar)/);
 return m?months.findIndex(x=>x.toLowerCase().startsWith(m[1])):-1
}
function missingNums(s){
 let r=numberIN(s).match(/\d[\d,]*(?:\.\d+)?/g)||[];return r.map(x=>Number(x.replaceAll(',','')))
}
function docName(d,i){return masked?'Document '+String(i+1).padStart(2,'0'):esc(d.label)}
function dLabel(d,i,y){return docName(d,i)+' · '+esc(d.kind===1?(periods(y)[d.month]||'Select month'):kindNames[d.kind])}
function getLedger(rows,y,hash,label){
 let h=rows.shift().map(x=>numberIN(x).toLowerCase().trim()),m=h.findIndex(v=>/^(?:month|salary month|pay month|माह|वेतन माह)$/.test(v));ok(m>=0,'Monthly CSV needs a Month column.');ok(new Set(h).size===h.length,'Duplicate column headers.');
 return rows.filter(row=>row.some((v,i)=>i!==m&&v)).map((row,idx)=>{
 ok(row.length===h.length,'Incomplete row '+(idx+2));let text=numberIN(row[m]).toLowerCase().trim();
 let month=months.findIndex(s=>text.includes(s.slice(0,3).toLowerCase()));let mm=text.match(/^(?:(20\d{2})[-/])?(\d{1,2})(?:[-/](20\d{2}))?$/);
 if(mm&&+mm[2]>=1&&+mm[2]<=12)month=(+mm[2]+8)%12;
 let yy=text.match(/20\d\d/);ok(month>=0&&(!yy||periods(y)[month].endsWith(yy[0])),'Check month and year in row '+(idx+2));
 let data={},map={'basic pay':'basic','मूल वेतन':'basic','महंगाई भत्ता':'da','महँगाई भत्ता':'da','गृह भाड़ा भत्ता':'hra','मकान किराया भत्ता':'hra','gross pay':'gross','सकल वेतन':'gross','income tax':'tds','income tax deducted':'tds','आयकर':'tds','professional tax':'pt','gpf':'gpf','other recoveries':'recovery','net pay':'netPaid','employee nps':'employeeNPS','arrears':'arrears','net salary':'netPaid'};
 h.forEach((s,j)=>{if(j===m||!row[j])return;let k=(Object.hasOwn(map,s)?map[s]:null)||ids.find(k=>k.toLowerCase()===s||fields[k].toLowerCase()===s)||nums.find(k=>new RegExp('^(?:'+aliases[k]+')$','i').test(s));
 if(!k||!([...ids,'gpf','employeeNPS','netPaid','recovery','arrears'].includes(k)))return;ok(data[k]===undefined,'Duplicate component in row '+(idx+2));data[k]=ids.slice(0,5).includes(k)?clean(row[j],80):readAmt(numberIN(row[j]))});
 ok(Object.keys(data).some(k=>nums.includes(k)),'Unrecognised pay columns in row '+(idx+2));
 return {hash:hash+'-'+idx,kind:1,label,month,out:data,notes:[],pages:{},unresolved:false}
 })
}
async function batch(input,y,monthly=false){
 let all=Array.from(input);if(busy||!all.length)return;
 if(all.length>32||sum(all.map(f=>f.size))>100*1024*1024)return toast('Use up to 32 files and 100 MB per batch.');
 busy=true;let target=books[y],stamp=revision,seen=new Set(yearDocs(target).map(d=>d.hash)),incoming=[],temp=new Map(),alerts=[];
 function tell(s){importStatus=s;if($('loading'))$('loading').textContent=s;if($('runProgress'))$('runProgress').textContent=s}
 try{
 for(const [i,f] of all.entries()){
 let describe='File '+(i+1);tell(describe+' / '+all.length);
 try{
 ok(f.size<=52428800,'Over 50 MB.');let ext=f.name.split('.').pop().toLowerCase();ok(['csv','pdf','json'].includes(ext),'Unsupported format.');
 let hash=await idigest(await f.arrayBuffer());
 if(seen.has(hash)||Array.from(seen).some(s=>s.startsWith(hash+'-'))){alerts.push(describe+' skipped · duplicate file.');continue}
 let label=f.name.slice(0,130),docs,kind=fileType(label);
 if(ext==='pdf'){
 let result=await pdfRead(f,msg=>tell(describe+' · '+msg),forceScan),a=extract(result.text),pages={};
 result.pageTexts.forEach((s,j)=>{let page=extract(s);for(let k in page.out)if(page.out[k]===a.out[k]&&!pages[k])pages[k]=j+1});
 kind=fileType(label+' '+result.text.slice(0,1500));
 let notes=[...a.notes,...result.ocrNotes].slice(0,50);
 docs=[{out:a.out,hash,kind:monthly&&!kind?1:kind,month:guessMonth(label+' '+result.text.slice(0,700)),label,notes,pages,pdf:true,count:result.pageTexts.length,unresolved:notes.length>0}];
 temp.set(hash,f)
 }else{
 let raw=await f.text();ok(raw.length<=4000000,'Split this data file.');let rows=ext==='csv'?csvRows(raw.replace(/^\ufeff/,'')):null;
 if(rows)ok(rows.length<201,'Use a single year of monthly rows.');if(rows&&rows[0].some(x=>/^(month|salary month|pay month|माह|वेतन माह)$/i.test(x)))docs=getLedger(rows,y,hash,label);
 else{
 let a=structuredInput(raw,ext==='csv');
 if(a.restored){let sy=sourceYear(a.restored.v.year);ok(sy===-1||sy===y,'Restore into the matching tax year.');ok(stamp===revision,'Inputs changed. Retry.');ok(all.length===1,'Restore JSON separately.');if(!confirm('Restore this personal worksheet and replace the selected year?'))return;
 yr=y;checkpoint('Worksheet restored');books[y]=a.restored;touch();taxGo(0);return}
 docs=[{hash,kind:monthly?1:kind,label,out:a.out,notes:a.notes,pages:{},month:-1,unresolved:a.notes.length>0}]
 }}
 for(let d of docs){
 let sy=sourceYear(d.out.year);
 if(sy>=0&&sy<2&&sy!==y&&all.length===1&&docs.length===1&&confirm(uiMessage('This statement is for '+years[sy]+'. Switch to that year?','यह दस्तावेज़ '+years[sy]+' का है। क्या उस वर्ष में जाएँ?'))){
 y=sy;target=books[y];ok(!yearDocs(target).some(q=>q.hash===d.hash),'Duplicate in that year.')
 }
 if(d.out.year&&sy===-1){d.unresolved=true;d.notes.push('Check the document year manually.')}
 ok(sy===-1||sy===y,'Wrong tax year. Import into the matching year.');
 let pan=String(d.out.pan||'').toUpperCase(),existing=[target.v.pan,...yearDocs(target).map(v=>v.out.pan),...incoming.map(v=>v.out.pan),...docs.map(v=>v.out.pan)].filter(Boolean);
 ok(!pan||existing.every(v=>String(v).toUpperCase()===pan),'PAN differs from the selected taxpayer. Keep records separate.');
 if(!Object.keys(d.out).length){d.notes.push('No reliable matches. Check the source and enter amounts manually.');d.unresolved=true}
 if(d.kind===1&&d.month<0)d.unresolved=true;
 }
 ok(incoming.length+docs.length+yearDocs(target).length<=80,'Maximum 80 documents per tax year.');
 for(let d of docs){seen.add(d.hash);incoming.push(d)}
 }catch(err){alerts.push(describe+' · '+(err.message||'Could not read.').slice(0,155))}
 }
 if(books[y]!==target||stamp!==revision){toast('Inputs changed. Import cancelled to protect your changes.');return}
 if(!inTax)switchMode(true);yr=y;activeDoc=yearDocs(target).length;sourceFocus='';
 if(incoming.length){checkpoint('Imported '+incoming.length+' records for review');target.docs=yearDocs(target).concat(incoming);for(let [k,v] of temp)filesHere.set(k,v);touch()}
 importStatus=incoming.length+' added for review. '+alerts.join(' ');taxGo(5)
 }finally{busy=false}
}
function chooseDoc(i,k=''){activeDoc=i;sourceFocus=k;taxGo(5)}
function docEdit(i,k,v){
 let d=book().docs[i];checkpoint('Updated evidence');if(k==='unresolved'&&d.kind===1&&d.month<0)return toast('Choose a salary month first.');d[k]=v;if(k!=='unresolved')d.unresolved=true;touch();draw()
}
function removeDoc(i){
 if(!confirm('Remove this source from comparisons? Already copied amounts stay in your worksheet for review.'))return;
 checkpoint('Removed document');book().docs.splice(i,1);activeDoc=0;sourceFocus='';touch();draw()
}
function buckets(b){
 let ds=yearDocs(b),out=[],byMonth=new Map(),duplicates=new Set();
 for(let [i,d] of ds.entries()){
 if(d.kind!==1){out.push({title:kindNames[d.kind]+' · '+(i+1),out:d.out,refs:[i],kind:d.kind});continue}
 if(d.month<0)continue;if(byMonth.has(d.month))duplicates.add(d.month);else byMonth.set(d.month,i)
 }
 let refs=Array.from(byMonth.values()),s={};
 if(refs.length&&!duplicates.size){
 for(let k of moneyFields){let vals=refs.map(i=>ds[i].out[k]);if(vals.every(v=>v!==undefined))s[k]=Math.round(sum(vals)*100)/100}
 out.unshift({title:'Slips · '+refs.length+'/12 months',out:s,refs,kind:1})
 }
 return {out,duplicates,byMonth}
}
function reviewSources(b){
 let {out,duplicates}=buckets(b),rows=[];
 for(let k of ids){
 let candidates=out.map((r,j)=>({r,j})).filter(({r})=>r.out[k]!==undefined);
 if(!candidates.length)continue;
 let value=has(b,k)?nums.includes(k)?valN(b,k):b.v[k]:undefined;
 let conflict=new Set([...candidates.map(t=>t.r.out[k]),value].filter(v=>v!==undefined)).size>1;
 rows.push({k,value,conflict,candidates})
 }
 return {out,duplicates,rows}
}
function adopt(){
 let b=book(),{rows,out}=reviewSources(b),updates=[];
 for(let {k} of rows){
 let el=$('copy-'+k);if(!el||el.value==='')continue;
 let r=out[+el.value];if(r.kind===1&&r.refs.length<12&&!$('partialOkay')?.checked)return toast('Confirm the partial-year total before using it.');
 if(nums.includes(k)&&r.out[k]>100000000)return toast('Amount exceeds the supported input range.');
 updates.push([k,r])
 }
 if(!updates.length)return toast('Choose at least one field to copy.');
 checkpoint('Copied '+updates.length+' reviewed fields');
 for(let [k,r] of updates){b.v[k]=r.out[k];b.units[k]=false;b.origin[k]='reviewed';b.links??={};b.links[k]=r.refs.map(i=>b.docs[i].hash)}
 b.source='Review';b.imported=true;b.monthly=false;b.notes=['Amounts copied from reviewed sources. Check 80C inclusion, employer NPS and any partial-year totals.'];touch();taxGo(0)
}
function selectClean(){
 let {rows}=reviewSources(book());for(let {k,value,conflict,candidates} of rows){
 let c=candidates.find(({r})=>r.kind!==1||r.refs.length===12);
 if(!conflict&&value===undefined&&c)$('copy-'+k).value=c.j
 }
}
const fact=(v,k)=>v===undefined?'—':typeof v==='number'?rs(v):esc(maskValue(v,k));

async function relink(f){
 if(!f)return;let d=yearDocs()[activeDoc];if(await idigest(await f.arrayBuffer())!==d.hash)return toast('Select the unchanged original PDF.');filesHere.set(d.hash,f);draw()
}
async function showPage(){
 let d=yearDocs()[activeDoc],f=filesHere.get(d.hash),target=$('pdfCanvas'),i=+$('pgNum').value,field=sourceFocus;
 if(!Number.isInteger(i)||i<1||i>d.count)return toast('Check page number.');
 let job;try{
 target.textContent='Rendering locally';let lib=await pdfEngine();job=lib.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,disableFontFace:true,useWorkerFetch:false});job.onPassword=fn=>{let s=prompt('PDF password');if(s===null)job.destroy();else fn(s)};
 let pdf=await job.promise,page=await pdf.getPage(i),unit=page.getViewport({scale:1}),scale=Math.min(2.2,Math.sqrt(3200000/unit.width/unit.height)),vp=page.getViewport({scale}),canvas=document.createElement('canvas');canvas.width=vp.width;canvas.height=vp.height;
 let ctx=canvas.getContext('2d');await page.render({canvasContext:ctx,viewport:vp}).promise;
 let text=await page.getTextContent(),n=d.out[field],hits=0;ctx.fillStyle='rgba(255,208,30,.5)';
 for(let item of text.items){if(!item.str||n==null)continue;let match=typeof n==='number'?missingNums(item.str).includes(n):item.str.includes(n);if(!match)continue;
 let [x,y]=vp.convertToViewportPoint(item.transform[4],item.transform[5]);ctx.fillRect(x,y-item.height*scale,item.width*scale,item.height*scale*1.2);hits++}
 target.replaceChildren(canvas);let line=document.createElement('small');line.textContent=hits?hits+' matching text areas. Verify the row label.':'No selectable match. Check the page visually.';target.prepend(line);
 }catch{target.textContent='Preview failed. Open the original locally.'}finally{if(job)await job.destroy().catch(()=>{})}
}


function ledgerTemplate(){
 let h=['Month','Basic Pay','DA','HRA','Gross','TDS','Employee EPF','GPF','Other Recoveries','Arrears','Net Pay'];
 csv('Monthly_pay_'+(2025+yr)+'.csv',[h,...periods(yr).map(s=>[s,...h.slice(1).map(()=>'')])])
}
const tasks=['Matched identity, year and income sources','Verified AIS / TIS and bank interest','Checked claim limits and retained receipts','Confirmed applicable return and regime','Validated refund bank account','Checked portal tax, interest and payments','Submitted return and saved acknowledgement','Completed e-verification'];
function checkItem(i,v){let b=book();checkpoint('Checklist · '+tasks[i]);(b.done??={})[i]=v;touch(false);draw()}
function exportChanges(){csv('Activity.csv',[['Year','Time (UTC)','Action'],...(book().events||[]).map(t=>[years[yr],t.at,t.msg])])}

function updatePlan(k,v,limit=1e8){
 let n;try{n=readAmt(v||'0');ok(n<=limit,'Maximum '+limit)}catch(e){toast(e.message);draw();return}
 checkpoint('Scenario · '+k);(book().plan??={})[k]=n;touch(false);draw()
}
function planBox(k,l,max=1e8){
 return `<label>${l}<input inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0" value="${prefs(book())[k]??''}" onchange="updatePlan('${k}',this.value,${max})"></label>`
}
function forecast(b,y){
 let p=prefs(b),m=getMonths(b,y),extra=(p.extra||0)+(p.raise||0)*m+(p.arr||0);
 let sim=structuredClone(b);sim.v.gross=compute(b,y).cash+(b.inc?valN(b,'er'):0)+extra;sim.units.gross=false;
 return {extra,m,...pair(sim,y)}
}
function annualGoal(p){
 let r=(p.rate||0)/1200,t=Math.round((p.years||0)*12),growth=Math.pow(1+r,t);
 return (p.corpus||0)*growth+(p.sip||0)*(r?(growth-1)/r:t)
}
function ranked(b,y){
 let {o,n,win,room}=pair(b,y);
 let rows=[['80C',150000-o.c,'c','Check eligible payments and lock-in'],['Personal NPS',50000-o.nps,'nps','Retirement lock-in'],['Health insurance',o.selfCap-Math.min(o.x.health,o.selfCap),'health','Eligible premium only'],['Parents’ cover',o.parentCap-Math.min(o.x.parents,o.parentCap),'parents','Eligible premium only']].map(([title,a,k,desc])=>{
 let alt=structuredClone(b);alt.units[k]=false;alt.v[k]=o.x[k]+a;return [title,a,win.total-pair(alt,y).win.total,desc]
 });
 let shift=room*getMonths(b,y);
 rows.push(['Employer NPS',shift,Math.max(0,win.total-compute(b,y,false,shift).total),'New regime · subject to approval']);
 return rows.filter(t=>t[1]>0).sort((a,b)=>b[2]-a[2])
}
function opportunities(b){
 if(!ready(b)||outside(b)||!yr)return '';
 return wrap(`<h2>Tax-saving options</h2><p class="note">Each row tests one change against the current lower tax. Savings are independent and cannot be added. Review existing eligible expenses first. Amounts shown are limits, not spending targets.</p><div class="scroll"><table><thead><tr><th>Option</th><th>Unused limit</th><th>Tax saved</th><th>Cash cost after saving</th></tr></thead><tbody>${ranked(b,yr).map(([t,a,s,l])=>`<tr><td>${t}<small>${l}</small></td><td>${rs(a)}</td><td>${rs(s)}</td><td>${rs(a-s)}</td></tr>`).join('')||'<tr><td colspan="4">No unused allowance modelled</td></tr>'}</tbody></table></div>`,'stack')
}



function govSet(key,value){
 let b=book();checkpoint('Pay matrix · '+key);(b.govPlan??={})[key]=value;touch(false);draw()
}
function payCalc(g){
 let a=(g.matrix||'').trim().split(/[\s,;]+/).map(Number);
 if(!g.base||!a.every((v,i)=>Number.isSafeInteger(v)&&v>0&&v<=1e7&&(!i||v>a[i-1])))return null;
 if(g.event&&!g.target)return null;let i=a.indexOf(g.base),j=g.event? a.findIndex(x=>x>=(g.target||g.base)):i+1;
 if((!g.event&&i<0)||j<0||j>=a.length)return null;
 let next=a[j],gross=v=>v+Math.round(v*(g.da||0)/100)+Math.round(v*(g.hra||0)/100);
 return {next,cell:j+1,gross:gross(next),delta:gross(next)-gross(g.base)}
}

const vaultKey='pf-encrypted-2';
let vault=null,vaultRaw='',saveTimer,saveQueue=Promise.resolve(),dirty=false,locking=false,lastActivity=Date.now(),vaultState='',vaultBusy=false;
function encodeBytes(x){let s='';for(let b of new Uint8Array(x))s+=String.fromCharCode(b);return btoa(s)}
function decodeBytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function derive(pass,salt){
 let source=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(v,data){
 let iv=crypto.getRandomValues(new Uint8Array(12));
 return JSON.stringify({format:'PayFlow2',salt:encodeBytes(v.salt),iv:encodeBytes(iv),data:encodeBytes(await crypto.subtle.encrypt({name:'AES-GCM',iv},v.key,new TextEncoder().encode(data)))})
}
async function unseal(pass,raw){
 let o=JSON.parse(raw),salt=decodeBytes(o.salt),iv=decodeBytes(o.iv);ok(o.format==='PayFlow2'&&salt.length===16&&iv.length===12,'Check backup type');
 let key=await derive(pass,salt),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,decodeBytes(o.data)),data=JSON.parse(new TextDecoder().decode(plain));
 checkDB(data.db);ok(data.books.length===2&&[0,1].includes(data.yr),'Invalid years');
 for(let b of data.books){
 restorePersonal(b);ok(Array.isArray(yearDocs(b))&&yearDocs(b).length<=80,'Bad source data');
 for(let d of yearDocs(b)){ok(Number.isInteger(d.kind)&&d.kind>=0&&d.kind<7&&Number.isInteger(d.month)&&d.month>=-1&&d.month<12&&Object.values(d.pages).every(Number.isSafeInteger)&&(!d.pdf||Number.isSafeInteger(d.count)),'Bad document');}
 ok(Number.isFinite(b.shift)&&(!b.remaining||Number.isInteger(b.remaining)&&b.remaining>0&&b.remaining<=12),'Bad period')
 }
 return {v:{key,salt},data}
}
function existingVault(){try{return localStorage.getItem(vaultKey)||''}catch{return ''}}
function saving(msg){vaultState=msg;for(let el of document.querySelectorAll('.saveState'))el.textContent=msg}
function scheduleVault(){
 if(!vault||locking)return;
 dirty=true;clearTimeout(saveTimer);saving('Saving');saveTimer=setTimeout(flushVault,450)
}
function flushVault(){
 clearTimeout(saveTimer);if(!vault)return Promise.resolve(false);
 const v=vault,i=++saveId,plain=JSON.stringify({db,books,yr});
 saveQueue=saveQueue.then(async()=>{
 let raw=await seal(v,plain);if(v!==vault)return false;
 const write=()=>{ok(existingVault()===vaultRaw,'Vault changed in another tab. Save a separate backup.');localStorage.setItem(vaultKey,raw);vaultRaw=raw};
 if(globalThis.navigator?.locks)await navigator.locks.request(vaultKey,write);else write();
 if(i===saveId){dirty=false;saving('Saved on device')}return true
 }).catch(e=>{dirty=true;saving('Save failed');toast(e.message||'Check device storage.');return false});
 return saveQueue
}
async function vaultAction(mode){
 if(vaultBusy)return;vaultBusy=true;
 try{
 let pass=$('secret')?.value,raw=existingVault(),next,restored;if(busy)throw Error('Finish importing first.');
 if(mode==='new'){
 throw Error('New encrypted autosave is no longer available.');
 }else{
 let fromFile=mode==='file';
 if(fromFile){let f=$('restorePF').files[0];ok(f&&f.size<15000000,'Select a PayFlow encrypted backup under 15 MB.');raw=await f.text()}
 if(!confirm('Replace this session, including payroll and both tax years? Unsaved work will be lost.'))return;
 let result=await unseal(pass,raw);next=result.v;restored=result.data;
 if(fromFile&&existingVault())return void ($('err').textContent='An encrypted workspace already exists. Export and remove it before restoring a different backup.')
 }
 if(existingVault()!==(mode==='open'?raw:''))throw Error('Local vault changed. Reopen the vault menu.');
 if(restored){books=restored.books;yr=restored.yr;historyStack.length=forwardStack.length=0;filesHere.clear();masked=true;drafts={};section=0;revision++;replace(restored.db)}
 vault=next;vaultRaw=existingVault();lastActivity=Date.now();$('modal').close();$('modal').replaceChildren();render();draw();await flushVault()
 }catch(e){$('err').textContent=mode==='new'?e.message:'Could not unlock. Verify the passphrase, backup and available storage.'}finally{vaultBusy=false}
}
async function exportVault(){
 if(!vault)return;try{saveFile('PayFlow-encrypted.pfv',await seal(vault,JSON.stringify({db,books,yr})),'application/octet-stream')}catch{toast('Backup failed. Please check storage.')}
}
function removeVault(){
 if(!vault&&!confirm('This vault is locked. Deleting an encrypted copy cannot be undone.'))return;if(!confirm('Permanently delete this device’s encrypted copy? Download a backup first. An open session will stay in memory.'))return;
 if(vault&&existingVault()!==vaultRaw)return toast('This device copy changed in another tab.');
 localStorage.removeItem(vaultKey);clearTimeout(saveTimer);vault=null;vaultRaw='';dirty=false;$('modal').close();render();draw()
}
async function lockDesk(){
 if(locking||!vault)return;locking=true;document.documentElement.style.visibility='hidden';
 if(await flushVault()){location.reload();return}
 locking=false;document.documentElement.style.visibility='';lastActivity=Date.now();vaultMenu();$('err').textContent='Lock paused because saving failed. Download your encrypted backup, then close this tab.'
}
function vaultMenu(){
 let stored=existingVault();
 modal('Recover saved data',`<p>Recover an existing protected workspace using its original passphrase. New encrypted autosave is no longer offered. Keep downloaded backups private.</p>
 ${vault?`<div class="row">${btn('Download encrypted backup','exportVault()','primary')+btn('Lock now','lockDesk()')}</div><small>Auto-lock after 10 minutes without activity. Finish print edits first.</small>`:
 `<label>Passphrase<input type="password" autocomplete="off" id="secret" maxlength="256"></label>${stored?btn('Unlock saved workspace',"vaultAction('open')",'primary'):''}<hr><label>Encrypted backup<input type="file" accept=".pfv" id="restorePF"></label>${btn('Restore backup',"vaultAction('file')")}`}
 ${stored?btn('Delete device copy','removeVault()','flat'):''}<small>PBKDF2-SHA256 · AES-256-GCM · No online account</small>`,'');
 $('form').onsubmit=e=>e.preventDefault()
}
function deskKeys(){
 window.addEventListener('beforeunload',e=>{if(vault&&dirty){e.preventDefault();e.returnValue=''}});
 for(let k of ['keyup','pointerdown','wheel','input'])window.addEventListener(k,()=>{lastActivity=Date.now()},{passive:true});
 setInterval(()=>{if(vault&&Date.now()-lastActivity>=600000)lockDesk()},5000);
 window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!$('modal').open){e.preventDefault();searchDesk()}});
}
function deskBar(){
 return `<div class="row between toolsPF"><div class="row">${btn('⌕  Search (Ctrl+K)','searchDesk()')+btn('↶  Undo','revert(false)')+btn('↷  Redo','revert(true)')}</div><div class="row">${vault?'<small class="saveState">'+esc(vaultState)+'</small>'+btn('Lock now','lockDesk()'):''}</div></div>`
}


Object.assign(HI,{
'Recover saved data':'सहेजा हुआ डेटा वापस लाएँ','Restore previous backup':'पुराना बैकअप वापस लाएँ','Your data stays in this browser. Nothing is uploaded. Download a backup before closing.':'आपका डेटा सिर्फ़ इसी ब्राउज़र में रहता है। इसे कहीं भेजा नहीं जाता। बंद करने से पहले बैकअप डाउनलोड कर लें।','Reconcile':'मिलान','Filing':'रिटर्न दाख़िला','Finances':'वित्त योजना','Govt pay':'सरकारी वेतन','Government pay':'सरकारी वेतन','Filing & credits':'रिटर्न और कर क्रेडिट','Source reconciliation':'दस्तावेज़ों का मिलान','Financial planning':'वित्तीय योजना','⌕  Search (Ctrl+K)':'खोजें · Ctrl K','Search PayFlow':'PayFlow में खोजें','Workspace or salary field':'कार्यस्थान या वेतन का विवरण','Undo':'पिछला बदलाव हटाएँ','Redo':'फिर से लागू करें','Encrypted vault':'सुरक्षित भंडार','Lock now':'लॉक करें','Choose files':'फ़ाइलें चुनें','Monthly CSV':'मासिक CSV','Verify tax credits':'कर क्रेडिट जाँचें','Confirm your inputs':'भरी हुई जानकारी की पुष्टि करें','Add gross, basic and TDS':'सकल वेतन, मूल वेतन और टीडीएस भरें','Tax-saving options':'कर बचत के विकल्प','Cash cost after saving':'बचत के बाद ख़र्च','Unused limit':'शेष सीमा','Option':'विकल्प','Filing checklist':'रिटर्न की जाँच सूची','Credits reviewed':'कर क्रेडिट की जाँच पूरी','Check worksheet':'आँकड़े जाँचें','Recent changes':'हाल के बदलाव','Export activity':'बदलाव की सूची सहेजें','View diagnostics':'त्रुटियाँ देखें','Compare years':'वर्षों की तुलना','Monthly cash flow':'मासिक आय और ख़र्च','Bills and EMIs':'बिल और किस्तें','Retirement saving':'सेवानिवृत्ति की बचत','Available after expenses':'ख़र्च के बाद शेष','Living expenses / month':'मासिक घरेलू ख़र्च','EMIs / month':'मासिक किस्तें','Liquid reserve':'तुरंत उपलब्ध बचत','Reserve coverage':'ख़र्च के लिए बचत','Bonus, arrears and salary growth':'बोनस, बकाया और वेतन वृद्धि','Additional bonus':'अतिरिक्त बोनस','Additional taxable arrears':'अतिरिक्त कर योग्य बकाया','Monthly taxable increase':'मासिक कर योग्य वृद्धि','Future eligible pay periods':'शेष पात्र वेतन माह','Additional pay':'अतिरिक्त वेतन','Revised old tax':'पुरानी व्यवस्था में संशोधित कर','Revised new tax':'नई व्यवस्था में संशोधित कर','Retirement projection':'सेवानिवृत्ति का अनुमान','Opening retirement fund':'अभी तक जमा राशि','Monthly investment':'मासिक निवेश','Assumed annual return %':'अनुमानित वार्षिक प्रतिफल %','Investment years':'निवेश की अवधि (वर्ष)','MP · monthly pay register':'मध्य प्रदेश · मासिक वेतन पंजी','Import slips':'वेतन पर्चियाँ जोड़ें','Compare sources':'स्रोतों का मिलान','7th pay matrix · scenario':'सातवें वेतनमान में संभावित बदलाव','Pay event':'वेतन में बदलाव','Effective month':'प्रभावी माह','Current monthly basic':'वर्तमान मासिक मूल वेतन','Annual increment':'वार्षिक वेतन वृद्धि','Promotion':'पदोन्नति','Arrears already paid':'पहले मिले एरियर','Recovery in period':'अवधि में वसूली','Ordered level cells':'वेतन स्तर की सेल क्रम से भरें','Order reference and rate dates':'आदेश का संदर्भ और दर की तारीख़ें','Compare source documents':'मूल दस्तावेज़ों का मिलान','No sources for this year':'इस वर्ष के लिए दस्तावेज़ नहीं हैं','Source type':'दस्तावेज़ का प्रकार','Salary month':'वेतन माह','Mark reviewed':'जाँच पूरी हुई','Remove':'हटाएँ','Locate a value':'राशि खोजें','View original':'मूल पन्ना देखें','Select unambiguous blanks':'बिना मतभेद वाली खाली प्रविष्टियाँ चुनें','Apply selected values':'चुनी गई जानकारी लागू करें','Keep worksheet':'पहले का मान रखें','Back to worksheet':'फ़ॉर्म पर लौटें','Check difference':'अंतर जाँचें','Source':'स्रोत','Monthly difference':'मासिक अंतर','Passphrase':'पासफ़्रेज़','Enable encrypted autosave':'अपने आप सुरक्षित सहेजना चालू करें','Unlock saved workspace':'सहेजा हुआ काम खोलें','Restore backup':'बैकअप से वापस लाएँ','Repeat for a new vault':'नए भंडार के लिए पासफ़्रेज़ दोहराएँ','Encrypted backup':'एन्क्रिप्टेड बैकअप','Delete device copy':'इस डिवाइस से हटाएँ','Download encrypted backup':'एन्क्रिप्टेड बैकअप डाउनलोड करें','Saved on device':'डिवाइस पर सहेजा गया','Save failed':'सहेजा नहीं जा सका','Saving':'सहेजा जा रहा है','Encrypted autosave':'एन्क्रिप्टेड रूप में अपने आप सहेजना','Your data stays in this browser. Nothing is uploaded. Save before closing or enable encrypted autosave.':'आपका डेटा सिर्फ़ इसी ब्राउज़र में रहता है। इसे कहीं भेजा नहीं जाता। बंद करने से पहले सहेज लें या एन्क्रिप्टेड रूप में अपने आप सहेजना चालू करें।','Save payroll and both tax years in this browser with a private passphrase. Salary slip drafts, recorded slip months, PDF originals and print edits stay in memory. Save slips separately before locking. Back up before clearing browser storage. Lost passphrases cannot be recovered.':'अपना पासफ़्रेज़ बनाकर वेतन और दोनों वर्षों की जानकारी इसी ब्राउज़र में सहेजें। मूल PDF और प्रिंट में किए बदलाव सहेजे नहीं जाते। ब्राउज़र का डेटा मिटाने से पहले बैकअप लें। पासफ़्रेज़ खोने पर डेटा वापस नहीं मिलेगा।',
'I matched TDS and other credits to official statements and payment receipts, including any differences.':'मैंने टीडीएस और अन्य क्रेडिट का मिलान सरकारी विवरण और रसीदों से किया है और सारे अंतर जाँच लिए हैं।',
'Choose one or more documents. Your worksheet stays intact until you approve individual amounts.':'एक या अधिक दस्तावेज़ चुनें। आपके चुने बिना कोई राशि फ़ॉर्म में नहीं बदलेगी।','I understand partial-year totals are actuals, not full-year projections.':'मैं समझता हूँ कि आंशिक अवधि का योग पूरे साल का अनुमान नहीं है।',
'Matched identity, year and income sources':'पहचान, वर्ष और आय के स्रोतों का मिलान किया','Verified AIS / TIS and bank interest':'AIS / TIS और बैंक ब्याज जाँचा','Checked claim limits and retained receipts':'दावे की सीमा जाँची और रसीदें रखीं','Confirmed applicable return and regime':'लागू फ़ॉर्म और कर व्यवस्था की पुष्टि की','Validated refund bank account':'रिफ़ंड के लिए बैंक खाता सत्यापित किया','Checked portal tax, interest and payments':'पोर्टल पर कर, ब्याज और भुगतान जाँचे','Submitted return and saved acknowledgement':'रिटर्न जमा किया और पावती सहेजी','Completed e-verification':'ई-सत्यापन पूरा किया'
})


function correctSource(i){
 let d=yearDocs()[i],k=$('sourceKey').value,a=$('sourceValue').value.trim();
 if(!a)return toast('Enter the amount shown in the document.');
 guard(()=>{let n=readAmt(a);checkpoint('Transcribed '+fields[k]);d.out[k]=n;d.manual??={};d.manual[k]=true;delete d.pages[k];d.unresolved=true;sourceFocus=k;touch();draw()})
}
function sourceEditor(i){
 let d=yearDocs()[i];return `<details><summary>Enter or correct a source amount</summary><div class="stack"><small>Use the period on the original. A correction changes the comparison only. Apply it separately to the worksheet.</small><label>Field<select id="sourceKey">${nums.map(k=>`<option value="${k}" ${sourceFocus===k?'selected':''}>${fields[k]}</option>`).join('')}</select></label><label>Amount<input id="sourceValue" maxlength="18" inputmode="decimal"></label>${btn('Update evidence','correctSource('+i+')')}</div></details>`
}



const taxRoutes=['tax.html','tax.html#diagnostics','tax.html#optimizer','tax.html#years','print.html','tax.html#reconcile','tax.html#filing','tax.html#finances','tax.html#government','index.html'];
const payRoutes=['payroll.html','payroll.html#planner','print.html#payroll','payroll.html#audit','salary.html','settings.html','paymatrix.html'];
let routeReady=false;
function routeName(){
 const name=location.pathname.split('/').pop()||'index.html';
 return location.protocol==='file:'?(location.hash.slice(1)||name):name+location.hash
}
function syncRoute(){
 if(!routeReady)return;
 const path=inTax?taxRoutes[section]:payRoutes[page];
 if(!path||routeName()===path)return;
 const url=location.protocol==='file:'?'#'+path:path;
 try{history.pushState(null,'',url)}catch{}
}
function visitRoute(){
 routeReady=false;
 const path=routeName(),p=payRoutes.indexOf(path),t=taxRoutes.indexOf(path);
 if(p>=0)openRegister(p);
 else{section=t>=0?t:0;switchMode(true)}
 routeReady=true
}
function startRoutes(){
 if(location.protocol==='file:'&&!document.documentElement.hasAttribute('data-entry')&&!location.hash){section=9;draw()}
 else visitRoute();
 routeReady=true;
 window.addEventListener('popstate',()=>{if($('modal').open)$('modal').close();visitRoute()})
}

if(typeof document.querySelector==='function'){initApp();startRoutes()}


