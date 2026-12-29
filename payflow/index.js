'use strict';

function dashboard(){
 const links=[
  ...(excelPayrollAvailable()?[['Excel Payroll','Import Excel, edit month and figures, export HTML or A4','openExcelPayroll()',9]]:[]),
  ['Personal Tax Auditor','Income, deductions and regime comparison','taxGo(0)',3],
  ['Salary Slip Generator','Import a slip or enter monthly figures','openClassicFromHeader()',7],
  ...(!excelPayrollAvailable()?[['Payroll register','Employees, monthly pay and deductions','openRegister()',6]]:[]),
  ['MP 7th Pay Matrix','Pay levels, cells and projections','matrixOpen()',0],
  ['Print Studio','Tax worksheets and salary statements','taxGo(4)',2],
  ['Payroll Settings','Rates and payroll preferences','openRegister(5)',1]
 ];
 return '<div class="quickGrid">'+links.map(([label,hint,action,i])=>'<button class="glass quickLink'+(action==='openExcelPayroll()'?' pfExcelTile':'')+'" type="button" onclick="'+action+'">'+icon(i)+'<span><strong>'+label+'</strong><small>'+hint+'</small></span><b aria-hidden="true">→</b></button>').join('')+'</div>'
}
