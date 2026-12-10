// UX v2 prototype shell (web/ux-v2.qmd): the four-area navigation of
// docs/DudesFantasyApp-UX-Product-Redesign.md + the Analytics Lab, hash routing
// (#/<area>/<perspective>?<task context>), and the current pages embedded as
// perspectives. Booted through app.boot("../ux/shell"), so the context header
// (team / week / capture), state.js and the player drawer are the live ones.

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount } from "../app.js";
import { avatar, posBadge, openPlayer, rankTable, sectionLabel, card } from "../components.js";
import { roundPhase } from "./opportunities.js";

// a current page rendered as one perspective
const embed = (page) => async (root) => (await import(`../pages/${page}.js`)).render(root);
// a new view from this folder
const view = (mod, fn) => async (root, params) => (await import(`./${mod}.js`))[fn](root, params);

// origin: "novo" = view written for the prototype; otherwise the current page(s)
// it comes from (shown on the tab, so the validation knows what is reused)
export const AREAS = {
  semana: { label: "Semana", tabs: [
    { id: "confronto", label: "Meu confronto", origin: "novo · Painel", view: view("week", "myMatchup") },
    { id: "jogos", label: "Todos os jogos", origin: "Placar da rodada", view: embed("scoreboard") },
    { id: "destaques", label: "Destaques", origin: "Resumo da rodada", view: embed("recap") },
    { id: "detalhe", label: "Detalhe do confronto", origin: "Confronto", view: embed("matchup"), hidden: true },
  ] },
  time: { label: "Meu time", tabs: [
    { id: "escalacao", label: "Escalação", origin: "novo · Escalação", view: view("team", "lineupView") },
    { id: "elenco", label: "Elenco", origin: "novo · Jogadores", view: view("explorer", "rosterView") },
    { id: "planejamento", label: "Planejamento", origin: "novo", view: view("team", "planningView") },
  ] },
  mercado: { label: "Mercado", tabs: [
    { id: "oportunidades", label: "Oportunidades", origin: "novo · Waivers + Trocas", view: view("market", "opportunitiesView") },
    { id: "jogadores", label: "Jogadores", origin: "novo · Jogadores", view: view("explorer", "explorerView") },
    { id: "simulador", label: "Simulador", origin: "novo · simulador de trocas", view: view("simulator", "simulatorView") },
  ] },
  liga: { label: "Liga", tabs: [
    { id: "competicao", label: "Competição", origin: "novo · Rank", view: view("league", "competitionView") },
    { id: "competitividade", label: "Competitividade", origin: "Classificação e força", view: embed("league") },
    { id: "construcao", label: "Construção do elenco", origin: "Draft", view: embed("draft") },
  ] },
  lab: { label: "Analytics Lab", aux: true, tabs: [
    { id: "modelo", label: "Modelo", origin: "Acerto do modelo", view: embed("backtest") },
    { id: "fontes", label: "Fontes", origin: "Projeções e fontes", view: embed("projections") },
    { id: "dados", label: "Qualidade dos dados", origin: "Saúde dos dados", view: embed("data-health") },
    { id: "capturas", label: "Capturas", origin: "novo", view: (root) => capturesView(root) },
  ] },
  sobre: { label: "Sobre o protótipo", aux: true, tabs: [
    { id: "mapa", label: "Mapa AS-IS → TO-BE", origin: "novo", view: (root) => aboutView(root) },
  ] },
};
const MAIN = ["semana", "time", "mercado", "liga"];

// ---- routing --------------------------------------------------------------

export function route() {
  const [path, qs] = window.location.hash.replace(/^#\/?/, "").split("?");
  const [a, t] = path.split("/");
  const area = AREAS[a] ? a : "semana";
  const tab = AREAS[area].tabs.find((x) => x.id === t) ? t : AREAS[area].tabs[0].id;
  return { area, tab, params: Object.fromEntries(new URLSearchParams(qs || "")) };
}

export function href(area, tab, params = {}) {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ""));
  const s = p.toString();
  return `#/${area}/${tab}${s ? "?" + s : ""}`;
}

export function go(area, tab, params) { window.location.hash = href(area, tab, params); }

// anchor to a route; ghost = secondary style
export function link(text, area, tab, params = {}, { ghost = false, title = null } = {}) {
  return el("a", { class: "ux-btn" + (ghost ? " ux-btn--ghost" : ""), href: href(area, tab, params), title }, text);
}

// ---- shell chrome -----------------------------------------------------------

let _app = null;
let _seq = 0;

function navLinks(cur, cls) {
  return MAIN.map((a) => el("a", { class: cls, href: href(a, AREAS[a].tabs[0].id),
    "aria-current": a === cur ? "page" : null }, AREAS[a].label));
}

let _searchT;
function searchBox() {
  const pop = el("div", { class: "ux-search__pop", role: "listbox", hidden: "" });
  const close = () => { pop.hidden = true; };
  const pickRow = (r) => { close(); openPlayer({ ...r, player_id: r.espn_id }); };
  const input = el("input", { class: "field ux-search__input", type: "search", placeholder: "Buscar jogador…",
    "aria-label": "Buscar jogador em qualquer área",
    oninput: (e) => {
      clearTimeout(_searchT);
      const q = e.target.value.trim();
      if (q.length < 2) { close(); return; }
      _searchT = setTimeout(async () => {
        const rows = (await data.getForecasts({ search: q }).catch(() => [])).slice(0, 8);
        pop.replaceChildren(...(rows.length ? rows.map((r) => el("button", { class: "ux-search__item", role: "option",
          onclick: () => pickRow(r) }, avatar({ ...r, player_id: r.espn_id }, { size: 26 }), posBadge(r.position), " ",
          el("span", {}, r.player_name), el("span", { class: "stat__sub" }, fmt.nflAbbr(r.nfl_team))))
          : [el("div", { class: "stat__sub", style: "padding:8px" }, "Nenhum jogador com esse nome nesta captura.")]),
          el("a", { class: "ux-search__more", href: href("mercado", "jogadores", { q }), onclick: close }, "Ver no Explorer →"));
        pop.hidden = false;
      }, 200);
    },
    onkeydown: (e) => {
      if (e.key === "Escape") close();
      if (e.key === "Enter") pop.querySelector(".ux-search__item")?.click();
    },
  });
  document.addEventListener("click", (e) => { if (!pop.contains(e.target) && e.target !== input) close(); });
  return el("div", { class: "ux-search" }, input, pop);
}

function install() {
  const meta = el("meta", { name: "robots", content: "noindex, nofollow" });
  document.head.append(meta);
  const main = document.querySelector("main") || document.body;
  const top = el("div", { id: "ux-top" },
    el("a", { class: "ux-brand", href: href("semana", "confronto") }, "DUDES FANTASY",
      el("span", { class: "ux-proto", title: "Protótipo para validar o redesign. O site atual continua igual." }, "protótipo")),
    el("nav", { class: "ux-nav", "aria-label": "Áreas principais" }),
    el("span", { class: "spring" }),
    searchBox(),
    el("a", { class: "ux-aux", href: href("lab", "modelo"), title: "Analytics Lab: modelo, fontes e qualidade dos dados" }, "Lab"),
    el("a", { class: "ux-aux", href: href("sobre", "mapa"), title: "O que mudou em relação ao site atual" }, "Sobre"),
    el("a", { class: "ux-aux", href: "index.html", title: "Voltar ao site atual" }, "Site atual ↗"));
  main.prepend(top);
  document.body.append(el("nav", { id: "ux-bottom", "aria-label": "Áreas principais" }));
  window.addEventListener("hashchange", () => {
    document.getElementById("cockpit-drawer")?.remove();
    render(_app);
    window.scrollTo(0, 0);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.getElementById("cockpit-drawer")?.remove();
  });
}

// status pills of the area header: round phase + capture age + data health
async function statusPills() {
  const s = state.get();
  const [runs, matchups, health] = await Promise.all([
    data.getRuns().catch(() => []), data.getMatchups().catch(() => []), data.getDataHealth().catch(() => null)]);
  const run = runs.find((r) => r.run_id === s.runId);
  const ph = roundPhase({ tag: run?.tag, isHistorical: s.runId !== s.bundle, matchups });
  const pills = [el("span", { class: "ux-pill ux-pill--" + ph.phase,
    title: ph.phase === "live" ? `${ph.locked} de ${ph.total} titulares da liga já jogaram ou estão jogando` : null }, ph.label)];
  if (ph.historical) pills.push(el("span", { class: "ux-pill ux-pill--hist", title: "Você escolheu uma captura anterior: tudo aqui é análise, não ação atual" }, "Captura histórica"));
  if (run) pills.push(el("span", { class: "ux-pill", title: `Captura ${run.tag} · ESPN ${fmt.ts(run.espn_ms ?? run.created_ms)}` },
    `Captura ${run.tag} · ${fmt.since(run.espn_ms ?? run.created_ms)}`));
  // never "healthy" without a health record
  const hs = !health ? ["sem diagnóstico", "unknown"] : health.status === "healthy" ? ["ok", "ok"]
    : health.status === "warning" ? ["atenção", "warn"] : [health.status, "bad"];
  pills.push(el("a", { class: `ux-pill ux-pill--data-${hs[1]}`, href: href("lab", "dados"),
    title: "Abrir diagnóstico no Analytics Lab" }, `Dados: ${hs[0]}`));
  return pills;
}

function areaHead(r) {
  const area = AREAS[r.area];
  const tab = area.tabs.find((x) => x.id === r.tab);
  const { week, season } = state.get();
  const title = r.area === "semana" ? `Semana ${week}` : area.label;
  const pills = el("div", { class: "ux-pills" });
  statusPills().then((ps) => pills.replaceChildren(...ps)).catch(() => {});
  const tabs = area.tabs.filter((t) => !t.hidden || t.id === r.tab).map((t) => el("a", {
    class: "ux-tab", role: "tab", href: href(r.area, t.id), "aria-selected": t.id === r.tab ? "true" : "false",
    title: t.origin.startsWith("novo") ? "Visão nova do protótipo" + (t.origin.includes("·") ? ", a partir de " + t.origin.split("· ")[1] : "")
      : `Conteúdo da página atual "${t.origin}"`,
  }, t.label, el("span", { class: "ux-origin" + (t.origin.startsWith("novo") ? " ux-origin--new" : "") },
    t.origin.startsWith("novo") ? "novo" : "atual")));
  return el("div", { class: "ux-head" },
    el("div", { class: "ux-head__row" },
      el("h1", { class: "ux-title" }, title, el("span", { class: "ux-title__sub" }, ` · ${season}`)),
      pills),
    el("div", { class: "ux-tabs", role: "tablist", "aria-label": `Perspectivas de ${area.label}` }, ...tabs),
    tab.hidden ? el("div", { class: "note-inline", style: "margin:-8px 0 12px" },
      el("a", { href: href(r.area, area.tabs[0].id) }, `← voltar para ${area.tabs[0].label}`)) : null);
}

export async function render(app) {
  _app = app;
  if (!document.getElementById("ux-top")) install();
  const r = route();
  document.querySelector("#ux-top .ux-nav").replaceChildren(...navLinks(r.area, "ux-nav__a"));
  document.getElementById("ux-bottom").replaceChildren(...navLinks(r.area, "ux-bottom__a"));
  document.title = `${AREAS[r.area].label} · Dudes Fantasy (protótipo)`;

  const body = el("div", { class: "ux-body" });
  mount(app, areaHead(r), body);
  const seq = ++_seq;
  try {
    await AREAS[r.area].tabs.find((t) => t.id === r.tab).view(body, r.params);
  } catch (e) {
    console.error(e);
    if (seq === _seq) mount(body, banner("error", `Erro ao montar a perspectiva: ${e.message}`));
  }
}

// ---- small views of the shell -------------------------------------------

async function capturesView(root) {
  const runs = await data.getRuns();
  const { runId, bundle } = state.get();
  mount(root,
    el("div", { class: "note-inline" }, "Uma captura por semana (a mais recente de cada semana). Clique para analisar a semana naquela captura; o contexto vale para todas as áreas."),
    rankTable(runs, [
      { key: "season", label: "Temporada" },
      { key: "week", label: "Semana", num: true },
      { key: "tag", label: "Momento" },
      { key: "espn_ms", label: "Captura ESPN", fmt: (v, r) => fmt.ts(v ?? r.created_ms) },
      { key: "model_version", label: "Modelo" },
      { key: "n_sim", label: "Simulações", num: true, fmt: (v) => fmt.points(v, 0) },
      { key: "run_id", label: "", fmt: (v) => v === bundle ? "publicada agora" : v === runId ? "selecionada" : "" },
    ], { onRow: (r) => state.set({ runId: r.run_id, season: Number(r.season), week: Number(r.week) }),
      rowClass: (r) => r.run_id === runId ? "cockpit-row--mine" : null }));
}

// AS-IS -> TO-BE map (doc §9.1) with a link to each destination
const MIGRATION = [
  ["Painel", "Evoluir", "semana", "confronto", "Semana · Meu confronto (fila de decisões e situação da escalação)"],
  ["Confronto", "Fundir", "semana", "detalhe", "Semana · Detalhe do confronto"],
  ["Placar da rodada", "Fundir", "semana", "jogos", "Semana · Todos os jogos"],
  ["Resumo da rodada", "Fundir", "semana", "destaques", "Semana · Destaques"],
  ["Escalação", "Evoluir", "time", "escalacao", "Meu time · Escalação (atual × ótima por slot)"],
  ["Waivers", "Fundir", "mercado", "oportunidades", "Mercado · Oportunidades (tipo waiver)"],
  ["Trocas", "Fundir", "mercado", "oportunidades", "Mercado · Oportunidades (tipo troca)"],
  ["Simulador de trocas", "Generalizar", "mercado", "simulador", "Mercado · Simulador (escalação, waiver e troca)"],
  ["Jogadores", "Generalizar", "mercado", "jogadores", "Mercado · Jogadores (Player Explorer) e Meu time · Elenco"],
  ["Classificação e força", "Fundir", "liga", "competitividade", "Liga · Competição e Competitividade"],
  ["Rank", "Fundir", "liga", "competicao", "Liga · Competição"],
  ["Draft", "Reposicionar", "liga", "construcao", "Liga · Construção do elenco"],
  ["Projeções e fontes", "Fundir", "lab", "fontes", "Lab · Fontes"],
  ["Acerto do modelo", "Fundir", "lab", "modelo", "Lab · Modelo"],
  ["Saúde dos dados", "Fundir", "lab", "dados", "Lab · Qualidade dos dados + indicador global"],
];

function aboutView(root) {
  const li = (...k) => el("li", {}, ...k);
  mount(root,
    card(
      el("p", {}, "Protótipo navegável do redesign descrito em ", el("code", {}, "docs/DudesFantasyApp-UX-Product-Redesign.md"),
        ". Usa os dados reais publicados nesta semana. O site atual continua igual e o protótipo não aparece no menu."),
      el("p", {}, "Cada aba mostra a sua origem: ", el("span", { class: "ux-origin ux-origin--new" }, "novo"),
        " é uma visão escrita para o protótipo; ", el("span", { class: "ux-origin" }, "atual"),
        " é a página de hoje embutida como perspectiva, sem mudança.")),
    sectionLabel("Para onde foi cada página"),
    rankTable(MIGRATION.map(([from, how, a, t, to]) => ({ from, how, to, a, t })), [
      { key: "from", label: "Página atual" },
      { key: "how", label: "Tratamento" },
      { key: "to", label: "Destino no protótipo", fmt: (v, r) => el("a", { href: href(r.a, r.t) }, v) },
    ]),
    sectionLabel("O que é calculado no navegador (aproximação)"),
    card(el("ul", {},
      li("Simulador: valores antes/depois pela escalação ótima gulosa sob as regras de slot e chance de vitória por aproximação normal, o mesmo cálculo do simulador de trocas atual. Quando o cenário é uma recomendação, os números oficiais do motor R aparecem ao lado."),
      li("Planejamento: força por posição de S a S+3 contra a média da liga, a partir das projeções semanais da ESPN (S+1 a S+3) e do consenso (S)."),
      li("Fila \"O que fazer agora\": regras fixas e explicáveis (risco, escalação, waiver, troca), sem fórmula que misture unidades."))),
    sectionLabel("Fora do escopo do protótipo"),
    card(el("ul", {},
      li("Nenhuma ação é executada na ESPN."),
      li("Cenários combinados (vários movimentos em sequência)."),
      li("Redirecionamento das URLs antigas: o site atual segue intacto."))));
}
