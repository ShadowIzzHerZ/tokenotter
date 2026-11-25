// Bare domain goes to www; login, dashboard and account stay out of search.
export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.hostname === 'tokenotter.com') {
    url.hostname = 'www.tokenotter.com';
    return Response.redirect(url.toString(), 301);
  }
  const res = await next();
  if (/^\/(login|dashboard|account|download|plans)(\.html)?$/.test(url.pathname)) {
    const r = new Response(res.body, res);
    r.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return r;
  }
  return res;
}
