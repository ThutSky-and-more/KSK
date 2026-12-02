import { identityUser } from '../lib/identity-user.mjs';
import assets from '../generated/admin-assets.mjs';

const types = {
  html: 'text/html; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  yml: 'text/yaml; charset=utf-8',
};

export default async (request) => {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers });
  let user;
  try { user = await identityUser(request); }
  catch { return new Response('Identity vorübergehend nöd erreichbar.', { status: 503, headers }); }
  const url = new URL(request.url);
  const raw = url.pathname.startsWith('/admin/')
    ? url.pathname.slice('/admin/'.length)
    : url.searchParams.get('asset') || '';
  const asset = raw === '' || raw === '/' ? 'index.html' : ['cms', 'cms/'].includes(raw) ? 'cms/index.html' : raw;
  if (!user || !Array.isArray(user.roles) || !user.roles.includes('admin')) {
    const status = user ? 403 : 401;
    if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html') && ['index.html', 'cms/index.html'].includes(asset)) {
      const login = await fetch(new URL('/login/index.html', request.url));
      if (login.ok) return new Response(await login.text(), { status, headers: { ...headers, 'Content-Type': types.html } });
    }
    return new Response(null, { status, headers });
  }
  if (!Object.hasOwn(assets, asset)) return new Response(null, { status: 404, headers });
  return new Response(request.method === 'HEAD' ? null : assets[asset], {
    status: 200,
    headers: { ...headers, 'Content-Type': types[asset.split('.').pop()], 'X-Frame-Options': 'SAMEORIGIN' },
  });
};
