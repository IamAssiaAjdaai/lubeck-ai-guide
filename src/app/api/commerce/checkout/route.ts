/** Native IAP only. Historical webhook reconciliation remains independently available. */
export async function POST() {
  return Response.json({ error: "WEB_CHECKOUT_DISABLED" }, {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
}
