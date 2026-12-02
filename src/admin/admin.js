(() => {
  const list = () => document.querySelector('[data-users-list]');
  const msg = () => document.querySelector('[data-admin-message]');
  const esc = (v='') => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
  function show(text,kind='ok'){const el=msg();if(!el)return;el.hidden=false;el.textContent=text;el.dataset.kind=kind;clearTimeout(show.t);show.t=setTimeout(()=>el.hidden=true,6000);}
  async function api(method = 'GET', body) {
    await window.KantiAuth.init();
    const options = { method, credentials: 'same-origin', cache: 'no-store' };
    if (body) {
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify(body);
    }

    let response = await fetch('/.netlify/functions/admin-users', options);
    const user = window.KantiAuth.user();
    if (response.status === 401 && user) {
      options.headers = { ...options.headers, Authorization: `Bearer ${await user.jwt()}` };
      response = await fetch('/.netlify/functions/admin-users', options);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || `Benutzerdate händ nöd chönne lade (HTTP ${response.status}).`);
    return data;
  }
  function render(users){const mount=list();if(!mount)return;if(!users.length){mount.innerHTML='<div class="empty-state">No kei Identity-Benutzer gfunde.</div>';return;}mount.innerHTML=users.map(u=>{const role=u.roles?.includes('admin')?'admin':u.roles?.includes('student')?'student':'',title=u.name||u.email||'Ohni Name';return `<div class="user-row" data-user-id="${esc(u.id)}"><div class="user-row-main"><span class="avatar">${esc((title[0]||'K').toUpperCase())}</span><span><strong>${esc(title)}</strong><small>${esc(u.email||'')}</small></span></div><div class="user-role-controls"><select class="select compact" aria-label="Rolle vo ${esc(title)}" data-role-select>${role ? '' : '<option value="" selected disabled>Kei Klassärolle</option>'}<option value="student" ${role==='student'?'selected':''}>student</option><option value="admin" ${role==='admin'?'selected':''}>admin</option></select><button class="btn btn-primary compact-btn" type="button" data-save-role>Speichere</button></div></div>`;}).join('');mount.querySelectorAll('[data-save-role]').forEach(btn=>btn.addEventListener('click',async()=>{const row=btn.closest('[data-user-id]'),role=row.querySelector('[data-role-select]').value;if(!role){show('Wähl zerscht e Rolle.','error');return;}btn.disabled=true;btn.textContent='…';try{const data=await api('PATCH',{id:row.dataset.userId,role});show(`Rolle uf «${role}» gsetzt. ${data.note||''}`);}catch(e){show(e.message,'error');}finally{btn.disabled=false;btn.textContent='Speichere';}}));}
  async function load(){const mount=list();if(mount)mount.innerHTML='<div class="empty-state">Benutzer werde glade …</div>';try{const data=await api();render(data.users||[]);}catch(e){if(mount)mount.innerHTML=`<div class="empty-state">${esc(e.message)}</div>`;show(e.message,'error');}}
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('[data-users-reload]')?.addEventListener('click', load);
    void load();
  });
})();
