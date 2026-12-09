const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const state = { employeePage: 1, importFile: null };
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const emptyState = (name, title, text) => `<div class="empty"><div class="empty-icon">${icon(name)}</div><h3>${title}</h3><p>${text}</p></div>`;

const views = {
  dashboard: ["Dashboard", "Visão geral dos aniversários e envios."],
  employees: ["Servidores", "Cadastre, consulte e edite os servidores."],
  import: ["Importar dados", "Valide sua planilha antes de gravar no banco."],
  birthdays: ["Aniversariantes", "Consulte os aniversários por mês."],
  history: ["Histórico de envios", "Acompanhe mensagens enviadas, simulações e falhas."],
};

function toast(message, isError=false){ const el=$("#toast"); el.innerHTML=`${icon(isError?'triangle-alert':'circle-check')}<span>${esc(message)}</span>`; el.className=`toast show${isError?' error':''}`; clearTimeout(window.__toast); window.__toast=setTimeout(()=>el.className='toast',3500); }
function esc(v){ return String(v ?? '').replace(/[&<>'"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function formatDate(v){ if(!v) return '—'; const [y,m,d]=String(v).slice(0,10).split('-'); return `${d}/${m}/${y}`; }
function statusBadge(status){ const map={sent:['success','Enviado'],dry_run:['warning','Simulação'],failed:['danger','Falhou'],skipped:['neutral','Ignorado']}; const [c,t]=map[status]||['neutral',status]; return `<span class="badge ${c}">${t}</span>`; }

async function api(url, options={}){
  const response = await fetch(url, options);
  let data = null; try{ data = await response.json(); }catch{}
  if(!response.ok){ const detail=data?.detail; const message=typeof detail==='string'?detail:(detail?.message||JSON.stringify(detail)||`Erro HTTP ${response.status}`); throw new Error(message); }
  return data;
}

async function checkApi(){ try{ await api('/api/health'); $('#apiStatus').classList.add('ok'); $('#apiStatusText').textContent='API conectada'; }catch{ $('#apiStatus').classList.remove('ok'); $('#apiStatusText').textContent='API indisponível'; } }

function showView(name){
  $$('.view').forEach(v=>v.classList.remove('active')); $$('.nav-item').forEach(v=>{v.classList.remove('active');v.removeAttribute('aria-current');});
  const nav=$(`.nav-item[data-view="${name}"]`); $(`#view-${name}`).classList.add('active'); nav.classList.add('active'); nav.setAttribute('aria-current','page');
  $('#pageTitle').textContent=views[name][0]; $('#pageSubtitle').textContent=views[name][1];
  $('#crumbGroup').innerHTML=nav.dataset.group?`${esc(nav.dataset.group)}<span class="crumb-sep">/</span>`:''; $('#crumbItem').textContent=views[name][0]; document.title=`${views[name][0]} · Aniversários · Secretaria Municipal de Saúde`; setMenu(false);
  if(name==='dashboard') loadDashboard(); if(name==='employees') loadEmployees(); if(name==='birthdays') loadBirthdays(); if(name==='history') loadHistory();
}

async function loadDashboard(){
  try{
    const [d,b]=await Promise.all([api('/api/dashboard'),api('/api/birthdays/today')]);
    const metrics=[['users','brand','Servidores',d.employees_total,`${d.active_total} ativos`],['party-popper','warning','Aniversários hoje',d.birthdays_today,'servidores ativos'],['calendar-days','info','Aniversários no mês',d.birthdays_month,'neste mês'],['mail-check',d.failed_today?'danger':'success','Mensagens hoje',d.sent_today,d.failed_today?`${d.failed_today} falha(s)`:'sem falhas']];
    $('#dashboardCards').innerHTML=metrics.map(x=>`<div class="metric"><div class="metric-icon tone-${x[1]}">${icon(x[0])}</div><div class="value">${x[3]}</div><div class="label">${x[2]}</div><div class="hint">${x[4]}</div></div>`).join('');
    $('#todayBirthdays').innerHTML = b.items.length ? `<table><thead><tr><th>Nome</th><th>E-mail</th><th>Nascimento</th></tr></thead><tbody>${b.items.map(e=>`<tr><td><strong>${esc(e.full_name)}</strong></td><td>${esc(e.email)}</td><td>${formatDate(e.birth_date)}</td></tr>`).join('')}</tbody></table>` : emptyState('party-popper','Nenhum aniversariante hoje','Quando algum servidor ativo fizer aniversário, ele aparece aqui.');
  }catch(e){ toast(e.message,true); }
}

async function loadEmployees(){
  const q=encodeURIComponent($('#employeeSearch').value.trim()); const active=$('#employeeActive').value;
  let url=`/api/employees?page=${state.employeePage}&page_size=20&q=${q}`; if(active!=='') url+=`&active=${active}`;
  try{
    const data=await api(url);
    $('#employeesTable').innerHTML=data.items.length?`<table><thead><tr><th>Nome</th><th>E-mail</th><th>Nascimento</th><th>Status</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${data.items.map(e=>`<tr><td><strong>${esc(e.full_name)}</strong></td><td>${esc(e.email)}</td><td>${formatDate(e.birth_date)}</td><td>${e.active?'<span class="badge success">Ativo</span>':'<span class="badge neutral">Inativo</span>'}</td><td><div class="actions"><button class="small-button" onclick="editEmployee(${e.id})" title="Editar" aria-label="Editar">${icon('pencil')}<span class="lbl">Editar</span></button><button class="small-button toggle" onclick="toggleEmployee(${e.id},${!e.active})" title="${e.active?'Desativar':'Ativar'}" aria-label="${e.active?'Desativar':'Ativar'}">${icon('power')}<span class="lbl">${e.active?'Desativar':'Ativar'}</span></button><button class="small-button danger" onclick="deleteEmployee(${e.id})" title="Excluir" aria-label="Excluir">${icon('trash-2')}<span class="lbl">Excluir</span></button></div></td></tr>`).join('')}</tbody></table>`:emptyState('users','Nenhum servidor encontrado','Ajuste a busca ou o filtro, ou cadastre um novo servidor.');
    $('#employeePagination').innerHTML=data.total?`<p class="tnum">${(data.page-1)*20+1}–${Math.min(data.total,data.page*20)} de ${data.total}</p><div class="pager"><button class="button secondary small" ${data.page<=1?'disabled':''} onclick="employeePage(${data.page-1})" aria-label="Página anterior">${icon('chevron-left')}</button><span class="tnum">${data.page} / ${data.pages}</span><button class="button secondary small" ${data.page>=data.pages?'disabled':''} onclick="employeePage(${data.page+1})" aria-label="Próxima página">${icon('chevron-right')}</button></div>`:'';
  }catch(e){ toast(e.message,true); }
}
window.employeePage=(p)=>{state.employeePage=p;loadEmployees();};

async function editEmployee(id){ try{const e=await api(`/api/employees/${id}`);$('#dialogTitle').textContent='Editar servidor';$('#employeeId').value=e.id;$('#fullName').value=e.full_name;$('#email').value=e.email;$('#birthDate').value=e.birth_date;$('#active').checked=e.active;$('#employeeDialog').showModal();}catch(e){toast(e.message,true);} }
window.editEmployee=editEmployee;
async function toggleEmployee(id,active){try{await api(`/api/employees/${id}/active?active=${active}`,{method:'PATCH'});toast('Status atualizado.');loadEmployees();}catch(e){toast(e.message,true);}} window.toggleEmployee=toggleEmployee;
async function deleteEmployee(id){if(!confirm('Deseja realmente excluir este servidor?'))return;try{await fetch(`/api/employees/${id}`,{method:'DELETE'}).then(r=>{if(!r.ok)throw new Error('Não foi possível excluir.');});toast('Servidor excluído.');loadEmployees();}catch(e){toast(e.message,true);}} window.deleteEmployee=deleteEmployee;

async function saveEmployee(ev){ev.preventDefault();const id=$('#employeeId').value;const body={full_name:$('#fullName').value.trim(),email:$('#email').value.trim(),birth_date:$('#birthDate').value,active:$('#active').checked};try{await api(id?`/api/employees/${id}`:'/api/employees',{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});$('#employeeDialog').close();toast(id?'Servidor atualizado.':'Servidor cadastrado.');loadEmployees();}catch(e){toast(e.message,true);}}

async function previewImport(){if(!state.importFile)return;const fd=new FormData();fd.append('file',state.importFile);$('#previewImportButton').disabled=true;try{const data=await api('/api/import/preview',{method:'POST',body:fd});const s=data.summary;const summary=[['Linhas',s.total_rows],['Válidas',s.valid_rows],['Inválidas',s.invalid_rows],['Já cadastradas',s.already_in_database],['Duplicadas',s.duplicate_in_file]];let html=`<div class="summary-grid">${summary.map(x=>`<div class="summary-item"><strong>${x[1]}</strong><span>${x[0]}</span></div>`).join('')}</div>`;if(data.errors.length){html+=`<div class="error-list"><strong>Corrija antes de importar:</strong>${data.errors.slice(0,20).map(x=>`<div>Linha ${x.line}: ${esc(x.error)}</div>`).join('')}</div>`;}if(data.rows.length){html+=`<div class="import-controls"><select id="importMode" class="input import-mode" aria-label="Modo de importação"><option value="upsert">Atualizar e-mails existentes</option><option value="skip">Ignorar e-mails existentes</option></select><button id="commitImportButton" class="button primary" ${data.errors.length?'disabled':''}>Importar ${s.valid_rows} registro(s)</button></div><div class="preview-scroll"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Nascimento</th><th>Situação</th></tr></thead><tbody>${data.rows.map(r=>`<tr><td>${esc(r.full_name)}</td><td>${esc(r.email)}</td><td>${formatDate(r.birth_date)}</td><td>${r.exists_in_database?'<span class="badge warning">Já cadastrado</span>':'<span class="badge success">Novo</span>'}</td></tr>`).join('')}</tbody></table></div>`;}$('#importPreview').innerHTML=html;$('#commitImportButton')?.addEventListener('click',commitImport);}catch(e){toast(e.message,true);}finally{$('#previewImportButton').disabled=false;}}
async function commitImport(){const mode=$('#importMode').value;const fd=new FormData();fd.append('file',state.importFile);$('#commitImportButton').disabled=true;try{const d=await api(`/api/import/commit?mode=${mode}`,{method:'POST',body:fd});toast(`Importação concluída: ${d.created} novos, ${d.updated} atualizados, ${d.skipped} ignorados.`);$('#importPreview').innerHTML='';state.importFile=null;$('#importFile').value='';$('#importActions').classList.add('hidden');drop.classList.remove('has-file');$('#dropTitle').textContent='Arraste o arquivo aqui ou clique para selecionar';$('#dropDetail').textContent='CSV ou XLSX';loadDashboard();}catch(e){toast(e.message,true);$('#commitImportButton').disabled=false;}}

async function sendToday(){if(!confirm('Deseja executar agora o envio dos aniversários de hoje?'))return;const b=$('#sendTodayButton');b.disabled=true;try{const d=await api('/api/birthdays/send',{method:'POST'});toast(`Processado: ${d.sent} enviado(s), ${d.skipped} ignorado(s), ${d.failed} falha(s).`);loadDashboard();}catch(e){toast(e.message,true);}finally{b.disabled=false;}}

function initMonths(){const names=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];$('#birthMonth').innerHTML=names.map((n,i)=>`<option value="${i+1}">${n}</option>`).join('');$('#birthMonth').value=new Date().getMonth()+1;}
async function loadBirthdays(){try{const m=$('#birthMonth').value;const d=await api(`/api/birthdays/month?month=${m}`);$('#birthdaysTable').innerHTML=d.items.length?`<table><thead><tr><th>Dia</th><th>Nome</th><th>E-mail</th></tr></thead><tbody>${d.items.map(e=>`<tr><td><strong>${String(e.birth_date).slice(8,10)}</strong></td><td>${esc(e.full_name)}</td><td>${esc(e.email)}</td></tr>`).join('')}</tbody></table>`:emptyState('calendar-days','Nenhum aniversariante neste mês','Não há servidores com aniversário no mês selecionado.');}catch(e){toast(e.message,true);}}
async function loadHistory(){try{const status=$('#historyStatus').value;const dt=$('#historyDate').value;let url='/api/history?page_size=100';if(status)url+=`&status=${status}`;if(dt)url+=`&target_date=${dt}`;const d=await api(url);$('#historyTable').innerHTML=d.items.length?`<table><thead><tr><th>Data</th><th>Servidor</th><th>E-mail</th><th>Status</th><th>Detalhe</th></tr></thead><tbody>${d.items.map(h=>`<tr><td>${new Date(h.sent_at).toLocaleString('pt-BR')}</td><td>${esc(h.full_name)}</td><td>${esc(h.recipient_email)}</td><td>${statusBadge(h.status)}</td><td>${esc(h.error_message||h.provider_id||'—')}</td></tr>`).join('')}</tbody></table>`:emptyState('history','Nenhum envio registrado','Os envios aparecem aqui depois que as mensagens são processadas.');}catch(e){toast(e.message,true);}}

$$('.nav-item').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
$('#refreshButton').addEventListener('click',()=>{const active=$('.nav-item.active').dataset.view;showView(active);});
$('#newEmployeeButton').addEventListener('click',()=>{$('#employeeForm').reset();$('#employeeId').value='';$('#active').checked=true;$('#dialogTitle').textContent='Novo servidor';$('#employeeDialog').showModal();});
$('#closeDialog').addEventListener('click',()=>$('#employeeDialog').close());$('#cancelDialog').addEventListener('click',()=>$('#employeeDialog').close());$('#employeeForm').addEventListener('submit',saveEmployee);
let searchTimer;$('#employeeSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.employeePage=1;loadEmployees();},300);});$('#employeeActive').addEventListener('change',()=>{state.employeePage=1;loadEmployees();});
$('#sendTodayButton').addEventListener('click',sendToday);$('#birthMonth').addEventListener('change',loadBirthdays);$('#historyFilterButton').addEventListener('click',loadHistory);
const fileInput=$('#importFile'), drop=$('#dropZone');fileInput.addEventListener('change',()=>selectImportFile(fileInput.files[0]));['dragenter','dragover'].forEach(evt=>drop.addEventListener(evt,e=>{e.preventDefault();drop.classList.add('drag');}));['dragleave','drop'].forEach(evt=>drop.addEventListener(evt,e=>{e.preventDefault();drop.classList.remove('drag');}));drop.addEventListener('drop',e=>selectImportFile(e.dataTransfer.files[0]));function selectImportFile(file){if(!file)return;state.importFile=file;$('#dropTitle').textContent=file.name;$('#dropDetail').textContent=`${(file.size/1024).toFixed(1)} KB`;drop.classList.add('has-file');$('#importActions').classList.remove('hidden');$('#importPreview').innerHTML='';}$('#previewImportButton').addEventListener('click',previewImport);

function setMenu(open){document.body.classList.toggle('menu-open',open);$('#menuButton').setAttribute('aria-expanded',String(open));$('#backdrop').hidden=!open;}
function themeLabel(){const b=$('#themeButton');b.setAttribute('aria-label',document.documentElement.classList.contains('dark')?'Usar tema claro':'Usar tema escuro');b.title=b.getAttribute('aria-label');}
function toggleTheme(){const dark=!document.documentElement.classList.contains('dark');document.documentElement.classList.toggle('dark',dark);try{localStorage.setItem('sms-aniversarios-theme',dark?'dark':'light');}catch{}themeLabel();}
$('#menuButton').addEventListener('click',()=>setMenu(!document.body.classList.contains('menu-open')));$('#backdrop').addEventListener('click',()=>setMenu(false));document.addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false);});$('#themeButton').addEventListener('click',toggleTheme);

initMonths(); checkApi(); themeLabel(); loadDashboard();
