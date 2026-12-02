import { getUser } from '@netlify/identity';

export async function identityUser(request, siteUrl = process.env.URL) {
  const authorization = request.headers.get('authorization');
  const cookie = /(?:^|;\s*)nf_jwt=([^;]+)/.exec(request.headers.get('cookie') ?? '');
  const token = authorization ? /^Bearer ([\w.-]+)$/i.exec(authorization)?.[1] : cookie?.[1];

  if (!authorization && !cookie) return getUser();
  if (!token || !/^[\w.-]+$/.test(token)) return null;
  if (!siteUrl) throw new Error('Identity site URL missing');

  const response = await fetch(new URL('/.netlify/identity/user', siteUrl), {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if ([401, 403].includes(response.status)) return null;
  if (!response.ok) throw new Error('Identity user verification failed');

  const user = await response.json();
  if (typeof user.id !== 'string' || !user.id) return null;
  return {
    id: user.id,
    roles: Array.isArray(user.app_metadata?.roles) ? user.app_metadata.roles : [],
  };
}
