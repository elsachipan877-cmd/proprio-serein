import { quotidien } from './lib/abo.mjs';
export default async () => { const f = await quotidien(); console.log('abo-quotidien', JSON.stringify(f)); return new Response('ok'); };
// Tous les jours à 7 h UTC (8 h ou 9 h à Paris).
export const config = { schedule: '0 7 * * *' };
