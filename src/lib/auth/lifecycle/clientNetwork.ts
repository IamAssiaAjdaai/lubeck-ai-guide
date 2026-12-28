import { isIP } from "node:net";

// Only headers the hosting platform sets itself are trusted. X-Forwarded-For is
// not read on Cloudflare: the caller can choose its first entry there.
export function clientNetwork(headers: Headers): string | undefined {
  const header = process.env.CITYWALK_DATABASE_RUNTIME === "hyperdrive"
    ? "cf-connecting-ip"
    : process.env.VERCEL ? "x-real-ip" : undefined;
  const address = header ? headers.get(header)?.trim().toLowerCase() : undefined;
  if (!address) return undefined;
  const version = isIP(address);
  if (version === 4) return address;
  return version === 6 ? ipv6Network(address) : undefined;
}

/** One subscriber usually holds a whole IPv6 /64, so limit the /64. */
function ipv6Network(address: string): string {
  // The URL parser gives the canonical hex form, also for dotted tails.
  const canonical = new URL(`http://[${address.split("%")[0]}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  // An IPv4 caller written as ::ffff:a.b.c.d must not share one bucket with all others.
  if (groups.slice(0, 5).every(group => group === "0") && groups[5] === "ffff") return canonical;
  return `${groups.slice(0, 4).join(":")}::/64`;
}
