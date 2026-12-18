'use strict';

function dashboard(){
 const links=[
  ['Personal Tax Auditor','Income, deductions and regime comparison','taxGo(0)',3],
  ['Salary Slip Generator','Import a slip or enter monthly figures','openClassicFromHeader()',7],
  ['Payroll','Employees, monthly pay and deductions','openRegister()',6],
  ['MP 7th Pay Matrix','Pay levels, cells and projections','matrixOpen()',0],
  ['Print Studio','Tax worksheets and salary statements','taxGo(4)',2],
  ['Payroll Settings','Rates and payroll preferences','openRegister(5)',1]
 ];
 return '<div class="quickGrid">'+links.map(([label,hint,action,i])=>'<button class="glass quickLink" type="button" onclick="'+action+'">'+icon(i)+'<span><strong>'+label+'</strong><small>'+hint+'</small></span><b aria-hidden="true">→</b></button>').join('')+'</div>'
}
