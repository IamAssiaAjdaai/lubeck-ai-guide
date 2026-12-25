// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createCuratedProgress } from "@citywalk/traveler-core";
import { afterEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ locale: "en", city: "test-city", status: "available", missing: false, cityPass: false, stops: vi.fn(), estimate: 45, retry: vi.fn(), push: vi.fn() }));
vi.mock("react-native", () => ({ Platform: { OS: "ios" }, useWindowDimensions:()=>({fontScale:1}), StyleSheet: { create: (s: unknown) => s, flatten: (s: unknown[]) => Object.assign({}, ...s.filter(Boolean)) }, View: ({children}:React.PropsWithChildren) => <div>{children}</div>, ScrollView: ({children}:React.PropsWithChildren) => <div>{children}</div> }));
vi.mock("expo-router", () => ({ useRouter:()=>({push:state.push}), useFocusEffect:(callback:()=>void)=>React.useEffect(callback,[callback]), Stack:{Screen:()=>null}, useLocalSearchParams:()=>({citySlug:"test-city",tourSlug:"published-tour"}), Link:({children,href,asChild}:React.PropsWithChildren<{href:unknown;asChild?:boolean}>)=>{
  if(asChild && Array.isArray((React.Children.only(children) as React.ReactElement<{style?:unknown}>).props.style)) throw new Error("Expo Slot cannot accept array styles");
  return <a data-route={JSON.stringify(href)}>{children}</a>;
} }));
vi.mock("../src/components/ui",()=>({
  Screen:({children,footer}:React.PropsWithChildren<{footer?:React.ReactNode}>)=><main>{children}{footer}</main>,
  AppText:({children}:React.PropsWithChildren)=><span>{children}</span>,
  PressableSurface:({children,onPress,accessibilityLabel}:React.PropsWithChildren<{onPress?():void;accessibilityLabel?:string}>)=><button aria-label={accessibilityLabel} onClick={onPress}>{children}</button>,
  PrimaryButton:({label,disabled,onPress}:{label:string;disabled?:boolean;onPress?():void})=><button disabled={disabled} onClick={onPress}>{label}</button>,
  StatusMessage:({children}:React.PropsWithChildren)=><p role="status">{children}</p>,
}));
vi.mock("../src/components/NativeCityMap",()=>({NativeCityMap:({places,onSelectPlace}:{places:{slug:string}[];onSelectPlace(slug:string):void})=><button onClick={()=>onSelectPlace(places[1].slug)}>Map stop 2</button>}));
vi.mock("../src/components/NativeContentImage",()=>({NativeContentImage:()=>null}));
vi.mock("../src/components/NativeIcon",()=>({NativeIcon:()=>null}));
vi.mock("../src/components/MediaAttribution",()=>({MediaAttribution:()=>null}));
vi.mock("../src/components/CitywalkLoading",()=>({CitywalkLoading:()=> <p>Loading</p>}));
vi.mock("../src/components/ContentRecovery",()=>({ContentRecovery:({retry}:{retry():void})=><button onClick={retry}>Retry content</button>}));
vi.mock("../src/components/CityPassLock",()=>({CityPassLock:({status}:{status:string})=><p>{`City Pass ${status}`}</p>}));
vi.mock("../src/lib/cityPassContent",()=>({loadCityPassStops:state.stops}));
vi.mock("../src/lib/explorePhotography",()=>({explorePhotography:()=>undefined}));
vi.mock("../src/lib/api/instance",()=>({citywalkApi:{resolveUrl:(url:string)=>url}}));
vi.mock("../src/localization/LocaleProvider",()=>({useNativeLocale:()=>({locale:state.locale,direction:"ltr",messages:{minutes:"min",stops:"stops",visitMinutes:"min visit",unavailable:"Unavailable",fallbackContent:"Fallback"}})}));
vi.mock("../src/hooks/usePublicContent",()=>({usePublicCity:()=>({status:state.status,retry:state.retry,data:{city:{slug:state.city,content:{name:"Selected city"}},places:(state.missing?["first"]:["first","second"]).map(slug=>({slug,content:{name:slug},resolvedLocale:"en",coordinates:{lat:53.8,lng:10.7},media:[]})),tours:[{slug:"published-tour",content:{title:"Real published title",shortDescription:"Published description"},resolvedLocale:"en",estimatedDurationMinutes:state.estimate,media:[],...(state.cityPass?{cityPass:{stopCount:2,visitMinutes:30}}:{}),stops:state.cityPass?[]:[{placeSlug:"second",position:2,visitDurationMinutes:10},{placeSlug:"first",position:1,visitDurationMinutes:20}]}]}})}));
const progressStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  return { values, getItem: vi.fn(async (key: string) => values.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => { values.set(key, value); }) };
});
vi.mock("@react-native-async-storage/async-storage", () => ({ default: progressStore }));
import TourScreen from "../src/app/city/[citySlug]/tour/[tourSlug]";
afterEach(()=>{cleanup();progressStore.values.clear();state.locale="en";state.city="test-city";state.status="available";state.missing=false;state.cityPass=false;state.estimate=45;vi.clearAllMocks();});
it("shows the size of a City Pass walk but not its route",async()=>{
  state.cityPass=true;state.stops.mockResolvedValue(undefined);render(<TourScreen/>);
  expect(await screen.findByText("City Pass locked")).toBeTruthy();
  expect(screen.getByText("30 min at stops · 2 stops")).toBeTruthy();
  expect(screen.queryByText("first")).toBeNull();expect(screen.queryByRole("button",{name:"Start Walk"})).toBeNull();
});
it("opens the route of a City Pass walk for a pass holder",async()=>{
  state.cityPass=true;state.stops.mockResolvedValue([{placeSlug:"first",position:1,visitDurationMinutes:20}]);render(<TourScreen/>);
  expect(await screen.findByRole("button",{name:"Start Walk"})).toBeTruthy();
  expect(screen.getByText("first")).toBeTruthy();expect(state.stops).toHaveBeenCalledWith("test-city","published-tour");
});
it.each(["en","de"])("keeps %s guest browsing outside trip execution until Start Walk",async locale=>{
  state.locale=locale;render(<TourScreen/>);
  expect(screen.getByText("Real published title")).toBeTruthy();expect(screen.getByText(locale==="de"?"30 Min. an den Stopps · 2 stops":"30 min at stops · 2 stops")).toBeTruthy();
  const start=screen.getByRole("button",{name:locale==="de"?"Spaziergang starten":"Start Walk"});
  await waitFor(()=>expect((start as HTMLButtonElement).disabled).toBe(false));
  expect(state.push).not.toHaveBeenCalled();
  expect(progressStore.setItem).not.toHaveBeenCalled();
  fireEvent.click(start);
  await waitFor(()=>expect(state.push).toHaveBeenCalledOnce());
  expect(state.push.mock.calls[0][0].params).toMatchObject({citySlug:"test-city",placeSlug:"first",tripStops:"first,second",tripIndex:"0",tripSource:"published"});
  expect(progressStore.setItem).toHaveBeenCalledOnce();
  const stop=screen.getByRole("button",{name:locale==="de"?"Stopp 2: second · 10 min visit":"Stop 2: second · 10 min visit"}).closest("a")!;
  expect(JSON.parse(stop.dataset.route!).params).toEqual({citySlug:"test-city",placeSlug:"second"});
  expect(document.querySelectorAll('a[data-route*="tripSource"]')).toHaveLength(0);
  fireEvent.click(screen.getByRole("button",{name:"Map stop 2"}));
  const browse=screen.getByRole("button",{name:locale==="de"?"Ort entdecken: second":"Explore place: second"}).closest("a")!;
  expect(JSON.parse(browse.dataset.route!).params).toEqual({citySlug:"test-city",placeSlug:"second"});
  expect(screen.queryByRole("button",{name:/save|speichern/i})).toBeNull();
});
it("selects a stop from the numbered stop strip and keeps the stop list link",()=>{
  render(<TourScreen/>);
  expect(screen.queryByRole("button",{name:"Explore place: second"})).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Stop 2: second"}));
  expect(screen.getByRole("button",{name:"Explore place: second"})).toBeTruthy();
});
it("rejects a different-city response",()=>{state.city="other-city";render(<TourScreen/>);expect(screen.getByRole("status").textContent).toBe("Unavailable");expect(screen.queryByText("Real published title")).toBeNull();});
it("does not start a route with unresolved stops or display partial geometry",()=>{state.missing=true;render(<TourScreen/>);expect(screen.getByRole("button",{name:"Start Walk"}).hasAttribute("disabled")).toBe(true);expect(screen.queryByText("Map stop 2")).toBeNull();});
it("shows content loading and retryable failure states",()=>{state.status="loading";const view=render(<TourScreen/>);expect(screen.getByText("Loading")).toBeTruthy();state.status="error";view.rerender(<TourScreen/>);fireEvent.click(screen.getByRole("button",{name:"Retry content"}));expect(state.retry).toHaveBeenCalledOnce();expect(screen.queryByText("Start Walk")).toBeNull();});

it.each(["en","de"])("explains the unverified published timing in %s without presenting it as full duration", locale=>{
  state.locale=locale;state.estimate=10;render(<TourScreen/>);
  expect(screen.getByText(locale === "de" ? /Min. an den Stopps · 2/ : /min at stops · 2/)).toBeTruthy();
  expect(screen.getByText(locale === "de" ? "Geh- und Gesamtzeit unbestätigt" : "Walking & total time unverified")).toBeTruthy();
  expect(screen.queryByText(/Published estimate:|Veröffentlichte Schätzung:/)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:locale==="de"?"Zeitangaben erläutern":"Explain duration estimates"}));
  expect(screen.getByText(locale==="de"?/Veröffentlichte Schätzung: 10 Min/:/Published estimate: 10 min/)).toBeTruthy();
  expect(screen.getByText(locale==="de"?/Sie wird deshalb nicht als Gesamtdauer verwendet/:/not used as the full experience duration/)).toBeTruthy();
  expect(screen.queryByText("10 min · 2 stops")).toBeNull();
});

it("hydrates an existing published walk and resumes the same stop across preview remounts", async () => {
  const key = "citywalk:native:v1:curated:test-city:published-tour";
  const initial = createCuratedProgress("test-city", "published-tour", ["first", "second"], 100);
  const saved = JSON.stringify({ ...initial, statuses: ["visited", "pending"], updatedAt: 101 });
  progressStore.values.set(key, saved);
  const first = render(<TourScreen />);
  await waitFor(() => expect((screen.getByRole("button", { name: "Start Walk" }) as HTMLButtonElement).disabled).toBe(false));
  first.unmount();

  render(<TourScreen />);
  const start = screen.getByRole("button", { name: "Start Walk" }) as HTMLButtonElement;
  await waitFor(() => expect(start.disabled).toBe(false));
  fireEvent.click(start);
  await waitFor(() => expect(state.push).toHaveBeenCalledOnce());
  expect(state.push.mock.calls[0][0].params).toMatchObject({
    citySlug: "test-city", placeSlug: "second", tripStops: "first,second", tripIndex: "1", tripSource: "published",
  });
  expect(progressStore.setItem).not.toHaveBeenCalled();
  expect([...progressStore.values]).toEqual([[key, saved]]);
});
