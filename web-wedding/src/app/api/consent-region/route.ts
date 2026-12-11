import { getCloudflareContext } from '@opennextjs/cloudflare';

// Tells the cookie banner whether this visitor must be asked before analytics
// loads: Quebec and everything outside Canada. Cloudflare already knows the
// region of the request, so the IP address is neither read nor sent anywhere.
// An unknown region means "ask".
export const dynamic = 'force-dynamic';

export async function GET() {
  let required = true;

  // `next dev` always shows the banner, so it can be seen and tested locally.
  if (process.env.NODE_ENV === 'production') {
    try {
      const { cf } = await getCloudflareContext({ async: true });
      required = !(cf?.country === 'CA' && cf.regionCode && cf.regionCode !== 'QC');
    } catch (error) {
      console.warn('[consent-region] no Cloudflare context, asking for consent', error);
    }
  }

  return Response.json({ required }, { headers: { 'Cache-Control': 'private, no-store' } });
}
