import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { BrandContext } from "@marketing/core";
import { api } from "./api";
import { serviceCity, serviceCitySchema, withServiceCity } from "./businessProfile";
import { safeWorkspaceDestination, workspaceView } from "./routes";
import PackWorkspace from "./PackWorkspace";
import TesterGuide from "./TesterGuide";
import CompetitorWorksheet from "./CompetitorWorksheet";
import CalendarScreen from "./CalendarScreen";
import WorkspaceOverview from "./WorkspaceOverview";
import CreativeStudio from "./CreativeStudio";
import "./workspace.css";
import AuthForm from "./auth/AuthForm";
import "./pilot.css";
import "./studio.css";
import "./reference.css";
import PdfImport from './PdfImport';
import WorkspaceIdentity from "./WorkspaceIdentity";
import { House, CalendarDays, SquarePen, Files, Palette, Settings2, Images, ShieldCheck, UserRound, ChevronDown, LogOut } from "lucide-react";
const workspaceNav = [
  {key:"overview",label:"Start",shortLabel:"Start",icon:House,primary:true},
  {key:"calendar",label:"Kalender",shortLabel:"Kalender",icon:CalendarDays,primary:true},
  {key:"campaigns",label:"Erstellen",shortLabel:"Erstellen",icon:SquarePen,primary:true},
  {key:"contents",label:"Meine Inhalte",shortLabel:"Inhalte",icon:Files,primary:true},
  {key:"projects",label:"Unternehmen & Wissen",shortLabel:"Wissen",icon:Palette,primary:false},
  {key:"media",label:"Medien",shortLabel:"Medien",icon:Images,primary:false},
  {key:"usage",label:"Einstellungen",shortLabel:"Konto",icon:Settings2,primary:false},
];
type Project = { id: string; name: string; revision: number; role?: string };
type Detail = Project & {
  context: BrandContext | null;
  evidence: { factId: string; snippet: string }[];
  history: number[];
};
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export default function PilotApp() {
  const [session, setSession] = useState<{ user: { name: string } } | null>(
      null,
    ),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [demo, setDemo] = useState(false);
  const [liveText, setLiveText] = useState(false);
  const [localRegistration, setLocalRegistration] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]),
    [detail, setDetail] = useState<Detail | null>(null),
    [tab, setTab] = useState("overview");
  const [resumeId, setResumeId] = useState<string | undefined>();
  const [brandSection, setBrandSection] = useState<"profile"|"kit">("profile");
  const [packDirty, setPackDirty] = useState(false);
  const [voiceSaved, setVoiceSaved] = useState("");
  function navigateTab(next: string) {
    if (packDirty && next !== tab) {
      setError(
        "Bitte speichere oder verwirf deine Änderungen im Marketing-Pack, bevor du den Bereich wechselst.",
      );
      return;
    }
    setError("");
    setTab(next);
    history.replaceState(null, "", next === "overview" ? "/workspace" : `/workspace?view=${next}`);
  }
  const [name, setName] = useState(""),
    [website, setWebsite] = useState(""),
    [summary, setSummary] = useState(""),
    [city, setCity] = useState(""),
    [cityError, setCityError] = useState(""),
    [claims, setClaims] = useState("");
  const [manualFallback, setManualFallback] = useState(false);
  const [intakeError, setIntakeError] = useState("");
  const [selected, setSelected] = useState<string[]>([]),
    [ack, setAck] = useState(false);

  function rememberedProject(items: Project[]) {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem("wirkfaden:selected-project");
    } catch {
      // Storage may be unavailable.
    }
    return items.find(p => p.id === saved)?.id ?? items[0]?.id;
  }

  async function refreshSession() {
    const current = await api<typeof session>("/api/auth/get-session");
    setSession(current);
    const destination = safeWorkspaceDestination(new URLSearchParams(location.search).get("next"));
    history.replaceState(null, "", destination);
    setTab(workspaceView(destination));
    setResumeId(undefined);
    if (current) { const items = await api<Project[]>("/api/projects"); setProjects(items); const selectedId = rememberedProject(items); if (selectedId) await open(selectedId); }
  }
  useEffect(() => {
    let active = true;
    void api<{ demo: boolean; localRegistration?: boolean; liveTextWorkspace?: boolean }>("/api/health")
      .then((health) => {
        if (active) { setDemo(health.demo); setLiveText(health.liveTextWorkspace === true); setLocalRegistration(health.localRegistration === true); }
      })
      .catch(() => {});
    void api<typeof session>("/api/auth/get-session")
      .then(async (current) => {
        if (!active) return;
        setSession(current);
        if (!current && location.pathname === "/workspace") {
          const destination = safeWorkspaceDestination(location.pathname + location.search);
          history.replaceState(null, "", `/auth?next=${encodeURIComponent(destination)}`);
        }
        if (current) {
          const destination = location.pathname === "/auth" ? safeWorkspaceDestination(new URLSearchParams(location.search).get("next")) : safeWorkspaceDestination(location.pathname + location.search);
          history.replaceState(null, "", destination);
          setTab(workspaceView(destination));
          const items = await api<Project[]>("/api/projects");
          if (active) { setProjects(items); const selectedId = rememberedProject(items); if (selectedId) await open(selectedId); }
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Der Server ist nicht erreichbar. Bitte den lokalen API-Server starten.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function perform(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bitte erneut versuchen.");
    } finally {
      setBusy(false);
    }
  }
  async function open(projectId: string, reset = true) {
    setIntakeError("");
    setManualFallback(false);
    const value = await api<Detail>(`/api/projects/${projectId}`);
    setDetail(value);
    try {
      sessionStorage.setItem("wirkfaden:selected-project", projectId);
    } catch {
      // Local storage is optional.
    }
    if (reset) {
      setName(value.name);
      setWebsite(value.context?.identity.website ?? "");
      setSummary(value.context?.identity.summary ?? "");
      setCity(serviceCity(value.context));
      setCityError("");
      setClaims(value.context?.facts.map((f) => f.statement).join("\n") ?? "");
    }
    setSelected([]);
    setAck(false);
  }
  async function importWebsite(project: Project, url: string) {
    setIntakeError("");
    try {
      await api(`/api/projects/${project.id}/import`, {
        expectedRevision: project.revision, businessName: project.name, websiteUrl: url,
      });
      await open(project.id);
      setManualFallback(false);
    } catch {
      setIntakeError("Die Website konnte nicht gelesen werden. Du kannst deine Angaben unten selbst eintragen.");
      setManualFallback(true);
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const url = website.trim();
    setIntakeError("");
    setManualFallback(!url);
    await perform(async () => {
      const project = await api<Project>("/api/projects", { name });
      await open(project.id);
      setProjects(await api("/api/projects"));
      if (url) {
        setWebsite(url);
        await importWebsite(project, url);
      }
    });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!detail) return;
    const parsedCity = serviceCitySchema.safeParse(city);
    if (!parsedCity.success) { setCityError(parsedCity.error.issues[0].message); return; }
    setCityError("");
    await perform(async () => {
      const facts = claims
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((statement, i) => ({
          id: `claim-${i + 1}`,
          statement,
          basis: "user_supplied",
        }));
      await api(`/api/projects/${detail.id}/brief`, {
        expectedRevision: detail.revision,
        brief: {
          rawText: summary || "Manueller Unternehmensbrief",
          identity: {
            name,
            ...(summary ? { summary } : {}),
            ...(detail.context?.identity.website ? { website: detail.context.identity.website } : {}),
          },
          facts,
          markets: withServiceCity(detail.context, parsedCity.data),
        },
      });
      await open(detail.id);
    });
  }
  if (loading)
    return (
      <main className="pilot-loading" role="status">
        Dein Arbeitsbereich wird geladen …
      </main>
    );
  if (!session) {
    return <AuthForm onSignedIn={refreshSession} localRegistration={localRegistration} />;
  }
  return (
    <div className="shell simple-workspace">
      <aside className="sidebar">
        <div className="brand">
          <WorkspaceIdentity />
        </div>
        <nav className="side-nav" aria-label="Hauptnavigation">
          {workspaceNav.filter(item=>item.primary).map(({key,label,icon:Icon})=><button key={key} aria-current={tab===key?"page":undefined} className={tab===key?"active":""} onClick={()=>navigateTab(key)}><Icon size={18} strokeWidth={1.7} aria-hidden="true"/><span>{label}</span></button>)}
        </nav>
        <nav className="side-nav w-calendar-secondary-nav" aria-label="Weitere Bereiche">
          {workspaceNav.filter(item=>!item.primary).map(({key,label,icon:Icon})=><button key={key} aria-current={tab===key?"page":undefined} className={tab===key?"active":""} onClick={()=>navigateTab(key)}><Icon size={18} strokeWidth={1.7} aria-hidden="true"/><span>{label}</span></button>)}
        </nav>
        <p className="sidebar-note">
          <ShieldCheck size={18} strokeWidth={1.6} aria-hidden="true"/><span>Dein Inhalt. Deine Freigabe.<small>Du veröffentlichst selbst.</small></span>
        </p>
      </aside>
      <div className="main">
        <header className="topbar">
          <a
            className="workspace-home"
            href="/"
            aria-label="Zur Produktübersicht"
          >
            <WorkspaceIdentity linked={false} />
          </a>
          <div className="workspace-company"><label><span className="sr-only">Unternehmen</span><select aria-label="Aktuelles Unternehmen" value={detail?.id ?? ""} disabled={busy||packDirty} onChange={e=>{const projectId=e.target.value;void perform(async()=>{await open(projectId);setResumeId(undefined);});}}><option value="" disabled>Unternehmen wählen</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
          {demo&&<span className="workspace-mode"><span aria-hidden="true"/>Demo · ohne Live-KI</span>}
          <details className="account-menu"><summary aria-label="Konto öffnen"><UserRound size={18} strokeWidth={1.7} aria-hidden="true"/><span className="account-name">{session.user.name}</span><ChevronDown size={13} aria-hidden="true"/></summary><div className="account-popover"><strong>{session.user.name}</strong><p>{liveText ? "Geschlossener Testzugang · KI-Textentwürfe können pausiert sein" : "Lokales Testkonto · keine Live-KI"}</p><button className="button secondary" disabled={busy||packDirty} onClick={()=>void perform(async()=>{await api("/api/auth/sign-out",{});setSession(null);setDetail(null);setProjects([]);setResumeId(undefined);setTab("overview");history.replaceState(null,"","/auth");})}><LogOut size={15} aria-hidden="true"/>Abmelden</button></div></details>
        </header>
        <main className={`workspace ${tab === "overview" ? "reference-overview" : ""}`}>
          {tab !== "overview" && tab !== "calendar" && <div className="workspace-page-heading"><p className="eyebrow">{tab === "overview" ? `Willkommen zurück, ${session.user.name}.` : "Dein Marketing"}</p>
          <h1>{tab === "overview" ? "Dein Marketing im Überblick." : tab === "campaigns" ? "Inhalte erstellen" : tab === "contents" ? "Deine Content Packs" : tab === "projects" ? "Marke & Wissen" : tab === "media" ? "Deine Medien" : "Einstellungen"}</h1>
          <p className="workspace-intro">{tab === "overview" ? `${detail?.name??"Dein Unternehmen"} · Dein Wissen wird zu Inhalten. Du behältst die Freigabe.` : tab === "projects" ? "Dein Unternehmenswissen und deine Marke – die Grundlage für passende Inhalte." : tab === "contents" ? "Deine Kampagnen, Entwürfe und gespeicherten Beiträge. Alles unter deiner Kontrolle." : tab === "media" ? "Eigene Quellen hochladen, Rechte prüfen und für deine Beiträge freigeben." : "Einfach erstellen, prüfen und herunterladen. Du veröffentlichst selbst."}</p></div>}
          {(tab === "overview" || tab === "contents") && <WorkspaceOverview projects={projects} activeProjectId={detail?.id} onProfile={(pid)=>{if(packDirty){navigateTab("projects");return;}void perform(async()=>{if(pid&&pid!==detail?.id)await open(pid);setBrandSection("profile");navigateTab("projects");});}} listOnly={tab === "contents"} onCreate={()=>{setResumeId(undefined); if(!detail?.context){setBrandSection("profile");navigateTab("projects");}else navigateTab("campaigns");}} onMedia={()=>navigateTab("media")} onDrafts={()=>navigateTab("contents")} onCalendar={()=>navigateTab("calendar")} onResume={(pid,gid)=>void perform(async()=>{await open(pid);setResumeId(gid);navigateTab("campaigns");})} />}
          {tab === "overview" && (demo || liveText) && <TesterGuide liveText={liveText} />}
          {tab === "calendar" && <CalendarScreen key={detail?.id}
            project={detail?{id:detail.id,name:detail.name,role:detail.role}:null}
            onCreate={()=>{setResumeId(undefined);if(!detail){setBrandSection("profile");navigateTab("projects");}else navigateTab("campaigns");}}
            onOpenPack={gid=>{setResumeId(gid);navigateTab("campaigns");}}
          />}
          {error && (
            <div role="alert" className="pilot-error">
              {error}
            </div>
          )}
          {busy && <p role="status">Wird gespeichert …</p>}
          {tab === "projects" && (
            <ol
              className="workspace-steps"
              aria-label="Dein Weg zum Marketing-Pack"
            >
              <li aria-current={!detail?.context ? "step" : undefined}>
                <span>01</span> Unternehmen
              </li>
              <li
                aria-current={
                  detail?.context &&
                  !detail.context.facts.some((f) => f.confirmation)
                    ? "step"
                    : undefined
                }
              >
                <span>02</span> Fakten prüfen
              </li>
              <li>
                <span>03</span> Kampagne planen
              </li>
            </ol>
          )}
          {tab === "projects" && (
            <>
              <nav className="studio-subnav" aria-label="Deine Markengrundlage"><button aria-pressed={brandSection==='profile'} onClick={()=>setBrandSection('profile')}>Unternehmen & Fakten</button><button aria-pressed={brandSection==='kit'} onClick={()=>setBrandSection('kit')}>Brand Kit</button></nav>
              {brandSection==='profile'&&<section className="company-profile" aria-label="Unternehmensprofil · Angaben und Fakten prüfen">
              <div className="pilot-projects">
                {projects.map((p) => (
                  <button
                    className={`button ${detail?.id === p.id ? "primary" : "secondary"}`}
                    key={p.id}
                    onClick={() => void perform(() => open(p.id))}
                  >
                    {p.name}
                  </button>
                ))}
                <button
                  className="button secondary"
                  onClick={() => {
                    setDetail(null);
                    setName("");
                    setWebsite("");
                    setIntakeError("");
                    setManualFallback(false);
                  }}
                >
                  + Unternehmen anlegen
                </button>
              </div>
              {!detail ? (
                <Panel title="Starte mit deinem Unternehmen">
                  <p className="muted">
                    Gib deine Website an, damit wir Aussagen zur Prüfung vorschlagen. Ohne Website kannst du deine Angaben selbst eintragen.
                  </p>
                  <form onSubmit={create}>
                    <label>
                      Unternehmensname
                      <input
                        required
                        maxLength={160}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <label>
                      Öffentliche Website (optional)
                      <input type="url" maxLength={2048} value={website}
                        onChange={event => setWebsite(event.target.value)}
                        placeholder="https://dein-unternehmen.de" />
                    </label>
                    <button className="button primary" disabled={busy}>
                      Unternehmen anlegen
                    </button>
                  </form>
                </Panel>
              ) : (
                <>
                  <Panel title="Deine Unternehmensangaben">
                    <p className="muted">
                      {busy && !detail.context ? "Deine Eingaben werden verarbeitet. " : ""}Website-Angaben sind Vorschläge. Du prüfst sie vor der
                      Verwendung.
                    </p>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void perform(() => importWebsite(detail, website.trim()));
                      }}
                    >
                      <label>
                        Öffentliche Website (HTTPS)
                        <input
                          type="url"
                          required
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://dein-unternehmen.de"
                        />
                      </label>
                      <button
                        className="button primary"
                        disabled={busy || detail.role === "viewer"}
                      >
                        Website importieren
                      </button>
                    </form>
                    {intakeError && <p role="alert">{intakeError}</p>}
                    <details key={detail.id + String(manualFallback)} open={manualFallback || !detail.context}>
                      <summary>
                        Oder: Unternehmensangaben manuell eintragen /
                        korrigieren
                      </summary>
                      <form onSubmit={save}>
                        <label>
                          Unternehmensname
                          <input
                            required
                            value={name}
                            maxLength={160}
                            onChange={(e) => setName(e.target.value)}
                          />
                        </label>
                        <label htmlFor="service-city">Einsatzort / Stadt (optional)</label>
                        <input id="service-city" name="serviceCity" value={city} maxLength={160}
                          disabled={busy || detail.role === "viewer"}
                          aria-invalid={cityError ? true : undefined}
                          aria-describedby={cityError ? "service-city-help service-city-error" : "service-city-help"}
                          onChange={e => { setCity(e.target.value); setCityError(""); }} placeholder="Zum Beispiel: Düsseldorf" />
                        <small id="service-city-help">Deine eigene Angabe, kein geprüfter Standortnachweis. Wird mit diesem Unternehmensprofil gespeichert.</small>
                        {cityError && <p id="service-city-error" role="alert">{cityError}</p>}
                        <label>
                          Was bietest du an?
                          <textarea
                            maxLength={2000}
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                          />
                        </label>
                        <label>
                          Fakten zum Prüfen (eine Aussage pro Zeile)
                          <textarea
                            maxLength={20000}
                            rows={5}
                            value={claims}
                            onChange={(e) => setClaims(e.target.value)}
                            placeholder="Wir bieten Büroreinigung in Düsseldorf an."
                          />
                        </label>
                        <p className="quiet">
                          Manuelle Änderungen sind eigene Angaben und müssen neu
                          bestätigt werden. Vorherige Versionen bleiben
                          erhalten.
                        </p>
                        <button
                          className="button primary"
                          disabled={busy || detail.role === "viewer"}
                        >
                          Angaben speichern
                        </button>
                      </form>
                    </details>
                  </Panel>
                  <PdfImport key={detail.id} projectId={detail.id} revision={detail.revision} readOnly={detail.role==='viewer'} onSaved={()=>open(detail.id)}/>
                  {detail.context && (
                    <Panel title="2. Fakten prüfen und bestätigen">
                      <p className="muted">Prüfe Aussage und Quelle. Bestätigte Fakten musst du nicht erneut auswählen. Neue oder geänderte Angaben sind zunächst ungeprüft.</p><details><summary>Quellenstand und Verlauf</summary><p>Stand {detail.revision} · Verlauf: {detail.history.join(", ")}. Bestätigung ist keine Veröffentlichung.</p></details>
                      {detail.context.missingInformation.length > 0 && (
                        <details>
                          <summary>
                            Noch offene Unternehmensangaben (
                            {detail.context.missingInformation.length})
                          </summary>
                          <ul>
                            {detail.context.missingInformation.map((gap) => (
                              <li key={gap.id}>
                                {
                                  {
                                    identity:
                                      "Kurzbeschreibung des Unternehmens",
                                    offerings:
                                      "Leistungen strukturiert ergänzen",
                                    target_audiences:
                                      "Zielgruppe beim Marketing-Pack ergänzen",
                                    marketing_goals:
                                      "Kampagnenziel beim Marketing-Pack wählen",
                                    tone: "Gewünschte Ansprache",
                                    markets: "Einsatzgebiet oder Markt",
                                    languages:
                                      "Bevorzugte Sprache – Packs sind vorerst auf Deutsch",
                                    facts:
                                      "Mindestens eine konkrete Aussage zum Prüfen",
                                    other:
                                      "Weitere Angaben aus deinem Kurzbrief",
                                  }[gap.field]
                                }
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {detail.context.facts.length === 0 && (
                        <p>
                          Noch keine Fakten. Ergänze mindestens eine konkrete
                          Aussage im Kurzbrief.
                        </p>
                      )}
                      {detail.context.facts.map((f) => (
                        <article className="pilot-fact" key={f.id}>
                          <label className="pilot-checkbox">
                            <input
                              type="checkbox"
                              checked={!!f.confirmation || selected.includes(f.id)}
                              disabled={busy || !!f.confirmation || detail.role === "viewer"}
                              onChange={(e) =>
                                setSelected((current) =>
                                  e.target.checked
                                    ? [...current, f.id]
                                    : current.filter((id) => id !== f.id),
                                )
                              }
                            />
                            <strong>{f.statement}</strong>
                          </label>
                          <span className="tag">
                            {f.confirmation
                              ? "Von dir bestätigt"
                              : f.basis === "source_backed"
                                ? "Quellen-Vorschlag · ungeprüft"
                                : "Eigene Angabe · ungeprüft"}
                          </span>
                          {f.provenanceIds.map((sourceId) => {
                            const source = detail.context!.provenance.find(
                              (s) => s.id === sourceId,
                            );
                            return source?.locator ? (
                              <p key={sourceId}>
                                <a
                                  href={source.locator}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Quelle ansehen ↗
                                </a>
                              </p>
                            ) : source ? <p key={sourceId} className="quiet">{source.label}</p> : null;
                          })}
                          {detail.evidence
                            .filter((e) => e.factId === f.id)
                            .map((e) => (
                              <blockquote key={e.factId}>
                                {e.snippet}
                              </blockquote>
                            ))}
                        </article>
                      ))}
                      <label className="pilot-checkbox">
                        <input
                          type="checkbox"
                          checked={ack}
                          onChange={(e) => setAck(e.target.checked)}
                        />
                        Ich habe die ausgewählten Aussagen und ihre Quellen
                        geprüft.
                      </label>
                      <div className="buttons">
                        <button
                          className="button primary"
                          disabled={
                            busy ||
                            !ack ||
                            !selected.length ||
                            detail.role === "viewer"
                          }
                          onClick={() =>
                            void perform(async () => {
                              await api(`/api/projects/${detail.id}/confirm`, {
                                expectedRevision: detail.revision,
                                factIds: selected,
                                acknowledged: true,
                              });
                              await open(detail.id);
                            })
                          }
                        >
                          Ausgewählte Fakten bestätigen
                        </button>
                        <button
                          className="button secondary"
                          onClick={() =>
                            void perform(() => open(detail.id, false))
                          }
                        >
                          Projekt neu laden (Entwurf behalten)
                        </button>
                      </div>
                    </Panel>
                  )}
                  {detail.context?.facts.some((f) => f.confirmation) && (
                    <div className="workspace-next">
                      <div>
                        <strong>Deine Angaben sind gespeichert.</strong>
                        <p>
                          Im nächsten Schritt prüfen wir, ob sie drei unterschiedliche Themen tragen.
                        </p>
                      </div>
                      <button
                        className="button primary"
                        onClick={() => navigateTab("campaigns")}
                      >
                        Weiter zur Kampagne →
                      </button>
                    </div>
                  )}
                </>
              )}
              </section>}
              {brandSection === "profile" && detail?.context && <Panel title="Deine Schreibweise">
                <p>Beschreibe kurz, wie deine Beiträge klingen sollen. Das ändert keine bestätigten Fakten. Neue KI-Entwürfe verwenden die gespeicherte Schreibweise.</p>
                <form key={`${detail.id}:${detail.revision}`} onSubmit={event => {
                  event.preventDefault();
                  const preference = new FormData(event.currentTarget).get("writingPreference");
                  void perform(async () => {
                    await api(`/api/projects/${detail.id}/writing-preferences`, { expectedRevision: detail.revision, preference });
                    await open(detail.id, false);
                    setVoiceSaved(detail.id);
                  });
                }}>
                  <label>Schreibwunsch (optional)<input name="writingPreference" type="text" maxLength={120} defaultValue={detail.context.tone.voice[0] ?? ""} placeholder="Zum Beispiel: kurze Sätze, persönlich und ruhig" disabled={detail.role === "viewer"} onChange={() => setVoiceSaved("")} /></label>
                  <button className="button secondary" type="submit" disabled={busy || detail.role === "viewer"}>Schreibweise speichern</button>
                </form>
                <p>Nach einer Änderung musst du den Marketingplan erneut bestätigen. Bereits gespeicherte Texte bleiben unverändert.</p>
                {voiceSaved === detail.id && <p role="status">Schreibweise gespeichert.</p>}
              </Panel>}
              {brandSection === "profile" && detail?.context && <CompetitorWorksheet key={`${detail.id}:${serviceCity(detail.context)}`} city={serviceCity(detail.context)} />}
              {brandSection==='kit'&&(detail?<div className="studio-kit-only"><CreativeStudio projectId={detail.id} version={1} locked={false} libraryOnly librarySection="kit"/></div>:<Panel title="Dein Unternehmen zuerst"><p>Lege zuerst dein Unternehmen an. Danach kannst du Farben, Schrift und Bildquellen hinterlegen.</p><button className="button primary" onClick={()=>setBrandSection('profile')}>Unternehmen anlegen</button></Panel>)}
            </>
          )}
          {tab === "media" && (detail?<div className="studio-media-only"><CreativeStudio projectId={detail.id} version={1} locked={false} libraryOnly librarySection="media"/><section className="panel"><h2>Vom Bild zum Beitrag</h2><p>Das Creative Studio findest du im gespeicherten Post. Dort prüfst du Bild und Text gemeinsam. In dieser lokalen Vorschau entstehen ausschließlich gekennzeichnete Mock-Bilder.</p><button className="button secondary" onClick={()=>navigateTab('contents')}>Zu deinen Content Packs</button></section></div>:<Panel title="Dein Unternehmen zuerst"><p>Bilder gehören zu einem Unternehmen und bleiben privat.</p><button className="button primary" onClick={()=>{setBrandSection('profile');navigateTab('projects');}}>Unternehmen anlegen</button></Panel>)}
          {(tab === "campaigns" || tab === "usage") && (
            <PackWorkspace
              key={`${tab}:${detail?.id ?? "new"}`}
              projects={projects}
              initialProjectId={detail?.id}
              initialGenerationId={resumeId}
              onProfile={()=>{setBrandSection("profile");navigateTab("projects");}}
              usageOnly={tab === "usage"}
              liveText={liveText}
              onDirtyChange={setPackDirty}
            />
          )}
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile Navigation">
        {workspaceNav.filter(item=>item.primary).map(({key,label,shortLabel,icon:Icon})=><button key={key} aria-label={label} aria-current={tab===key?"page":undefined} onClick={()=>navigateTab(key)}><Icon size={19} strokeWidth={1.7} aria-hidden="true"/><span>{shortLabel}</span></button>)}
      </nav>
    </div>
  );
}
