(() => {
  const isLoginPage = document.body?.dataset.page === 'login';
  const callback = /(?:^#\/?|&)(?:access_token|invite_token|recovery_token|confirmation_token|email_change_token|error)=/.test(location.hash);
  const returnKey = 'kanti.login.return';
  let ready;
  let checking;
  let revision = 0;

  const rolesOf = user => Array.isArray(user?.app_metadata?.roles) ? user.app_metadata.roles : [];
  const displayName = user => user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Schüeler:in';
  const currentUser = () => window.netlifyIdentity?.currentUser?.() || null;

  function destination(value) {
    if (!value) return null;
    try {
      const url = new URL(value, location.origin);
      const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
      if (url.origin !== location.origin || !['/schueler/', '/schreiben/', '/admin/', '/admin/cms/'].includes(path)) return null;
      // Only CMS navigation fragments belong in a return link. Identity callbacks stay in the widget.
      const fragment = url.hash.startsWith('#/') && !/token=/.test(url.hash) ? url.hash : '';
      return path + fragment;
    } catch {
      return null;
    }
  }

  function readReturn() {
    try { return destination(sessionStorage.getItem(returnKey)); } catch { return null; }
  }

  function rememberReturn(value) {
    try {
      if (value) sessionStorage.setItem(returnKey, value);
      else sessionStorage.removeItem(returnKey);
    } catch { /* The current page still has its own return path. */ }
  }

  // A Netlify 401 renders the login document at the original URL, including a CMS deep link.
  const pageTarget = isLoginPage
    ? destination(location.pathname + location.hash) || destination(new URLSearchParams(location.search).get('next')) || '/schueler/'
    : null;
  const target = callback ? readReturn() || pageTarget : pageTarget;

  function message(text) {
    let el = document.querySelector('[data-auth-message]');
    if (!el && text) {
      el = document.createElement('p');
      el.dataset.authMessage = '';
      el.className = 'auth-notice';
      el.setAttribute('role', 'status');
      document.querySelector('.topbar')?.after(el);
    }
    if (el) { el.hidden = !text; el.textContent = text; }
  }

  function sync(user) {
    const roles = rolesOf(user);
    const name = user ? displayName(user) : 'Login';
    const initials = user ? name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() : '↗';
    document.querySelectorAll('[data-user-name]').forEach(el => el.textContent = name);
    document.querySelectorAll('[data-user-role]').forEach(el => el.textContent = roles.includes('admin') ? 'Admin' : roles.includes('student') ? 'Student' : user ? 'Iigloggt' : 'Gast');
    document.querySelectorAll('[data-user-avatar]').forEach(el => el.textContent = initials);
    document.querySelector('[data-user-action]')?.setAttribute('aria-label', user ? `Schülerbereich vo ${name}` : 'Login öffne');
    document.querySelectorAll('[data-admin-only]').forEach(el => el.hidden = !roles.includes('admin'));
    document.querySelectorAll('[data-auth-only]').forEach(el => el.hidden = !user);
    document.querySelectorAll('[data-guest-only]').forEach(el => el.hidden = !!user);
    window.dispatchEvent(new CustomEvent('kanti:auth', { detail: { user } }));
  }

  // The widget refreshes GoTrue's token but does not renew the Netlify routing cookie.
  async function refreshSession(identity, force = false) {
    const user = identity.currentUser();
    const attempt = revision;
    const jwt = await identity.refresh(force);
    if (!user || identity.currentUser() !== user || attempt !== revision || typeof jwt !== 'string' || !jwt) throw new Error('Session unavailable');
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `nf_jwt=${jwt}; Path=/; SameSite=Lax${secure}`;
  }

  async function checkAccess(identity, user) {
    if (!target || !user || checking) return;
    const attempt = revision;
    checking = true;
    const retry = document.querySelector('[data-retry-access]');
    if (retry) retry.disabled = true;
    message('Zuegang wird prüeft …');
    try {
      const path = target.split('#')[0];
      const probe = () => fetch(path, { method: 'HEAD', credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
      await refreshSession(identity);
      let response = await probe();
      if (response.status === 401 || response.status === 403) {
        // A restored browser session can outlive the edge cookie or a previous role assignment.
        await refreshSession(identity, true);
        if (attempt !== revision) return;
        await user.getUserData();
        response = await probe();
      }
      if (attempt !== revision) return;
      sync(user);
      if (response.ok) {
        rememberReturn(null);
        // A hash-only change would leave the 401 document on screen.
        if (location.pathname === path) {
          history.replaceState(null, '', target);
          location.reload();
        } else location.replace(target);
      } else if (!isLoginPage) {
        location.replace('/login/?' + new URLSearchParams({ next: target }));
      } else if ([401, 403].includes(response.status)) {
        const role = path.startsWith('/admin/') ? 'admin' : 'student oder admin';
        const hasRole = path.startsWith('/admin/') ? rolesOf(user).includes('admin') : rolesOf(user).some(value => ['student', 'admin'].includes(value));
        message(hasRole ? 'D Rolle stimmt, aber Netlify hät d Sitzig nöd bestätigt. Meld dich ab und nomal aa.' : `Du bisch iigloggt. Für dä Bereich bruuchsch d Rolle «${role}».`);
      } else {
        message('De Bereich isch grad nöd erreichbar. Probier s nomal.');
      }
    } catch {
      if (attempt === revision) {
        sync(currentUser());
        message('D Sitzig hät nöd chönne bestätigt werde. Prüef d Verbindig oder meld dich nomal aa.');
      }
    } finally {
      checking = false;
      if (retry) retry.disabled = false;
    }
  }

  function bindWidget(identity) {
    identity.setLocale('de');
    identity.on('login', user => {
      message('');
      sync(user);
      identity.close();
      if (target) void checkAccess(identity, user);
      else rememberReturn(null);
    });
    identity.on('logout', () => {
      revision++;
      sync(null);
      message('');
      rememberReturn(null);
      if (!callback && ['schueler', 'admin'].includes(document.body.dataset.page)) location.replace('/start/');
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted && ['admin', 'schueler', 'login'].includes(document.body.dataset.page)) location.reload();
      else if (event.persisted) sync(identity.currentUser());
    });
    const user = identity.currentUser();
    sync(user);
    if (user && !callback) {
      if (target) void checkAccess(identity, user);
      else void refreshSession(identity).then(() => user.getUserData()).then(() => {
        if (identity.currentUser() === user) sync(user);
      }).catch(() => {
        sync(currentUser());
        message('D Sitzig hät nöd chönne bestätigt werde. Meld dich nomal aa.');
      });
    }
    return identity;
  }

  function init() {
    if (ready) return ready;
    if (window.netlifyIdentity) ready = Promise.resolve().then(() => bindWidget(window.netlifyIdentity));
    else ready = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/vendor/netlify-identity-widget.js';
      script.onload = () => resolve(window.netlifyIdentity);
      script.onerror = () => { script.remove(); reject(new Error('Widget unavailable')); };
      document.head.appendChild(script);
    }).then(bindWidget);
    // The browser bundle initializes itself, including invite and recovery callbacks.
    ready = ready.catch(() => {
      ready = null;
      message('S Login hät nöd chönne lade. Klick uf Login, zum nomal probiere.');
      return null;
    });
    return ready;
  }

  async function login() {
    const identity = await init();
    if (!identity) return;
    message('');
    rememberReturn(pageTarget);
    if (pageTarget && identity.currentUser()) await checkAccess(identity, identity.currentUser());
    else identity.open('login');
  }

  window.KantiAuth = {
    init, login, user: currentUser, rolesOf, displayName,
    roles: () => rolesOf(currentUser()),
    async logout() {
      const identity = await init();
      if (!identity) return;
      await identity.logout();
      // The widget can already be signed out while its client still holds a stale session.
      const remaining = identity.currentUser();
      if (remaining) await remaining.logout();
      sync(null);
      message('');
      rememberReturn(null);
    },
  };
})();
