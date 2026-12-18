'use strict';

function classicActionIcon(en,hi,action,svg,primary=false){
 const label=classicLabel(en,hi);
 return '<button type="button" class="sPreviewIcon'+(primary?' primary':'')+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" onclick="'+action+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg+'</svg></button>';
}
function classicPreviewActions(){
 return '<div class="sPreviewActions" role="group" aria-label="'+esc(classicLabel('Salary slip actions','वेतन पर्ची के विकल्प'))+'">'+
 classicActionIcon('Record verified month','सत्यापित माह दर्ज करें','recordClassic()','<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M7 2v4M17 2v4M3 9h18m-13 6 3 3 5-6"/>',true)+
 classicActionIcon('Download HTML salary slip','HTML वेतन पर्ची डाउनलोड करें','downloadClassic()','<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>')+
 classicActionIcon('Print / Save as PDF','प्रिंट / PDF सहेजें','printClassic()','<path d="M6 8V3h12v5M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6zM18 12h1"/>')+
 '</div>';
}

function classicWorkspace(){
 const details=labels=>Object.entries(labels).map(([k,v])=>classicField(k,v)).join('');
 const money=(title,labels,keys,id)=>`<div><h3>${title}</h3>${details(labels)}<div class="sTotal"><b>Total ${id==='sGross'?'Gross':'Deductions'}</b><b id="${id}"></b></div></div>`;
 const earn={basic:'Basic Salary',da:'Dearness Allowance (DA)',hra:'House Rent Allowance (HRA)',med:'Medical Allowance',conv:'Conveyance Allowance',extra:'Other Earnings',dp:'DP',ir:'IR'};
 const cut={pf:'Provident Fund (PF)',tds:'Income Tax (TDS)',pt:'Professional Tax',vpf:'Voluntary PF',gi:'Group Insurance',lnpf:'Loan (LN.PF)',misc:'Misc. Deductions',nps:'Employee NPS'};
 const more=Object.fromEntries(Object.entries(classicCut).filter(([k])=>!(k in cut)));
 return `<div class="slipGrid"><div class="sLeft">
 <section class="glass" id="slipDrop"><div class="row between"><h3>Import & Auto-Fill</h3><span class="sReady">✓ Local parsing ready</span></div>
 <div class="sUpload"><svg width="70" height="72" viewBox="0 0 70 72" aria-hidden="true"><g fill="#deeaff" stroke="#2866d9" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"><path d="M47 60H11Q6 60 6 55V12Q6 7 11 7H32L48 23V40M32 7V23H48M17 35H36M17 45H29"/></g><circle cx="47" cy="53" r="15" fill="#2866d9" stroke="white" stroke-width="3"/><path d="M47 60V47M41 53L47 47L53 53" stroke="white" stroke-width="2.5" fill="none"/></svg><div><h2>Drop PDF or Scanned Slip here</h2><p>PDF up to 50 MB · PNG, JPEG, WebP up to 15 MB · Excel (.xlsx) or CSV</p>
 <div class="row"><button class="primary" onclick="document.getElementById('sFile').click()">＋ Choose File</button><input hidden type="file" id="sFile" accept=".pdf,.xlsx,.csv,image/png,image/jpeg,image/webp" onchange="readClassic(this.files[0]);this.value=''">
 ${btn('Clear slip','resetClassic()','flat')+btn(classicMasked?'Show details':'Mask details','toggleClassicMask()','flat')+btn('Load sample','slipSample()','flat')}</div></div></div>
 <div id="classic-status" role="status"></div><div id="classic-import">${classicImportPanel()}</div></section>
 <section class="glass"><h3>Employee & Month Details</h3><div class="classic-form">${details({org:'Employer Name',name:'Employee Name',code:'Employee Code',role:'Designation',scale:'Grade',gp:'PB',month:'Salary Month',days:'Working Days',pan:'PAN',bank:'Bank Name',account:'A/c No.'})}</div></section>
 <section class="glass"><div class="sMoney">${money('Earnings & Allowances',earn,null,'sGross')}${money('Deductions',cut,null,'sCut')}</div><details ${Object.keys(more).some(k=>classic[k])?'open':''}><summary>Other deductions</summary><div class="classic-form">${details(more)}</div></details></section>
 <details class="glass" open><summary>Additional Figures as Printed</summary><div class="classic-form">${details(classicPrinted)}</div><small>For reference only. These do not change net salary.</small></details></div>
 <div class="sRight glass"><div class="row between sBar sPreviewHead"><h3>Live Pay Slip Preview</h3>${classicPreviewActions()}</div>
 <div class="classic-preview" id="classic-preview"></div><p id="classic-math" aria-live="polite"></p>
 <details class="sBar"><summary>Monthly TDS & recorded slips</summary><div id="classic-tracker"></div>${btn('Save slip backup','backupClassic()')}</details></div></div>`
}

function classicPaper(s){
 const m=classicMonth(s),t=classicTotals(s);
 const left=Object.entries(classicEarn),right=Object.entries(classicCut),printed=Object.entries(classicPrinted);
 const field=k=>esc(s[k]??'');
 const row=pair=>'<div class="cl-line"><span>'+esc(pair[1])+'</span><b>'+classicNum(amountClassic(s[pair[0]]))+'</b></div>';
 const recorded=pair=>'<div class="cl-line"><span>'+esc(pair[1])+'</span><b>'+(String(s[pair[0]]??'').trim()!==''?classicNum(amountClassic(s[pair[0]])):'—')+'</b></div>';
 const total=(label,amount)=>'<div class="cl-line"><span>'+label+'</span><b>'+classicNum(amount)+'</b></div>';
 const headerMonth=m?m.caption.split(' ')[0].toUpperCase()+' - '+m.year:'';
 return '<article class="paper classic-paper"><header><strong>'+(s.org?'['+field('org')+']':'')+'</strong><b>PAY-SLIP</b><strong>'+esc(headerMonth)+'</strong></header><div class="cl-id"><div>'+field('bank')+' A/c No.: '+esc(classicPersonal('account',s))+'<br>PAN NO: '+esc(classicPersonal('pan',s))+'</div><div>Employee Code: '+field('code')+'</div></div><div class="cl-id cl-rule"><div>Name of Employee: '+field('name')+'<br>Designation: '+field('role')+'</div><div>BASIC: '+(String(s.basic??'').trim()?classicNum(amountClassic(s.basic)):'')+'<br>Grade: '+field('scale')+' &nbsp; PB: '+field('gp')+'</div></div><div class="cl-table"><div><h3>Allowances'+(s.days?' : '+field('days')+' Days':'')+'</h3>'+left.map(row).join('')+'</div><div><h3>Deductions</h3><div class="cl-ded"><div>'+right.slice(0,8).map(row).join('')+'</div><div>'+right.slice(8).filter(([k])=>k!=='nps'||s.nps).map(row).join('')+total('Total',t.cut)+'</div></div></div></div><div class="cl-id cl-rule cl-totals"><div>'+total('Gross',t.gross)+'</div><div>'+printed.slice(0,2).map(recorded).join('')+'</div><div>'+total('Net salary',t.net)+recorded(printed[2])+(String(s.er??'').trim()?recorded(printed[3]):'')+'</div></div><footer>Generated from entered figures · Not a payment receipt or employer certification</footer></article>';
}

function classicRefresh(){
 const view=$('classic-preview'),slot=$('classic-tracker'),summary=$('classic-math');if(!view||!summary||!slot)return;
 const m=classicMonth(classic);
 try{
  $('slipDate').textContent=m?m.caption+' · FY '+m.fy+'–'+String(m.fy+1).slice(-2):'Select month';
  $('sGross').textContent=$('sCut').textContent='—';
  const t=classicTotals(classic);$('sGross').textContent=classicFormat(t.gross);$('sCut').textContent=classicFormat(t.cut);view.innerHTML=classicPaper(classic);
  const monthTds=classic.tds?.trim()?classicFormat(t.tds):'—';
  const shown=(k,p)=>classicLabel(k[0],k[1])+' '+classicFormat(p);
  summary.textContent=shown(['Gross','Gross Pay'],t.gross)+' · '+shown(['Deductions','कुल कटौती'],t.cut)+' · '+shown(['Net pay','Net Pay'],t.net)+' · '+classicLabel('This slip TDS','इस पर्ची का TDS')+' '+monthTds;
  slot.innerHTML=classicTracker();preparePrint();
 }catch(e){$('print').replaceChildren();view.textContent='';summary.textContent=classicLabel('Check amounts. Use only valid non-negative rupee values.','राशियाँ जाँचें। रुपये की वैध, गैर-ऋणात्मक राशि भरें।');slot.innerHTML=''}
}

function slipHeader(){
 const pay=$('pay'),on=page===4;
 pay.classList.toggle('slipMode',on);
 const options=$('slipTools');
 options.innerHTML='';
 if(!on)return;
 $('actions').innerHTML=btn('Encrypted vault','vaultMenu()', '',6)+'<small>'+(vault?'Vault open':'Session only')+'</small>';
 $('title').innerHTML='Salary Slip Generator <span id="slipDate"></span>';
 options.innerHTML='<span class="cap">Payroll workspace</span><select aria-label="Tax studio state" onchange="pref(\'state\',this.value)">'+['Madhya Pradesh','Other state · manual','PT exempt'].map((n,i)=>{const v=['MP','Other','None'][i];return '<option value="'+v+'" '+(book().state===v?'selected':'')+'>'+n+'</option>'}).join('')+'</select><div class="row">'+btn(classicMasked?'PAN masked':'Mask details','toggleClassicMask()')+btn(document.documentElement.dataset.theme==='dark'?'Light mode':'Dark mode','themeNow();render()')+'</div>'+langWidget();
 const drop=$('slipDrop');
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
 drop.ondragleave=()=>drop.classList.remove('over');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');readClassic(e.dataTransfer.files[0])};
}

function classicTotals(s){
 const sumField=keys=>Object.keys(keys).reduce((n,k)=>n+amountClassic(s[k]),0);
 const gross=sumField(classicEarn),cut=sumField(classicCut);
 return {gross,cut,net:gross-cut,tds:amountClassic(s.tds)};
}
