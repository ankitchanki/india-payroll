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



const classicRequiredMoney=['basic','da','hra','pf','pt','tds','nps','er'];
const classicRequiredFields=['org','name','month',...classicRequiredMoney];
const classicNAKeys=classicRequiredMoney.filter(k=>k!=='basic');
const classicAutoKeys=['da','hra','nps','er'];
function classicRateDefaults(){return{auto:true,nps:false,overrides:{},managed:new Set(),manual:new Set(),imported:false}}
let classicRateState=classicRateDefaults();
function classicResetRates(){classicRateState=classicRateDefaults()}
function classicRateValues(){return {...payRates(),...classicRateState.overrides}}
function classicRateAmount(basePaise,rate){return Math.round(basePaise*Math.round(rate*100)/1000000)}
function classicSetAutoValue(k,value){
 if(classicRateState.manual.has(k)||(!classicRateState.managed.has(k)&&classicHas(classic,k)))return;
 classicRateState.managed.add(k);classic[k]=String(value);
 const el=document.querySelector?.('#pay [data-slip-field="'+k+'"]');if(el&&el.value!==classic[k])el.value=classic[k];
}
function classicApplyAutoRates(){
 if(!classicRateState.auto)return;
 let basic=0;try{basic=amountClassic(classic.basic)}catch{return}
 if(!classicHas(classic,'basic')||basic<=0){
  for(const k of classicRateState.managed){delete classic[k];const el=document.querySelector?.('#pay [data-slip-field="'+k+'"]');if(el)el.value=''}
  classicRateState.managed.clear();return;
 }
 const r=classicRateValues();
 for(const k of ['da','hra'])classicSetAutoValue(k,classicRateAmount(basic,r[k]));
 if(classicRateState.nps){let da;try{if(!classicHas(classic,'da'))return;da=amountClassic(classic.da)}catch{return}
  for(const k of ['nps','er'])classicSetAutoValue(k,classicRateAmount(basic+da,r[k]));
 }
}
function classicSetRate(k,el){guard(()=>{ok(classicAutoKeys.includes(k),'Choose a valid rate field');classicRateState.overrides[k]=payRate(el.value);classicRefresh()})}
function classicAutoToggle(value){classicRateState.auto=Boolean(value);classicRefresh()}
function classicNpsToggle(value){
 classicRateState.nps=Boolean(value);
 if(!value)for(const k of ['nps','er'])if(classicRateState.managed.has(k)){classicRateState.managed.delete(k);delete classic[k];const el=document.querySelector('#pay [data-slip-field="'+k+'"]');if(el)el.value=''}
 classicRefresh();
}
function classicRateDefaultsReset(){classicRateState.overrides={};classicRefresh()}
function classicUseRates(){
 const keys=classicRateState.nps?classicAutoKeys:['da','hra'];
 const manualExisting=keys.some(k=>classicHas(classic,k)&&!classicRateState.managed.has(k));
 if(manualExisting&&!confirm(classicLabel('Replace the selected allowance/contribution amounts with calculated estimates? Imported or manual amounts will change.','चुनी गई भत्ता/NPS राशि को गणना से बदलें? आयातित या मैन्युअल राशि बदल जाएगी।')))return;
 for(const k of keys){classicRateState.manual.delete(k);classicRateState.managed.add(k)}
 classicRateState.auto=true;classicRefresh();
}
function classicSetZero(k){
 if(!classicNAKeys.includes(k))return;
 if(classicHas(classic,k)&&amountClassic(classic[k])!==0&&!confirm(classicLabel('Set this amount to zero?','इस राशि को शून्य करें?')))return;
 classicRateState.manual.add(k);classicRateState.managed.delete(k);classic[k]='0';const input=document.querySelector('#pay [data-slip-field="'+k+'"]');if(input)input.value='0';classicRefresh();input?.focus({preventScroll:true});
}
function classicNoNps(){
 if(['nps','er'].some(k=>{try{return classicHas(classic,k)&&amountClassic(classic[k])!==0}catch{return true}})&&!confirm(classicLabel('Set both employee and employer NPS to zero?','Employee और Employer NPS दोनों शून्य करें?')))return;
 classicRateState.nps=false;for(const k of ['nps','er']){classicRateState.manual.add(k);classicRateState.managed.delete(k);classic[k]='0';const e=document.querySelector('#pay [data-slip-field="'+k+'"]');if(e)e.value='0'}classicRefresh();
}
function classicSyncRates(){
 const r=classicRateValues(),tag=$('classic-rate-summary');if(tag)tag.textContent='DA '+r.da+'% · HRA '+r.hra+'%'+(classicRateState.auto?' · Auto':' · Manual');
 for(const el of document.querySelectorAll('#pay [data-srate]')){const k=el.dataset.srate;if(document.activeElement!==el&&el.value!==String(r[k]))el.value=String(r[k]);if(el.value===String(r[k]))el.removeAttribute('aria-invalid')}
 for(const el of document.querySelectorAll('#pay [data-srate-toggle]'))el.checked=classicRateState[el.dataset.srateToggle];
 for(const el of document.querySelectorAll('#pay [data-slip-field]')){const auto=classicRateState.managed.has(el.dataset.slipField)&&classicHas(classic,el.dataset.slipField);el.classList.toggle('sRateManaged',auto);if(auto)el.title=classicLabel('Auto-calculated from payroll rates; editable','Payroll rates से गणना; बदल सकते हैं');else if(el.classList.contains('sRateManaged')===false&&el.title===classicLabel('Auto-calculated from payroll rates; editable','Payroll rates से गणना; बदल सकते हैं'))el.removeAttribute('title')}
}
function classicRatesPanel(){
 const r=classicRateValues(),labels={da:'DA (%)',hra:'HRA (%)',nps:'Employee NPS (%)',er:'Employer NPS (%)'};
 return '<details class="glass sSection sRatePanel" '+classicFoldAttr('rates',false)+'><summary><span>'+classicLabel('Payroll rate defaults','Payroll की निर्धारित दरें')+'</span><small id="classic-rate-summary"></small></summary><div class="sRateHelp">'+
 '<label><input type="checkbox" data-srate-toggle="auto" '+(classicRateState.auto?'checked':'')+' onchange="classicAutoToggle(this.checked)"> '+classicLabel('Auto-fill DA and HRA from Basic Pay','Basic Pay से DA और HRA अपने आप भरें')+'</label>'+
 '<label><input type="checkbox" data-srate-toggle="nps" '+(classicRateState.nps?'checked':'')+' onchange="classicNpsToggle(this.checked)"> '+classicLabel('NPS applies (calculate both contributions)','NPS लागू है (दोनों योगदान की गणना)')+'</label>'+
 '<div class="sReviewOptions">'+classicAutoKeys.map(k=>'<label>'+labels[k]+'<input type="number" min="0" max="100" step=".01" data-srate="'+k+'" value="'+esc(r[k])+'" onchange="classicSetRate(\''+k+'\',this)"></label>').join('')+'</div><div class="row">'+btn(classicLabel('Apply selected rates','चुनी गई दरें लागू करें'),'classicUseRates()','flat')+btn(classicLabel('Reset to payroll defaults','Payroll की दरें वापस लें'),'classicRateDefaultsReset()','flat')+btn(classicLabel('NPS not applicable','NPS लागू नहीं'),'classicNoNps()','flat')+'</div><small>'+classicLabel('Defaults are editable estimates for this slip only. For older months verify the effective rates. Imported and manual amounts are not overwritten unless you explicitly apply rates.','यह इस पर्ची के लिए बदलने योग्य अनुमानित दरें हैं। पुराने माह की प्रभावी दर जाँचें। आयातित व मैन्युअल रकम बिना अनुमति नहीं बदलेगी।')+'</small></div></details>';
}

const classicFoldState=Object.create(null);
let classicZoomMode='fit',classicEvidence=null,classicReviewContext={level:'',dni:''};
const classicFoldAttr=(name,defaultOpen=true)=>' data-slip-section="'+name+'" '+((classicFoldState[name]??defaultOpen)?'open ':'')+'ontoggle="classicFoldState[this.dataset.slipSection]=this.open"';
const classicResetReview=()=>{classicEvidence=null;classicReviewContext={level:'',dni:''};classicResetRates()};
const classicNormalize=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const classicHas=(o,k)=>String(o?.[k]??'').trim()!=='';
function classicIssueList(s,rows=classicRows,evidence=classicEvidence,context=classicReviewContext){
 const list=[],values={};const msg=(level,en,hi,field='')=>list.push({level,text:classicLabel(en,hi),field});
 const missing=(k,en,hi)=>{if(!classicHas(s,k))msg('missing',en,hi,k)};
 missing('org','Employer name required','नियोक्ता का नाम आवश्यक');
 missing('name','Employee name required','कर्मचारी का नाम आवश्यक');
 missing('month','Salary month required','वेतन माह आवश्यक');
 missing('basic','Basic Salary required','Basic Salary आवश्यक');
 for(const k of classicNAKeys)if(!classicHas(s,k))msg('missing',classicKeys[k]+' required – enter 0 if not applicable',classicKeys[k]+' आवश्यक – लागू न हो तो 0 दर्ज करें',k);
 const m=classicMonth(s);if(classicHas(s,'month')&&!m)msg('error','Invalid salary month','वेतन माह अमान्य','month');
 const moneyKeys=[...Object.keys(classicEarn),...Object.keys(classicCut),...Object.keys(classicPrinted)];
 for(const k of moneyKeys){
  try{values[k]=amountClassic(s[k]);if(k==='basic'&&classicHas(s,k)&&values[k]<=0)msg('error','Basic Salary must be positive','Basic Salary शून्य से अधिक हो','basic')}
  catch{msg('error','Invalid amount: '+classicKeys[k], 'अमान्य राशि: '+classicKeys[k],k)}
 }
 if(m&&classicHas(s,'days')&&(!/^\d+$/.test(String(s.days))||Number(s.days)>new Date(Date.UTC(m.year,m.m,0)).getUTCDate()))msg('error','Paid days exceed this month or are invalid','कार्य दिवस इस माह के लिए अमान्य हैं','days');
 const invalidMoney=moneyKeys.some(k=>values[k]===undefined);
 let totals=null;
 if(!invalidMoney){
  totals=classicTotals(s);
  if(totals.net<0)msg('error','Deductions exceed gross salary','कुल कटौती Gross Salary से अधिक है');
 }
 const started=classicHas(s,'basic')||classicHas(s,'month')||classicHas(s,'org')||classicHas(s,'name');
 if(started&&classicPending)msg('review','Imported values are awaiting review; use Fill empty fields first','आयातित राशियों की समीक्षा बाकी है');
 if(evidence&&totals){
  const source=evidence.source||{};
  if(['org','code','name','month'].some(k=>classicHas(source,k)&&classicNormalize(source[k])!==classicNormalize(s[k])))msg('review','Imported source identity or month no longer matches this draft','आयातित स्रोत का कर्मचारी या माह इस ड्राफ्ट से मेल नहीं खाता');
  else for(const [k,t,en,hi] of [['grossExpected','gross','Gross','Gross'],['cutExpected','cut','Deductions','कुल कटौती'],['netExpected','net','Net salary','Net Salary']]){
   if(classicHas(source,k))try{const exp=amountClassic(source[k]);if(exp!==totals[t])msg('review',en+' differs from imported total: '+classicFormat(exp)+' / '+classicFormat(totals[t]),hi+' आयातित कुल से भिन्न है: '+classicFormat(exp)+' / '+classicFormat(totals[t]))}catch{msg('review','Could not read printed '+en+' total','छपा हुआ '+hi+' कुल पढ़ा नहीं गया')}
  }
 }
 if(m&&values.basic>0&&classicHas(s,'code')&&classicHas(s,'org')){
  const pd=new Date(Date.UTC(m.year,m.m-2,1)),prevKey=pd.getUTCFullYear()+'-'+String(pd.getUTCMonth()+1).padStart(2,'0');
  const code=classicNormalize(s.code),org=classicNormalize(s.org);
  const prior=Object.values(rows).find(r=>r.year===prevKey&&r.orgKey===org&&r.codeKey===code);
  if(prior&&Number.isFinite(prior.basic)&&prior.basic>0){
   const a=prior.basic,b=values.basic,delta=b-a,level=Number(context.level),confirmedLevel=level>0&&Number(prior.level)===level,confirmedDni=context.dni&&String(prior.dni)===String(context.dni);
   const levels=typeof mpMatrixData==='undefined'?[]:mpMatrixData.levels;
   const hits=levels.filter(r=>(!level||r.level===level)&&r.cells.some((v,i)=>v*100===a&&r.cells[i+1]*100===b));
   const sameLevel=confirmedLevel&&levels.find(x=>x.level===level),lastCell=sameLevel&&sameLevel.cells.at(-1)*100===a;
   const due=confirmedDni&&Number(context.dni)===m.m;
   const canonicalMonth=m.m===7||m.m===1;
   const deltaText=(delta>=0?'+':'−')+classicFormat(Math.abs(delta));
   const compare=' ('+prevKey+': '+classicFormat(a)+' → '+classicFormat(b)+', '+deltaText+')';
   if(delta===0){
    if(due&&confirmedLevel&&!lastCell&&sameLevel?.cells.some(v=>v*100===a))msg('review','Basic unchanged in selected increment month; verify eligibility or deferment'+compare,'चुने गए वृद्धि माह में Basic समान है; पात्रता या स्थगन जाँचें'+compare);
    else msg('info','Basic unchanged from previous verified month'+compare,'पिछले सत्यापित माह से Basic समान है'+compare);
   }else if(delta>0&&hits.length&&(!confirmedDni||due)&&canonicalMonth){
    msg(confirmedLevel&&due?'pass':'info',(confirmedLevel&&due?'Next verified matrix cell; increment matches selected month':'Matches a next MP matrix cell; possible annual increment, verify level and date')+compare,(confirmedLevel&&due?'अगली सत्यापित Cell; चुने गए माह की वृद्धि से मेल':'अगली MP Pay Matrix Cell से मेल; संभावित वार्षिक वृद्धि, Level और तिथि जाँचें')+compare);
   }else if(delta>0&&hits.length&&!due){
    msg('info','One-cell increase outside a confirmed increment month; check if delayed increment or revision'+compare,'एक Cell वृद्धि; विलंबित वृद्धि या संशोधन जाँचें'+compare);
   }else{
    msg('review','Basic changed; compare promotion, pay fixation, arrears or correction order'+compare,'Basic बदला है; पदोन्नति, वेतन निर्धारण, एरियर या सुधार आदेश से मिलाएँ'+compare);
   }
   if(totals&&Number.isFinite(prior.gross))msg('info','Gross: '+classicFormat(prior.gross)+' → '+classicFormat(totals.gross),'Gross: '+classicFormat(prior.gross)+' → '+classicFormat(totals.gross));
  }else msg('info','No directly preceding verified month for this employee and employer','इस कर्मचारी और नियोक्ता का ठीक पिछला सत्यापित माह उपलब्ध नहीं है');
 }else if(m&&values.basic>0)msg('info','Enter Employee Code and Employer Name to compare verified months safely','सत्यापित महीनों की सुरक्षित तुलना के लिए Employee Code और Employer Name दर्ज करें');
 return list;
}
function classicReviewOptions(){
 const levels=typeof mpMatrixData==='undefined'?[]:mpMatrixData.levels;
 return '<div class="sReviewOptions"><label>'+classicLabel('MP pay level (if applicable)','MP Pay Level (यदि लागू हो)')+'<select aria-label="'+esc(classicLabel('MP pay level','MP Pay Level'))+'" data-sreview="level" onchange="classicReviewContext.level=this.value;classicRefresh()"><option value="">'+classicLabel('Not confirmed','पुष्ट नहीं')+'</option>'+levels.map(r=>'<option value="'+r.level+'" '+(String(r.level)===classicReviewContext.level?'selected':'')+'>Level '+r.level+'</option>').join('')+'</select></label><label>'+classicLabel('Confirmed increment month','पुष्ट वेतनवृद्धि माह')+'<select aria-label="'+esc(classicLabel('Confirmed increment month','पुष्ट वेतनवृद्धि माह'))+'" data-sreview="dni" onchange="classicReviewContext.dni=this.value;classicRefresh()"><option value="">'+classicLabel('Not confirmed','पुष्ट नहीं')+'</option><option value="1" '+(classicReviewContext.dni==='1'?'selected':'')+'>'+classicLabel('January','जनवरी')+'</option><option value="7" '+(classicReviewContext.dni==='7'?'selected':'')+'>'+classicLabel('July','जुलाई')+'</option></select></label></div>';
}
function classicShowReview(){
 const box=$('classic-review-items'),summary=$('classic-review-summary');if(!box||!summary)return;
 const issues=classicIssueList(classic),missing=issues.filter(x=>x.level==='missing').length,errors=issues.filter(x=>x.level==='error').length,review=issues.filter(x=>x.level==='review').length;
 summary.textContent=[missing?missing+' '+classicLabel('required missing','अनिवार्य फ़ील्ड खाली'):'',errors?errors+' '+classicLabel('errors','त्रुटियाँ'):'',review?review+' '+classicLabel('to review','समीक्षा हेतु'):''].filter(Boolean).join(' · ')||classicLabel('Checks clear','जाँच ठीक है');
 summary.dataset.state=errors?'error':missing||review?'review':'pass';
 for(const select of document.querySelectorAll('#pay [data-sreview]'))if(select.value!==classicReviewContext[select.dataset.sreview])select.value=classicReviewContext[select.dataset.sreview];
 const signature=JSON.stringify(issues);if(box.dataset.signature!==signature){box.dataset.signature=signature;
  box.innerHTML=issues.length?'<ul>'+issues.map(x=>'<li class="sReview-'+x.level+'">'+(x.field?'<button type="button" class="sReviewLink" onclick="classicGoField(\''+x.field+'\')">'+esc(x.text)+'</button>':esc(x.text))+'</li>').join('')+'</ul>':'<p>'+classicLabel('No issues found. Review against the original before recording.','कोई त्रुटि नहीं मिली। दर्ज करने से पहले मूल पर्ची से मिलाएँ।')+'</p>';
 }
 for(const input of document.querySelectorAll('#pay [data-slip-field]')){
  const issue=issues.find(x=>x.field===input.dataset.slipField&&x.level==='error');
  input.setAttribute('aria-invalid',String(Boolean(issue)));
  input.classList.toggle('sInputError',Boolean(issue));
  const k=input.dataset.slipField,required=classicRequiredFields.includes(k),absent=required&&!classicHas(classic,k);
  input.setAttribute('aria-required',String(required));const mark=input.closest('label')?.querySelector('.sQuestion');if(mark)mark.hidden=!absent;
  const na=input.closest('.sRequiredRow')?.querySelector('.sNA');if(na)na.hidden=!absent;
  input.classList.toggle('sInputMissing',absent);
 }
 const ready=!missing&&!errors;const draft=$('classic-draft-state');if(draft){draft.hidden=ready;draft.textContent=classicLabel('Draft only – complete all required fields before generating a slip.','केवल ड्राफ्ट – पर्ची जनरेट करने से पहले सभी आवश्यक फ़ील्ड भरें।')}
 for(const b of document.querySelectorAll('#pay .sPreviewActions button')){b.disabled=!ready;if(!b.dataset.originalTitle)b.dataset.originalTitle=b.title;const label=b.dataset.originalTitle;b.title=ready?label:classicLabel('Complete required fields first','पहले आवश्यक फ़ील्ड भरें')}
}
function classicGoField(k){
 const e=document.querySelector('#pay [data-slip-field="'+k+'"]');if(!e)return;
 for(let parent=e.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 e.focus({preventScroll:true});e.scrollIntoView({block:'nearest',behavior:'auto'});
}
function classicZoomTools(){
 return '<div class="sZoomTools" role="group" aria-label="'+esc(classicLabel('Preview zoom','प्रीव्यू ज़ूम'))+'"><button type="button" data-szoom="fit" onclick="classicSetZoom(\'fit\')" aria-pressed="'+(classicZoomMode==='fit')+'" title="'+esc(classicLabel('Fit to width','चौड़ाई में फ़िट'))+'">'+classicLabel('Fit width','फ़िट')+'</button><button type="button" data-szoom="actual" onclick="classicSetZoom(\'actual\')" aria-pressed="'+(classicZoomMode==='actual')+'" title="'+esc(classicLabel('Actual paper width','वास्तविक पृष्ठ चौड़ाई'))+'">100%</button>'+classicActionIcon('Full screen preview','प्रीव्यू फुल स्क्रीन','classicToggleFullscreen()','<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>')+'</div>';
}
function classicSetZoom(mode){
 classicZoomMode=mode==='actual'?'actual':'fit';const v=$('classic-preview');if(v){v.classList.toggle('sActual',classicZoomMode==='actual');if(classicZoomMode==='fit')v.scrollLeft=0}
 for(const b of document.querySelectorAll('#pay [data-szoom]')){b.setAttribute('aria-pressed',String(b.dataset.szoom===classicZoomMode));if(b.dataset.szoom==='fit'){b.textContent=classicLabel('Fit width','फ़िट');b.title=classicLabel('Fit to width','चौड़ाई में फ़िट')}else b.title=classicLabel('Actual paper width','वास्तविक पृष्ठ चौड़ाई')}
}
let classicExpandedFallback=false;
function classicFullLabel(){
 const right=document.querySelector('#pay .sRight'),b=right?.querySelector('[onclick="classicToggleFullscreen()"]');if(!b)return;
 const on=document.fullscreenElement===right||classicExpandedFallback,label=classicLabel(on?'Exit full screen':'Full screen preview',on?'फुल स्क्रीन बंद करें':'प्रीव्यू फुल स्क्रीन');
 b.setAttribute('title',label);b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(on));
}
function classicExitFallback(){
 if(!classicExpandedFallback)return;classicExpandedFallback=false;const right=document.querySelector('#pay .sRight');
 right?.classList.remove('sPreviewExpanded');right?.removeAttribute('role');right?.removeAttribute('aria-modal');classicFullLabel();
 right?.querySelector('[onclick="classicToggleFullscreen()"]')?.focus({preventScroll:true});
}
async function classicToggleFullscreen(){
 const right=document.querySelector('#pay .sRight');if(!right)return;
 if(classicExpandedFallback){classicExitFallback();return}
 if(document.fullscreenElement===right){await document.exitFullscreen();return}
 try{if(!right.requestFullscreen)throw Error();await right.requestFullscreen();classicFullLabel()}
 catch{classicExpandedFallback=true;right.classList.add('sPreviewExpanded');right.setAttribute('role','dialog');right.setAttribute('aria-modal','true');classicFullLabel()}
}
function classicPreviewListeners(){
 document.addEventListener('fullscreenchange',classicFullLabel);
 document.addEventListener('keydown',e=>{
  if(!classicExpandedFallback)return;
  if(e.key==='Escape'){e.preventDefault();classicExitFallback();return}
  if(e.key==='Tab'){
   const r=document.querySelector('#pay .sRight'),items=[...r.querySelectorAll('button,summary,input,select,a[href]')].filter(x=>x.offsetParent!==null&&!x.disabled),first=items[0],last=items.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
 });
}

function classicWorkspace(){
 const details=labels=>Object.entries(labels).map(([k,v])=>classicField(k,v)).join('');
 const money=(title,labels,name,id,extra='')=>`<details class="sMoneyGroup" ${classicFoldAttr(name)}><summary class="sMoneyHead"><span>${title}</span><b id="${id}">—</b></summary><div class="sMoneyFields">${details(labels)}${extra}</div></details>`;
 const earn={basic:'Basic Salary',da:'Dearness Allowance (DA)',hra:'House Rent Allowance (HRA)',med:'Medical Allowance',conv:'Conveyance Allowance',extra:'Other Earnings',dp:'DP',ir:'IR'};
 const cut={pf:'Provident Fund (PF)',tds:'Income Tax (TDS)',pt:'Professional Tax',vpf:'Voluntary PF',gi:'Group Insurance',lnpf:'Loan (LN.PF)',misc:'Misc. Deductions',nps:'Employee NPS'};
 const more=Object.fromEntries(Object.entries(classicCut).filter(([k])=>!(k in cut)));
 return `<div class="slipGrid"><div class="sLeft">
 <section class="glass" id="slipDrop"><h3 class="sImportHeading"><span>Import & Auto-Fill</span><span>Drop PDF or Scanned Slip here</span></h3>
 <div class="sUpload"><svg width="70" height="72" viewBox="0 0 70 72" aria-hidden="true"><g fill="#deeaff" stroke="#2866d9" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"><path d="M47 60H11Q6 60 6 55V12Q6 7 11 7H32L48 23V40M32 7V23H48M17 35H36M17 45H29"/></g><circle cx="47" cy="53" r="15" fill="#2866d9" stroke="white" stroke-width="3"/><path d="M47 60V47M41 53L47 47L53 53" stroke="white" stroke-width="2.5" fill="none"/></svg><div><p>PDF up to 50 MB · PNG, JPEG, WebP up to 15 MB · Excel (.xlsx) or CSV</p><span class="sReady">✓ Local parsing ready</span>
 <div class="row"><button class="primary" onclick="document.getElementById('sFile').click()">＋ Choose File</button><input hidden type="file" id="sFile" accept=".pdf,.xlsx,.csv,image/png,image/jpeg,image/webp" onchange="readClassic(this.files[0]);this.value=''">
 ${btn('Clear slip','resetClassic()','flat')+btn(classicMasked?'Show details':'Mask details','toggleClassicMask()','flat')+btn('Load sample','slipSample()','flat')}</div></div></div>
 <div id="classic-status" role="status"></div><div id="classic-import">${classicImportPanel()}</div></section>
 <details class="glass sSection sValidation" ${classicFoldAttr('validation',false)}><summary><span>${classicLabel('Smart validation','स्मार्ट जाँच')}</span><small id="classic-review-summary" aria-live="polite"></small></summary><div id="classic-review-items"></div>${classicReviewOptions()}<small>${classicLabel('Review notices never change the salary; verify the applicable pay level and increment date.','समीक्षा से वेतन नहीं बदलता; लागू Pay Level और वृद्धि तिथि जाँचें।')}</small></details>
 ${classicRatesPanel()}
 <details class="glass sSection" ${classicFoldAttr('identity')}><summary>Employee & Month Details</summary><div class="classic-form">${details({org:'Employer Name',name:'Employee Name',code:'Employee Code',role:'Designation',scale:'Grade',gp:'PB',month:'Salary Month',days:'Working Days',pan:'PAN',bank:'Bank Name',account:'A/c No.'})}</div></details>
 <section class="glass"><div class="sMoney">${money('Earnings & Allowances',earn,'earnings','sGross')}${money('Deductions',cut,'deductions','sCut','<details '+classicFoldAttr('other',Object.keys(more).some(k=>classic[k]))+'><summary>Other deductions</summary><div class="classic-form">'+details(more)+'</div></details>')}</div></section>
 <details class="glass sSection" ${classicFoldAttr('additional')}><summary>Additional Figures as Printed</summary><div class="classic-form">${details(classicPrinted)}</div><small>For reference only. These do not change net salary.</small></details></div>
 
 <div class="sRight glass"><div class="row between sBar sPreviewHead"><h3>Live Pay Slip Preview</h3><small class="sSessionBadge">${vault?classicLabel('Saved on device','डिवाइस पर सहेजा गया'):classicLabel('Session only','केवल इस सत्र में')}</small>${classicPreviewActions()}</div><div class="sZoomBar">${classicZoomTools()}</div><div id="classic-draft-state" class="sDraftState" role="status"></div>
 <div class="classic-preview ${classicZoomMode==='actual'?'sActual':''}" id="classic-preview"></div><p id="classic-math" aria-live="polite"></p>
 <details class="sBar"><summary>Monthly TDS & recorded slips</summary><div id="classic-tracker"></div>${btn('Save slip backup','backupClassic()')}</details></div></div>`
}

function classicPaper(s,draft=false){
 const m=classicMonth(s),t=classicTotals(s);
 const left=Object.entries(classicEarn),right=Object.entries(classicCut),printed=Object.entries(classicPrinted);
 const field=k=>esc(draft&&classicRequiredFields.includes(k)&&!classicHas(s,k)?'?':s[k]??'');
 const row=pair=>'<div class="cl-line"><span>'+esc(pair[1])+'</span><b>'+(draft&&classicRequiredMoney.includes(pair[0])&&!classicHas(s,pair[0])?'?':classicNum(amountClassic(s[pair[0]])))+'</b></div>';
 const recorded=pair=>'<div class="cl-line"><span>'+esc(pair[1])+'</span><b>'+(String(s[pair[0]]??'').trim()!==''?classicNum(amountClassic(s[pair[0]])):draft&&classicRequiredMoney.includes(pair[0])?'?':'—')+'</b></div>';
 const total=(label,amount,ready=true)=>'<div class="cl-line"><span>'+label+'</span><b>'+(draft&&!ready?'?':classicNum(amount))+'</b></div>';
 const grossReady=['basic','da','hra'].every(k=>classicHas(s,k)),cutReady=['pf','pt','tds','nps'].every(k=>classicHas(s,k));
 const headerMonth=m?m.caption.split(' ')[0].toUpperCase()+' - '+m.year:draft?'?':'';
 return '<article class="paper classic-paper"><header><strong>'+(s.org?'['+field('org')+']':draft?'[?]':'')+'</strong><b>PAY-SLIP</b><strong>'+esc(headerMonth)+'</strong></header><div class="cl-id"><div>'+field('bank')+' A/c No.: '+esc(classicPersonal('account',s))+'<br>PAN NO: '+esc(classicPersonal('pan',s))+'</div><div>Employee Code: '+field('code')+'</div></div><div class="cl-id cl-rule"><div>Name of Employee: '+field('name')+'<br>Designation: '+field('role')+'</div><div>BASIC: '+(String(s.basic??'').trim()?classicNum(amountClassic(s.basic)):draft?'?':'')+'<br>Grade: '+field('scale')+' &nbsp; PB: '+field('gp')+'</div></div><div class="cl-table"><div><h3>Allowances'+(s.days?' : '+field('days')+' Days':'')+'</h3>'+left.map(row).join('')+'</div><div><h3>Deductions</h3><div class="cl-ded"><div>'+right.slice(0,8).map(row).join('')+'</div><div>'+right.slice(8).filter(([k])=>k!=='nps'||s.nps||draft).map(row).join('')+total('Total',t.cut,cutReady)+'</div></div></div></div><div class="cl-id cl-rule cl-totals"><div>'+total('Gross',t.gross,grossReady)+'</div><div>'+printed.slice(0,2).map(recorded).join('')+'</div><div>'+total('Net salary',t.net,grossReady&&cutReady)+recorded(printed[2])+(String(s.er??'').trim()||draft?recorded(printed[3]):'')+'</div></div><footer>Generated from entered figures · Not a payment receipt or employer certification</footer></article>';
}

function classicRefresh(){
 const view=$('classic-preview'),slot=$('classic-tracker'),summary=$('classic-math');if(!view||!summary||!slot)return;
 classicApplyAutoRates();const m=classicMonth(classic);
 try{
  $('slipDate').textContent=m?m.caption+' · FY '+m.fy+'–'+String(m.fy+1).slice(-2):'Select month';
  $('sGross').textContent=$('sCut').textContent='—';
  const t=classicTotals(classic),grossKnown=['basic','da','hra'].every(k=>classicHas(classic,k)),cutKnown=['pf','pt','tds','nps'].every(k=>classicHas(classic,k));$('sGross').textContent=grossKnown?classicFormat(t.gross):'?';$('sCut').textContent=cutKnown?classicFormat(t.cut):'?';const incomplete=classicIssueList(classic).some(i=>i.level==='missing'||i.level==='error');view.innerHTML='<div class="sPaperFrame">'+classicPaper(classic,incomplete)+'</div>';
  const monthTds=classic.tds?.trim()?classicFormat(t.tds):'—';
  const shown=(k,p,known)=>classicLabel(k[0],k[1])+' '+(known?classicFormat(p):'?');
  summary.textContent=(incomplete?classicLabel('Provisional: ','अस्थायी: '):'')+shown(['Gross','Gross Pay'],t.gross,grossKnown)+' · '+shown(['Deductions','कुल कटौती'],t.cut,cutKnown)+' · '+shown(['Net pay','Net Pay'],t.net,grossKnown&&cutKnown)+' · '+classicLabel('This slip TDS','इस पर्ची का TDS')+' '+monthTds;
  slot.innerHTML=classicTracker();preparePrint();
 }catch(e){$('print').replaceChildren();view.textContent='';summary.textContent=classicLabel('Check amounts. Use only valid non-negative rupee values.','राशियाँ जाँचें। रुपये की वैध, गैर-ऋणात्मक राशि भरें।');slot.innerHTML=''}
 classicShowReview();classicSyncRates();classicSetZoom(classicZoomMode);classicFullLabel();
}

function slipHeader(){
 const pay=$('pay'),on=page===4;
 pay.classList.toggle('slipMode',on);
 const options=$('slipTools');
 options.innerHTML='';
 if(!on)return;
 $('actions').innerHTML='';
 $('title').innerHTML='Salary Slip Generator <span id="slipDate"></span>';
 options.innerHTML='<span class="cap">Payroll workspace</span><select aria-label="Tax studio state" onchange="pref(\'state\',this.value)">'+['MP','Other state · manual','PT exempt'].map((n,i)=>{const v=['MP','Other','None'][i];return '<option value="'+v+'" '+(book().state===v?'selected':'')+'>'+n+'</option>'}).join('')+'</select><div class="row">'+btn(classicMasked?'PAN masked':'Mask details','toggleClassicMask()')+'</div>';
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
