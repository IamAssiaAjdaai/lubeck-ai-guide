import { beforeEach, expect, it, vi } from "vitest";
const mocks=vi.hoisted(()=>({session:vi.fn(),fetch:vi.fn()}));
vi.mock("../src/lib/auth/client",()=>({nativeAuthClient:{getSession:mocks.session}}));
vi.mock("../src/lib/api/instance",()=>({citywalkApi:{fetchAuthenticated:mocks.fetch}}));
import { cityPassEndLabel, readCityUnlock, readCityUnlockAccess } from "../src/lib/cityUnlockAccess";
beforeEach(()=>{vi.resetAllMocks();mocks.session.mockResolvedValue({data:{user:{id:"owner"}}});mocks.fetch.mockResolvedValue(Response.json({citySlug:"lubeck",scopeType:"city",scopeKey:"lubeck",tier:"city_pass",active:true}));});
it("rechecks server ownership rather than trusting persisted client flags",async()=>{expect(await readCityUnlock("lubeck","owner")).toBe(true);expect(mocks.fetch).toHaveBeenCalledWith("/api/commerce/city-unlock/lubeck",{headers:{"X-Citywalk-Account":"owner"}});});
it("guest never borrows the last signed-in user's access",async()=>{mocks.session.mockResolvedValue({data:null});expect(await readCityUnlock("lubeck")).toBe(false);expect(mocks.fetch).not.toHaveBeenCalled();});
it("rejects a session change while the entitlement request is in flight",async()=>{mocks.session.mockResolvedValueOnce({data:{user:{id:"owner"}}}).mockResolvedValueOnce({data:{user:{id:"other"}}});await expect(readCityUnlock("lubeck","owner")).rejects.toThrow("account-changed");});
it.each([401,403,503])("fails closed on HTTP %s",async status=>{mocks.fetch.mockResolvedValue(Response.json({active:true},{status}));await expect(readCityUnlock("lubeck","owner")).rejects.toThrow();});
it("rejects malformed, wrong-city or wrong-scope evidence",async()=>{for(const body of [{active:true},{citySlug:"hamburg",scopeType:"city",scopeKey:"lubeck",tier:"city_pass",active:true},{citySlug:"lubeck",scopeType:"feature",scopeKey:"lubeck",tier:"city_pass",active:true},{citySlug:"lubeck",scopeType:"city",scopeKey:"legacy",tier:"city_pass",active:true},{citySlug:"lubeck",scopeType:"city",scopeKey:"lubeck",tier:"unknown",active:true}]){mocks.fetch.mockResolvedValue(Response.json(body));await expect(readCityUnlock("lubeck","owner")).rejects.toThrow();}});
it("reads when the pass ends, and ignores a broken date",async()=>{
 const body={citySlug:"lubeck",scopeType:"city",scopeKey:"lubeck",tier:"city_pass",active:true};
 mocks.fetch.mockResolvedValueOnce(Response.json({...body,expiresAt:"2026-12-23T10:00:00.000Z"}));
 const {expiresAt}=await readCityUnlockAccess("lubeck","owner");expect(expiresAt).toBe(Date.parse("2026-12-23T10:00:00Z"));
 expect(cityPassEndLabel(expiresAt!,"en")).toMatch(/^Pass active until .*23/);
 mocks.fetch.mockResolvedValueOnce(Response.json({...body,expiresAt:"soon"}));
 expect(await readCityUnlockAccess("lubeck","owner")).toEqual({active:true,tier:"city_pass"});
});
