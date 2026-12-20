# Separate addresses for staff and partners

| Address | Who | What it serves |
| --- | --- | --- |
| `getcitywalk.com` | travelers, the app, museums and hotels that are interested | homepage, `/museen-hotels`, legal pages, `/open`, `/listen`, `/preview`, `/api` |
| `admin.getcitywalk.com` | CITYWALK staff | `/admin/*` |
| `partner.getcitywalk.com` | signed-in partners | `/partner/*` |

One Worker and one database serve all three. `src/proxy.ts` picks the pages by
address, using `src/lib/staffHosts.ts`. Every page and API still checks the
signed-in membership itself; the address grants nothing.

The addresses are derived from `BETTER_AUTH_URL`, which stays
`https://getcitywalk.com`. The released app, social sign-in callbacks, password
reset, phone previews, QR codes and legal links keep using it. `/api` answers on
all three addresses.

## The switch: `CITYWALK_STAFF_HOSTS`

| Value | Effect |
| --- | --- |
| unset | off; previews and local development by default |
| `available` | both addresses work if someone opens them; `getcitywalk.com/admin` and `/partner` keep working as before |
| `primary` | additionally `getcitywalk.com/partner` redirects to the partner address, `getcitywalk.com/admin` goes to the homepage (staff open the admin address directly; `/admin/invite` links already sent still arrive), and invitation and city-request emails link there |

It is a reviewed text binding in `cloudflare.config.ts` and
`cloudflare-production-binding-baseline.json`. Production is
`primary` since the release after 2026-12-20; both addresses answered before that.

## Turning it on

1. Deploy a release that contains this change. Nothing changes for anyone yet.
2. Cloudflare dashboard → Workers & Pages → `citywalk-production` → Settings →
   Domains & Routes → Add → Custom domain: add `admin.getcitywalk.com`, then
   `partner.getcitywalk.com`. Cloudflare creates the DNS records and certificates.
3. In the CORS policy of the media storage bucket, add both `https://` addresses
   next to `https://getcitywalk.com`. Photos and audio are uploaded from the
   browser straight to the bucket, so uploads fail on the new addresses without it.
4. Open both addresses, sign in, save something and upload a photo on each.
   Cookies belong to one address, so everyone signs in once more.
5. Only then change the value to `primary` in both files in a small pull request
   and deploy it.

Never set `primary` before step 4 works: staff and partners would have
no address that answers.

**Going back:** set `available` again and deploy. Links in emails that were
already sent need the custom domains to stay in place.

## Trying it locally

`next start` shortens redirects to its own name (`localhost`), so use another
local name as the site:

```bash
BETTER_AUTH_URL=http://citywalk.localhost:3000 CITYWALK_STAFF_HOSTS=primary npm run start
```

Then open `http://admin.citywalk.localhost:3000` and
`http://partner.citywalk.localhost:3000`.
