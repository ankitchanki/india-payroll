'use strict';

function studio(){
 return '<section class="glass pad stack"><div class="row between"><h2>Statement settings</h2><div class="row">'+btn('Print selected ('+selected().length+')','printSlips(true)')+btn('Print / PDF','printSlips(false)','primary',2)+'</div></div><div class="fields">'+[['org','Employer',65],['heading','Document heading',48],['note','Footer note',135]].map(([k,l,len])=>k==='note'?'<label class="noteField">Footer note<textarea id="f_note" rows="3" maxlength="135">'+esc(db.note)+'</textarea></label>':input(k,l,db[k],len,false)).join('')+'<label>Ink<select id="ink">'+['#3544a5','#076757','#202938'].map((x,i)=>'<option value="'+x+'" '+(db.accent===x?'selected':'')+'>'+['Indigo','Teal','Graphite'][i]+'</option>').join('')+'</select></label></div><small>Global style for all draft statements. Edit pay in Payroll. Choose A4 portrait, 100% scale, no margins or browser headers.</small></section><div class="glass preview" id="preview"></div>'
}

function slip(e){
 const p=e.pay[month],r=calculate(e).rows[month];return '<article class="paper" style="--accent:'+db.accent+'"><div class="stamp">'+(db.demo?'SAMPLE · ':'')+'DRAFT / INTERNAL ESTIMATE</div><div class="sp"><h1>'+esc(db.org)+'</h1><h2>'+esc(db.heading)+' · '+months[month]+'</h2></div><div class="id"><h2>'+esc(e.name)+'</h2><p>'+e.id+' · '+esc(e.team)+'</p></div><div class="two sp"><section><h3>Cash earnings</h3>'+earnings.map(k=>stat(labels[k],p[k])).join('')+stat('Gross pay',r.gross)+'</section><section><h3>Deductions</h3>'+deductions.map(k=>stat(labels[k],p[k])).join('')+stat('Salary TDS',r.tds)+stat('Total deductions',r.cut+r.tds)+'</section></div><div class="pay row between"><h3>Net pay</h3><h2>'+rs(r.net)+'</h2></div>'+stat('Employer NPS outside cash pay',p.er)+'<p class="sp">'+esc(db.note)+'</p><small>PayFlow · FY 2026–27 · New regime · '+RULE.version+'<br>Planning statement only. Does not confirm payment or tax deposit.</small></article>'
}

function studioCA(){
 return wrap(`<div class="row between">${toggles(['ITR-1 guide','HR proposal'],docmode,'toggleDoc')}<div class="row">${btn('Restore figures','resetSheet()')+btn('Print / PDF','printNow()','primary',2)}</div></div><p class="note">Tap the white page to edit this copy. Amount changes here do not update tax calculations. Input changes reset drafts. Private and masked copies are separate. Use A4, 100%, no margins or headers.</p><div id="overflow" role="status"></div>`,'stack')+
 `<div class="glass preview" id="taxpreview">${sheet()}</div>`
}

function printSlips(bulk){
 let arr=bulk==='all'?active():bulk?selected():[current()].filter(Boolean);if(!arr.length)return toast('Select employees in Payroll first.');if(!db.org||!db.heading)return toast('Employer and heading are required.');
 let out=$('print');out.innerHTML=arr.map(slip).join('');out.style.cssText='position:absolute;visibility:hidden;display:block;top:0;left:0';
 const bad=[...out.children].some(el=>el.offsetHeight>1120||el.scrollWidth>el.clientWidth+1);
 out.style.cssText='';if(bad){preparePrint();return toast('Print overflow. Shorten statement text.')}window.print()
}

function printClassic(){guard(()=>{validateClassic(classic);$('print').innerHTML=classicPaper(classic);window.print()})}

function printTax(){
 if(!inTax)return;
 let e=$('editSheet');if(!e||section!==4){$('print').innerHTML='';return}
 let copy=e.cloneNode(true);copy.removeAttribute('contenteditable');copy.removeAttribute('id');copy.removeAttribute('style');$('print').replaceChildren(copy);
 let over=e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1;
 document.body.classList.toggle('invalidprint',over);
 $('overflow').innerHTML=over?'<p class="bad">Content exceeds A4. Shorten the edited text before printing.</p>':drafts[draftKey()]?'<small>Manually edited copy · Review changed figures.</small>':'';
 return !over
}

function preparePrint(){if(inTax){printTax();return}if(page===4){try{validateClassic(classic);$('print').innerHTML=classicPaper(classic)}catch{$('print').replaceChildren()}return} $('print').innerHTML=page===2&&current()&&db.org&&db.heading?slip(current()):''}

function wireSheet(){
 const e=$('editSheet');if(!e)return;
 e.onpaste=ev=>{ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData.getData('text/plain'))};e.ondrop=ev=>ev.preventDefault();
 e.oninput=()=>{drafts[draftKey()]=e.innerHTML;printTax()};sizePage()
}
