import { countdownParts, dateForDay, dayKey, formatDate as fmt, holidayPeriods, instant, relativeDate as relative,
  schoolDay, schoolDaysLeft, weekday, recentPosts, weeklyFlashbacks } from './school-time.js';

const Kanti = (() => {
  const meta = {
    'erinnerig': { label:'Erinnerig', icon:'●', href:'/erinnerungen/', create:'/schreiben/#/collections/erinnerungen/new', color:'#45d8f3' },
    'lehrer-spruch': { label:'Lehrer-Sprüch', icon:'“', href:'/lehrer-sprueche/', create:'/schreiben/#/collections/lehrer_sprueche/new', color:'#b77cff' },
    'meme': { label:'Memes', icon:'☺', href:'/memes/', create:'/schreiben/#/collections/memes/new', color:'#ff6fb1' },
    'foto': { label:'Fotos', icon:'▧', href:'/fotos/', create:'/schreiben/#/collections/fotos/new', color:'#ffae67' },
    'kalender': { label:'Kalender', icon:'□', href:'/kalender/', create:'/schreiben/#/collections/kalender/new', color:'#ffe16b' },
    'kanti-lore': { label:'Kanti-Lore', icon:'✦', href:'/kanti-lore/', create:'/schreiben/#/collections/kanti_lore/new', color:'#62dda3' },
  };
  let postsCache, settingsCache;

  const esc = (v='') => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');

  function markdown(input='') {
    let s = esc(input).replace(/\r\n/g,'\n')
      .replace(/^### (.+)$/gm,'<h3>$1</h3>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/^# (.+)$/gm,'<h1>$1</h1>')
      .replace(/^&gt; (.+)$/gm,'<blockquote>$1</blockquote>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
    const lines=s.split('\n'); let out='', list=false;
    for(const line of lines){
      if(line.startsWith('- ')){ if(!list){out+='<ul>';list=true;} out+=`<li>${line.slice(2)}</li>`; }
      else { if(list){out+='</ul>';list=false;} if(/^<(h[1-3]|blockquote)>/.test(line))out+=line; else if(line.trim())out+=`<p>${line}</p>`; }
    }
    if(list)out+='</ul>'; return out;
  }

  async function fetchJSON(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }

  async function settings() { return settingsCache ??= await fetchJSON('/data/settings.json'); }
  async function publicPosts() { return postsCache ??= await fetchJSON('/data/posts.json'); }

  function loadError(mount) {
    if (!mount) return;
    mount.innerHTML = '<div class="empty-state" role="status">D Date händ nöd chönne lade. <button class="btn btn-ghost" type="button">Nomal probiere</button></div>';
    mount.querySelector('button').addEventListener('click', () => location.reload());
  }

  function postCard(p){
    const m=meta[p.category]||meta.erinnerig;
    let image = '<span class="placeholder-orb" aria-hidden="true"></span>';
    if (p.image) {
      const localPhoto = p.image.startsWith('/uploads/') && /\.(?:jpe?g|png|webp)$/i.test(p.image);
      const src = localPhoto ? '/.netlify/images?' + new URLSearchParams({ url: p.image, w: '800', fm: 'webp' }) : p.image;
      image = `<img src="${esc(src)}" ${localPhoto ? `data-original="${esc(p.image)}"` : ''} alt="${esc(p.title)}" loading="lazy" decoding="async">`;
    }
    return `<article class="post-card fade-up"><a href="/beitrag/?id=${encodeURIComponent(p.id)}"><div class="post-media">${image}</div><div class="post-body"><span class="tag" style="border-color:${m.color}44;color:${m.color}">${esc(m.label)}</span><h3>${esc(p.title)}</h3><p>${esc(p.excerpt||'')}</p><div class="post-meta"><span>vo ${esc(p.author||'Anonym')}</span><span>${relative(p.date)}</span></div></div></a></article>`;
  }

  function nav(){
    const page=document.body.dataset.page||'home';
    const items=[['home','⌂','Start','/start/'],['erinnerungen','◉','Erinnerige','/erinnerungen/'],['kalender','□','Kalender','/kalender/'],['lehrer-sprueche','“','Lehrer-Sprüch','/lehrer-sprueche/'],['memes','☺','Memes','/memes/'],['fotos','▧','Fotos','/fotos/'],['kanti-lore','✦','Kanti-Lore','/kanti-lore/'],['flashback','◁','Flashback','/flashback/'],['roulette','⊛','Roulette','/roulette/']];

    return `<aside class="sidebar"><a class="brand" href="/start/"><span class="brand-mark">◇</span><span><strong>KANTI<br>ZIITKAPSLE</strong><small>EUSE STORY. FÜR IMMER.</small></span></a><nav class="nav-list">${items.map(([k,i,l,h])=>`<a class="nav-item ${page===k?'active':''}" href="${h}"><span class="nav-icon">${i}</span>${l}</a>`).join('')}</nav><div class="sidebar-sep"></div><nav class="nav-list"><a class="nav-item ${page==='schueler'?'active':''}" href="/schueler/"><span class="nav-icon">♙</span>Schülerbereich</a><a class="nav-item ${page==='schreiben'?'active':''}" href="/schreiben/"><span class="nav-icon">✎</span>Öppis iiträge</a><a class="nav-item ${page==='admin'?'active':''}" href="/admin/" data-admin-only hidden><span class="nav-icon">⚙</span>Admin</a></nav><div class="sidebar-foot">Für d Klass. Für später. Für all die Momänt, wo mer susch vergisst.</div></aside><div class="mobile-overlay" data-nav-close></div>`;
  }
  function topbar(){return `<header class="topbar"><button class="icon-btn mobile-nav-toggle" type="button" data-nav-toggle aria-label="Menü öffne">☰</button><label class="search-wrap"><span>⌕</span><input data-global-search placeholder="Suech Erinnerige, Sprüch, Memes …"></label><div class="top-actions"><button class="user-chip" type="button" data-user-action aria-label="Login öffne"><span class="avatar" data-user-avatar>↗</span><span class="user-meta"><strong data-user-name>Login</strong><small data-user-role>Gast</small></span></button></div></header>`;}
  function mountShell(){
    const shell=document.querySelector('[data-shell]'); if(!shell)return; shell.insertAdjacentHTML('afterbegin',nav()); const main=shell.querySelector('.main'); if(main)main.insertAdjacentHTML('afterbegin',topbar());
    document.querySelector('[data-nav-toggle]')?.addEventListener('click',()=>document.body.classList.toggle('nav-open')); document.querySelector('[data-nav-close]')?.addEventListener('click',()=>document.body.classList.remove('nav-open'));
    document.querySelectorAll('.nav-item').forEach(a=>a.addEventListener('click',()=>document.body.classList.remove('nav-open')));
    document.querySelector('[data-global-search]')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.currentTarget.value.trim())location.href=`/erinnerungen/?q=${encodeURIComponent(e.currentTarget.value.trim())}`;});
    document.querySelector('[data-user-action]')?.addEventListener('click',async () => {
      const identity = await window.KantiAuth.init();
      if (!identity) return;
      if (identity.currentUser()) location.href = '/schueler/';
      else window.KantiAuth.login();
    });
  }

  function countdownDisplay(prefix) {
    const digits = Object.fromEntries(['days', 'hours', 'minutes', 'seconds'].map(key =>
      [key, document.querySelector(`[data-${prefix}-${key}]`)]));
    return (target, now) => {
      for (const [key, value] of Object.entries(countdownParts(target, now))) {
        if (digits[key].textContent !== value) digits[key].textContent = value;
      }
    };
  }

  function showHoliday(holidays, today) {
    const current = holidays.find(period => period.start <= today && today <= period.end);
    const next = holidays.find(period => period.start > today);
    const status = document.querySelector('[data-holiday-current]');
    status.hidden = !current;
    if (current) status.textContent = `${current.name} · Mir händ Ferie bis ${fmt(dayKey(current.end))}.`;
    const dates = document.querySelector('[data-holiday-dates]');
    dates.hidden = !next;
    document.querySelector('[data-holiday-timer]').hidden = !next;
    document.querySelector('[data-holiday-name]').textContent = next?.name || 'Kei wiitere Ferie iitreit.';
    if (!next) return null;
    const start = dayKey(next.start);
    dates.textContent = next.start === next.end ? fmt(start) : `${fmt(start)} – ${fmt(dayKey(next.end))}`;
    return instant(start);
  }

  function startCountdown(site) {
    const target = instant(site.graduation_date);
    const firstDay = schoolDay(site.school_start_date);
    const lastDay = schoolDay(target);
    const free = new Set((site.school_free_days || []).map(item => schoolDay(item?.date ?? item)).filter(day => day !== null));
    const holidays = holidayPeriods(site.school_holidays);
    const school = document.querySelector('[data-school-days]');
    const since = document.querySelector('[data-school-since]');
    const end = document.querySelector('[data-school-target]');
    const showGraduationTime = countdownDisplay('count');
    const showHolidayTime = countdownDisplay('holiday-count');
    document.querySelector('[data-countdown-setup]').hidden = !!target;
    if (target) {
      end.textContent = `Schuelschluss: ${fmt(site.graduation_date, true)} (Schwiizer Ziit)`;
      school.querySelector('span').textContent = 'Schueltäg nach hüt (ohni Wuchenänd, Ferie und iitreiti freii Täg)';
    } else {
      school.querySelector('strong').textContent = 'Offe';
      school.querySelector('span').textContent = 'De genaue Schuelschluss wird vom Admin festgleit.';
    }

    let previousDay;
    let holidayTarget;
    function tick() {
      const now = new Date();
      const today = schoolDay(now);
      if (today !== previousDay) {
        previousDay = today;
        holidayTarget = showHoliday(holidays, today);
        if (firstDay !== null) {
          const elapsed = today - firstDay;
          const label = elapsed < 0 ? `no ${-elapsed} Täg bis zum Start` : `${elapsed} Täg sit em Start`;
          since.textContent = `Schuelstart: ${fmt(site.school_start_date)} · ${label}`;
        }
        if (target) school.querySelector('strong').textContent = schoolDaysLeft(today, firstDay, lastDay, free, holidays);
      }
      if (target) showGraduationTime(target, now);
      if (holidayTarget) showHolidayTime(holidayTarget, now);
    }
    tick();
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }

  function flashbackSections(posts, compact = false) {
    const { week, archive, friday } = weeklyFlashbacks(posts);
    const period = `${fmt(dayKey(friday - 6))} – ${fmt(dayKey(friday))}`;
    const sections = [
      { title: 'Flashback vo de Wuche', period, post: week, empty: 'Kei Iitrag i dere Wuche.' },
      { title: 'Flashback us de ganze Ziit', post: archive, empty: 'No kei Iiträg für en Flashback.' },
    ];
    return sections.map(({ title, period, post, empty }) => {
      const content = post ? (compact
        ? `<h3>${esc(post.title)}</h3><p class="section-sub">${esc(post.excerpt || '')}</p><a href="/beitrag/?id=${encodeURIComponent(post.id)}">Aaluege →</a>`
        : postCard(post)) : `<p class="section-sub">${empty}</p>`;
      return `<section class="flashback-part"><h2 class="card-title">${title}</h2>${period ? `<p class="section-sub">${period}</p>` : ''}${content}</section>`;
    }).join('');
  }

  async function renderHomeSettings() {
    const site = await settings();
    const fields = { '[data-hero-kicker]': site.hero_kicker, '[data-hero-1]': site.hero_title_1,
      '[data-hero-2]': site.hero_title_2, '[data-hero-text]': site.hero_text, '[data-quote]': site.quote };
    for (const [selector, value] of Object.entries(fields)) {
      if (value) document.querySelector(selector).textContent = value;
    }
    startCountdown(site);
  }

  async function renderHomePosts() {
    const list = await publicPosts();
    const featured = list.filter(post => post.featured);
    if (featured.length) {
      document.querySelector('[data-featured-posts]').innerHTML = featured.map(postCard).join('');
      document.querySelector('[data-featured-section]').hidden = false;
    }
    const latest = recentPosts(list);
    const recent = document.querySelector('[data-recent-posts]');
    if (recent) recent.innerHTML = latest.length ? latest.slice(0, 6).map(postCard).join('') : '<div class="empty-state">Kei neui Iiträg i de letschte 7 Täg.</div>';
    const mount = document.querySelector('[data-home-flashback]');
    if (mount) mount.innerHTML = flashbackSections(list, true);
  }

  async function renderCollection(category){
    const list=(await publicPosts()).filter(p=>!category||p.category===category);const mount=document.querySelector('[data-post-list]');if(!mount)return;
    const q=(new URLSearchParams(location.search).get('q')||'').trim().toLowerCase();
    const search=document.querySelector('[data-page-search]');if(search)search.value=q;
    const apply=()=>{const term=(search?.value??q).trim().toLowerCase();const filtered=list.filter(p=>!term||`${p.title} ${p.excerpt} ${p.body} ${p.author} ${(p.tags||[]).join(' ')}`.toLowerCase().includes(term));mount.innerHTML=filtered.length?filtered.map(postCard).join(''):'<div class="empty-state">Nüt gfunde. Oder no nüt iitreit. 🙂</div>';};
    search?.addEventListener('input',apply);apply();
  }

  async function renderCalendar() {
    const list = await publicPosts();
    const grid = document.querySelector('[data-calendar-grid]');
    const title = document.querySelector('[data-calendar-title]');
    const dayList = document.querySelector('[data-calendar-day-list]');
    const monthFormat = new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    const byDay = new Map();
    for (const post of list) {
      const key = schoolDay(post.date);
      if (key === null) continue;
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(post);
    }
    let selected = schoolDay(new Date());
    function draw() {
      const cursor = dateForDay(selected);
      const today = schoolDay(new Date());
      title.textContent = monthFormat.format(cursor);
      cursor.setUTCDate(1);
      const first = schoolDay(cursor);
      cursor.setUTCMonth(cursor.getUTCMonth() + 1, 0);
      const last = schoolDay(cursor);
      let html = '<div class="day out"></div>'.repeat((weekday(first) + 6) % 7);
      for (let day = first; day <= last; day++) {
        const items = byDay.get(day) || [];
        const dots = '<i class="day-dot"></i>'.repeat(Math.min(6, items.length));
        html += `<button class="day ${day === selected ? 'selected' : ''} ${day === today ? 'today' : ''}" data-day="${dayKey(day)}" type="button" aria-pressed="${day === selected}"><span class="day-num">${day - first + 1}</span><span class="day-dots">${dots}</span></button>`;
      }
      grid.innerHTML = html;
      const entries = byDay.get(selected) || [];
      const links = entries.map(p => `<a class="mini-item" href="/beitrag/?id=${encodeURIComponent(p.id)}"><strong>${esc(p.title)}</strong><small>${esc(meta[p.category]?.label || 'Iitrag')} · ${esc(p.author || 'Anonym')}</small></a>`);
      dayList.innerHTML = `<h3>${fmt(dayKey(selected))}</h3><div class="mini-list">${links.join('') || '<div class="empty-state">A dem Tag isch no nüt drin.</div>'}</div>`;
    }
    function moveMonth(step) {
      const next = dateForDay(selected);
      const day = next.getUTCDate();
      next.setUTCMonth(next.getUTCMonth() + step + 1, 0);
      next.setUTCDate(Math.min(day, next.getUTCDate()));
      selected = schoolDay(next);
      draw();
    }
    grid.addEventListener('click', event => {
      const button = event.target.closest('[data-day]');
      if (!button) return;
      selected = schoolDay(button.dataset.day);
      draw();
      grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    document.querySelector('[data-cal-prev]').addEventListener('click', () => moveMonth(-1));
    document.querySelector('[data-cal-next]').addEventListener('click', () => moveMonth(1));
    draw();
  }

  async function renderFlashback() {
    const list = await publicPosts();
    const mount = document.querySelector('[data-flashback]');
    if (mount) mount.innerHTML = list.length ? list.map(postCard).join('') : '<div class="empty-state">No kei Iiträg im Archiv.</div>';
  }
  async function renderRoulette(){const list=await publicPosts(),mount=document.querySelector('[data-roulette]');if(!mount)return;const pick=()=>{mount.innerHTML=list.length?postCard(list[Math.floor(Math.random()*list.length)]):'<div class="empty-state">S Roulette isch no leer.</div>';};document.querySelector('[data-roulette-button]')?.addEventListener('click',pick);pick();}
  async function renderDetail(){const id=new URLSearchParams(location.search).get('id'),p=(await publicPosts()).find(x=>x.id===id),mount=document.querySelector('[data-detail]');if(!mount)return;if(!p){mount.innerHTML='<div class="empty-state">Dä Iitrag gits nöd oder er isch entfernt worde.</div>';return;}const m=meta[p.category]||meta.erinnerig;mount.innerHTML=`<article class="glass article"><span class="tag" style="color:${m.color};border-color:${m.color}44">${esc(m.label)}</span><h1>${esc(p.title)}</h1><div class="article-meta">${fmt(p.date,true)}${p.location ? ' · ' + esc(p.location) : ''} · vo ${esc(p.author||'Anonym')}</div>${p.image?`<div class="article-image"><img src="${esc(p.image)}" alt="${esc(p.title)}"></div>`:''}<div class="article-content">${markdown(p.body||p.excerpt||'')}</div></article><aside class="glass glass-pad"><h3>Zurück</h3><p style="color:var(--muted);line-height:1.6">No meh us de Kanti-Ziitkapsle.</p><a class="btn btn-ghost" href="${m.href}">← ${esc(m.label)}</a></aside>`;}

  async function renderStudent(){
    const mount=document.querySelector('[data-student-cards]');if(!mount)return;mount.innerHTML=Object.entries(meta).map(([key,m])=>`<a class="glass dash-card" href="${m.create}"><span class="tag" style="color:${m.color};border-color:${m.color}44">${m.label}</span><h3>${m.icon} Neue ${m.label}</h3><p>Direkt im Decap CMS erfasse${['meme','foto'].includes(key)?' und Bild ufelade':''}.</p></a>`).join('');
    const recent=document.querySelector('[data-student-recent]');const list=recentPosts(await publicPosts());if(recent)recent.innerHTML=list.length?list.map(postCard).join(''):'<div class="empty-state">Kei neui Iiträg i de letschte 7 Täg.</div>';
  }

  async function renderAdminStats() {
    await window.KantiAuth.init();
    const stats = await fetchJSON('/.netlify/functions/admin-page?asset=stats.json');
    const fields = [['Alli', stats.total], ['Sichtbar', stats.visible], ['Pending', stats.pending], ['Bilder', stats.images]];
    document.querySelector('[data-admin-stats]').innerHTML = fields.map(([label, count]) => `<div class="stat"><strong>${Number(count)}</strong><span>${label}</span></div>`).join('');
  }

  function initPage() {
    mountShell();
    document.addEventListener('error', event => {
      const image = event.target;
      if (image instanceof HTMLImageElement && image.dataset.original) {
        const original = image.dataset.original;
        delete image.dataset.original;
        image.src = original;
      }
    }, true);
    window.KantiAuth.init();
    const page = document.body.dataset.page;
    const render = {
      erinnerungen: () => renderCollection(),
      'lehrer-sprueche': () => renderCollection('lehrer-spruch'),
      memes: () => renderCollection('meme'),
      fotos: () => renderCollection('foto'),
      'kanti-lore': () => renderCollection('kanti-lore'),
      kalender: renderCalendar, flashback: renderFlashback, roulette: renderRoulette,
      beitrag: renderDetail, schueler: renderStudent, admin: renderAdminStats,
    };
    if (page === 'home') {
      renderHomeSettings().catch(() => {
        loadError(document.querySelector('[data-school-days]'));
        document.querySelector('[data-holiday-name]').textContent = 'D Feriendate händ nöd chönne lade.';
      });
      renderHomePosts().catch(() => {
        loadError(document.querySelector('[data-recent-posts]'));
        loadError(document.querySelector('[data-home-flashback]'));
      });
    } else if (render[page]) {
      render[page]().catch(() => loadError(document.querySelector('[data-post-list], [data-calendar-day-list], [data-flashback], [data-roulette], [data-detail], [data-student-recent], [data-admin-stats]')));
    }
    document.querySelector('[data-login-button]')?.addEventListener('click', () => window.KantiAuth.login());
    document.querySelector('[data-retry-access]')?.addEventListener('click', () => window.KantiAuth.login());
    document.querySelector('[data-logout]')?.addEventListener('click', () => window.KantiAuth.logout());
  }
  return { initPage, meta };
})();

Kanti.initPage();
