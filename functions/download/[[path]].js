// GET /download/<file> with "Authorization: Bearer <Supabase access token>": streams <file> from the private Supabase Storage
// bucket "downloads" to signed-in users only. Files are never in site/, so there is no public URL for them.
export async function onRequestGet({ request, env, params, next }) {
  const name = [].concat(params.path || []).join('/');
  if (!name) return next(); // /download itself is the download page (download.html), not a file
  if (!/^[\w.-]+$/.test(name)) return new Response('Not found', { status: 404 });
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return new Response('Sign in to download', { status: 401 });
  const u = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + token } });
  if (!u.ok) return new Response('Sign in to download', { status: 401 });
  const f = await fetch(env.SUPABASE_URL + '/storage/v1/object/downloads/' + name, { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY } });
  if (!f.ok) return new Response('Not found', { status: 404 });
  const h = new Headers({ 'Content-Type': f.headers.get('Content-Type') || 'application/octet-stream', 'Cache-Control': 'private, no-store' });
  if (name !== 'checksums.txt') h.set('Content-Disposition', 'attachment; filename="' + name + '"');
  return new Response(f.body, { headers: h });
}
