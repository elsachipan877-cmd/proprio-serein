import { action } from './lib/abo.mjs';
import { verify, page } from './lib/util.mjs';
export default async (req) => {
  const u = new URL(req.url), q = Object.fromEntries(u.searchParams), p = verify(q.t);
  if (!p) return page('Lien expiré', '<p>Ce lien n’est plus valable. Les liens des emails expirent au bout de quelques semaines.</p>', 410);
  try {
    const r = await action(p, q);
    if (r.redirect) return Response.redirect(r.redirect, 303);
    return page(r.titre, r.html);
  } catch (err) { console.error(err); return page('Oups', '<p>Un problème est survenu. Réessayez dans quelques minutes.</p>', 500); }
};
