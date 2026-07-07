import React, { useState, useEffect, useMemo } from "react";
import {
  Waves, Bike, Footprints, Dumbbell, Moon, Calendar, TrendingUp,
  Settings as SettingsIcon, Home as HomeIcon, ChevronLeft, ChevronRight,
  CheckCircle2, Circle, Flag, X, Trash2, Target, Info, Utensils, Link as LinkIcon, Timer
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend
} from "recharts";

// ---------- constants ----------
const DAY_NAMES = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const DISCIPLINE_META = {
  rest:     { label: "Descanso",  icon: Moon,       color: "text-stone-500",  ring: "border-stone-700",  soft: "bg-stone-800/60" },
  swim:     { label: "Natação",   icon: Waves,      color: "text-cyan-400",   ring: "border-cyan-500/40", soft: "bg-cyan-500/10" },
  bike:     { label: "Ciclismo",  icon: Bike,       color: "text-amber-400",  ring: "border-amber-500/40", soft: "bg-amber-500/10" },
  run:      { label: "Corrida",   icon: Footprints, color: "text-rose-400",   ring: "border-rose-500/40", soft: "bg-rose-500/10" },
  strength: { label: "Força",     icon: Dumbbell,   color: "text-violet-400", ring: "border-violet-500/40", soft: "bg-violet-500/10" },
  extra:    { label: "Extra técnico", icon: Target, color: "text-fuchsia-400", ring: "border-fuchsia-500/40", soft: "bg-fuchsia-500/10" },
};

const PHASE_META = {
  Base:   { label: "Base",       desc: "Construir a base aeróbica" },
  Build:  { label: "Construção", desc: "Introduzir intensidade e ritmo" },
  Peak:   { label: "Pico",       desc: "Sessões específicas de prova" },
  Taper:  { label: "Afinação",   desc: "Reduzir volume, manter intensidade" },
};

// ---------- race-time benchmarks ----------
// Fontes: BetterTriathlete, Marathon Handbook, TriGearLab, Tri247 (Kona), TriathlonRegimen, RunTri.
// Bandas aproximadas (tempo total incl. transições) para full distance Ironman.
const RACE_BENCHMARKS = [
  { id: "elite",   label: "Elite",                    sub: "Pro / topo mundial",        maxMinutes: 570,  color: "text-emerald-400", bar: "bg-emerald-500" },
  { id: "strong",  label: "Boa performance",           sub: "Nível de qualificação Kona", maxMinutes: 690,  color: "text-cyan-400",    bar: "bg-cyan-500" },
  { id: "amateur", label: "Amador sem experiência",    sub: "Onde está a maioria dos finishers", maxMinutes: 870, color: "text-amber-400", bar: "bg-amber-500" },
  { id: "curious", label: "Curioso (finisher)",        sub: "Objetivo: terminar dentro do cutoff", maxMinutes: 1020, color: "text-rose-400", bar: "bg-rose-500" },
];
const TRACK_MIN = 480;  // 8h00
const TRACK_MAX = 1020; // 17h00 (cutoff)

function findBand(totalMin) {
  return RACE_BENCHMARKS.find((b) => totalMin <= b.maxMinutes) || RACE_BENCHMARKS[RACE_BENCHMARKS.length - 1];
}

function getBestRecentSession(logs, discipline, days = 35) {
  const cutoff = addDaysRaw(new Date(), -days);
  let best = null;
  Object.entries(logs || {}).forEach(([key, log]) => {
    if (!log || !log.completed) return;
    if (!key.endsWith(`_${discipline}`)) return;
    const dateStr = key.slice(0, 10);
    if (parseISO(dateStr) < cutoff) return;
    if (!log.actualDuration || !log.actualDistance) return;
    if (!best || log.actualDuration > best.actualDuration) best = { ...log, date: dateStr };
  });
  return best;
}
function addDaysRaw(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }

function estimateFinish(logs) {
  const swim = getBestRecentSession(logs, "swim");
  const bike = getBestRecentSession(logs, "bike");
  const run = getBestRecentSession(logs, "run");
  if (!swim && !bike && !run) return null;

  const T = 20; // transições estimadas (min)
  const swimMin = swim ? (swim.actualDuration / (swim.actualDistance * 10)) * 38 * 1.08 : 95;
  const bikeMin = bike ? (180 / ((bike.actualDistance / (bike.actualDuration / 60)) * 0.88)) * 60 : 420;
  const runMin = run ? 42.2 * (run.actualDuration / run.actualDistance) * 1.35 : 330;
  const total = swimMin + bikeMin + runMin + T;

  return { total, swimMin, bikeMin, runMin, T, swim, bike, run };
}

// ---------- technical focus: skills + drill library ----------
const SKILL_DEFS = {
  swim: [
    { id: "kick", label: "Pernas / batimento" },
    { id: "pull", label: "Braçada / tração" },
    { id: "breath", label: "Respiração" },
    { id: "body", label: "Posição corporal" },
  ],
  bike: [
    { id: "cadence", label: "Cadência" },
    { id: "climb", label: "Força em subida" },
    { id: "aero", label: "Posição aero" },
    { id: "pacing", label: "Gestão de esforço" },
  ],
  run: [
    { id: "cadence", label: "Cadência" },
    { id: "form", label: "Economia de corrida" },
    { id: "brickLegs", label: "Pernas pós-bike" },
    { id: "incline", label: "Força / subida" },
  ],
};

const DRILLS = {
  swim: {
    kick: [
      { title: "Pernas com prancha", duration: 8, description: "4x50m batimento livre só com prancha. Foco: o batimento sai da anca, não do joelho." },
      { title: "Pernas com nadadeiras curtas", duration: 6, description: "6x25m com nadadeiras curtas, cadência alta, tornozelo relaxado (\"chicote\")." },
      { title: "Pernas de lado (single-arm)", duration: 6, description: "4x25m de lado, um braço à frente, batimento contínuo para sentires a propulsão das pernas isolada." },
    ],
    pull: [
      { title: "Catch-up drill", duration: 8, description: "4x50m: a mão da frente só sai quando a outra a toca. Foco no \"agarrar\" a água no início da braçada." },
      { title: "Pull buoy + paddles", duration: 8, description: "4x100m só braços, foco em tração forte e cotovelo alto durante a fase subaquática." },
      { title: "Fist swimming", duration: 5, description: "4x25m a nadar com mãos fechadas, sentir a tração no antebraço em vez da mão." },
    ],
    breath: [
      { title: "Respiração bilateral 3-3-3", duration: 8, description: "6x50m alternando respiração a cada 3 braçadas, depois 5, depois livre — controlo do ritmo respiratório." },
      { title: "Hipóxico controlado", duration: 6, description: "4x50m respirando a cada 5 braçadas (nunca forçar até ao desconforto), melhora tolerância e relaxamento." },
      { title: "Exhale subaquático", duration: 5, description: "4x25m com expiração completa debaixo de água, inspiração rápida e curta à superfície." },
    ],
    body: [
      { title: "6-1-6 drill", duration: 8, description: "6 batimentos de lado, 1 braçada, 6 batimentos do outro lado — trabalha rotação e alinhamento do corpo." },
      { title: "Fingertip drag", duration: 6, description: "4x50m arrastando as pontas dos dedos à superfície no recovery, promove cotovelo alto e rotação." },
      { title: "Nado com snorkel frontal", duration: 10, description: "200m contínuos com snorkel, foco exclusivo em manter o corpo horizontal e a cabeça neutra." },
    ],
  },
  bike: {
    cadence: [
      { title: "Spin-ups", duration: 10, description: "6x1min a cadência máxima confortável (sem saltar no selim), 1min fácil entre séries." },
      { title: "Isolamento a uma perna", duration: 8, description: "4x1min por perna (a outra descansa), foco num pedal redondo e fluido, sem \"pontos mortos\"." },
      { title: "Escada de cadência", duration: 12, description: "3min a 80rpm, 3min a 95rpm, 3min a 105rpm, mesma potência/esforço percebido." },
    ],
    climb: [
      { title: "Repetições em subida sentado", duration: 20, description: "4-6x3min em subida a esforço Z3, sentado, core estável, sem oscilar os ombros." },
      { title: "Intervalos de força (gear grande)", duration: 15, description: "5x3min em desenvolvimento pesado a 50-60rpm, plano ou ligeira subida — constrói força específica." },
      { title: "Subida em pé alternada", duration: 15, description: "6x2min alternando 30s sentado / 30s em pé, sem perder ritmo cardíaco excessivo." },
    ],
    aero: [
      { title: "Manutenção de posição aero", duration: 15, description: "3x5min em posição aero completa a ritmo de prova, foco em respirar relaxado nessa posição." },
      { title: "Core para posição aero", duration: 10, description: "Prancha + variantes (3x45s) fora da bike — sustentar a posição aero exige core forte." },
      { title: "Aero em subida ligeira", duration: 10, description: "Praticar manter cotovelos apoiados mesmo em ligeiras subidas, sem sair da posição." },
    ],
    pacing: [
      { title: "Negative split por potência/RPE", duration: 30, description: "Percurso dividido em 2 metades: 1ª a esforço confortável, 2ª ligeiramente mais forte — treina controlo." },
      { title: "Steady state controlado", duration: 40, description: "40min contínuos a esforço constante (RPE 6/10), sem picos — simula a exigência de pacing da prova." },
      { title: "Simulação de fuelling", duration: 60, description: "Treino longo praticando exatamente a estratégia de nutrição/hidratação a usar na prova." },
    ],
  },
  run: {
    cadence: [
      { title: "Passadas com metrónomo", duration: 8, description: "4x2min a app/metrónomo pedindo +5-8% de passos/min face ao teu ritmo natural, passos curtos." },
      { title: "Strides de cadência", duration: 10, description: "6x20seg a ritmo rápido focando em passos rápidos e leves, recuperação completa entre séries." },
      { title: "Corrida com música cadenciada", duration: 20, description: "Correr ao ritmo de uma playlist a ~170-180 bpm, sincronizando o passo com a batida." },
    ],
    form: [
      { title: "A-skips e B-skips", duration: 8, description: "3x20m de cada, foco em elevação do joelho e contacto ativo do pé no chão." },
      { title: "Corrida de calcanhares aos glúteos", duration: 5, description: "3x20m, ativa isquiotibiais e melhora recuperação da passada." },
      { title: "Drill de braços parado", duration: 5, description: "1min parado a praticar o movimento correto dos braços (cotovelo a 90º, sem cruzar o corpo)." },
    ],
    brickLegs: [
      { title: "Brick curto bike-corrida", duration: 25, description: "20min bike a ritmo de prova + 5-10min corrida imediata, sentir e adaptar às pernas \"pesadas\"." },
      { title: "Corrida em pernas fatigadas", duration: 15, description: "Correr 15min logo após um treino de força de pernas — habitua o sistema nervoso a correr fatigado." },
      { title: "Cadência alta pós-bike", duration: 10, description: "Nos primeiros 10min de corrida após bike, foco consciente em manter cadência alta mesmo com pernas pesadas." },
    ],
    incline: [
      { title: "Repetições em subida curta", duration: 15, description: "6-8x1min em subida moderada, esforço Z3, descida como recuperação." },
      { title: "Corrida em passadeira inclinada", duration: 20, description: "20min a inclinação 3-5%, ritmo fácil — constrói força específica sem o impacto de descidas." },
      { title: "Force reps (subida lenta)", duration: 12, description: "5x2min a subir em ritmo lento mas potente, passada longa e ativa." },
    ],
  },
};

function defaultSkills() {
  const build = (arr) => Object.fromEntries(arr.map((s) => [s.id, 3]));
  return { assessed: false, swim: build(SKILL_DEFS.swim), bike: build(SKILL_DEFS.bike), run: build(SKILL_DEFS.run) };
}

function weakestSkill(skills, discipline) {
  const defs = SKILL_DEFS[discipline];
  const scores = skills?.[discipline] || {};
  let weak = defs[0];
  let weakVal = scores[defs[0].id] ?? 3;
  defs.forEach((d) => {
    const v = scores[d.id] ?? 3;
    if (v < weakVal) { weak = d; weakVal = v; }
  });
  return weak;
}

function suggestedDrill(discipline, skillId, seed) {
  const options = DRILLS[discipline][skillId];
  return options[seed % options.length];
}

function defaultExtraSession() { return { enabled: true, day: "saturday" }; }

function getWeakestPairs(skills) {
  if (!skills?.assessed) return null;
  const all = [];
  ["swim", "bike", "run"].forEach((disc) => {
    SKILL_DEFS[disc].forEach((s) => {
      all.push({ disc, id: s.id, label: s.label, score: skills[disc]?.[s.id] ?? 3 });
    });
  });
  all.sort((a, b) => a.score - b.score);
  return all.slice(0, 2);
}

function buildExtraSession(athlete, weekNumber, dateISO) {
  const pairs = getWeakestPairs(athlete.skills);
  if (!pairs) return null;
  const parts = pairs.map((p) => ({ ...p, drill: suggestedDrill(p.disc, p.id, weekNumber) }));
  const duration = parts.reduce((sum, p) => sum + p.drill.duration, 0);
  const title = `Extra: ${parts.map((p) => p.label).join(" + ")}`;
  const description = parts.map((p) => `${DISCIPLINE_META[p.disc].label} — ${p.drill.title}`).join(" · ");
  return { date: dateISO, discipline: "extra", title, duration, intensity: "Opcional", description, parts };
}

// ---------- nutrition reference data ----------
const PROTEIN_PER_KG = { lo: 1.4, hi: 1.6 };

function carbTargetForMinutes(minutes) {
  if (minutes === 0) return { lo: 3, hi: 4, label: "Dia de descanso" };
  if (minutes < 60) return { lo: 4, hi: 5, label: "Dia leve" };
  if (minutes < 150) return { lo: 5, hi: 7, label: "Dia moderado" };
  return { lo: 7, hi: 10, label: "Dia longo / chave" };
}

const FUEL_GUIDE = [
  {
    label: "Sessões moderadas (60–150min)", min: 60, max: 150,
    before: "Refeição rica em carboidratos 2-3h antes, ou snack ligeiro 30-60min antes.",
    during: "30-60g de carboidratos/hora (bebida desportiva ou gel) + água conforme a sede.",
    after: "20-25g de proteína + carboidratos dentro de 30-60min após terminar.",
  },
  {
    label: "Sessões longas (>150min)", min: 150, max: Infinity,
    before: "Refeição rica em carboidratos ~3h antes, para depósitos de glicogénio cheios.",
    during: "60-90g carboidratos/hora (mistura glucose+frutose), 500-750mg sódio/hora, líquidos conforme sede e sudação.",
    after: "Refeição de recuperação em 30-60min: ~1-1.2g/kg carboidratos + 20-25g proteína, repor ~150% do peso perdido em líquidos.",
  },
];

const MEAL_PLANS = [
  {
    label: "Dia de treino (carboidrato alto)",
    meals: [
      "Pequeno-almoço: aveia com banana, mel e iogurte grego",
      "Snack pré-treino: torrada com compota ou banana",
      "Durante (se sessão longa): gel ou bebida desportiva",
      "Pós-treino: batido de proteína + fruta, ou iogurte com granola",
      "Almoço/Jantar: arroz ou massa, proteína magra (frango/peixe/ovos), vegetais",
    ],
  },
  {
    label: "Dia de descanso (carboidrato moderado)",
    meals: [
      "Pequeno-almoço: ovos mexidos com abacate e pão integral",
      "Almoço: salada com proteína (frango/atum/leguminosas) e azeite",
      "Snack: frutos secos + peça de fruta",
      "Jantar: peixe ou proteína magra, vegetais grelhados, azeite",
    ],
  },
];

const SUPPLEMENTS = [
  { label: "Eletrólitos (sódio, potássio, magnésio)", note: "Essenciais em sessões longas e no dia da prova — as perdas de sódio no suor podem ser elevadas num Ironman. Usa pastilhas ou bebida com eletrólitos, e treina a estratégia antes da prova, nunca no dia." },
  { label: "Carboidratos de exercício (géis, bebidas, chews)", note: "Treina o intestino a tolerar a quantidade que vais usar na prova durante as sessões longas — nunca testes algo novo no dia da prova." },
  { label: "Proteína em pó (whey ou vegetal)", note: "Forma prática de atingir o alvo diário de proteína, sobretudo pós-treino. Não é obrigatória se a alimentação sólida for suficiente." },
  { label: "Cafeína", note: "Pode ajudar na perceção de esforço em sessões longas. Testa dose e timing em treino, nunca pela primeira vez na prova." },
  { label: "Ferro, vitamina D, ómega-3", note: "Comuns em atletas de resistência de alto volume, mas suplementar sem indicação não é recomendado — pede análises e acompanhamento a um médico ou nutricionista desportivo." },
];

function NutritionTab({ athlete, todayMinutes, onWeightChange }) {
  const carb = carbTargetForMinutes(todayMinutes);
  const weight = athlete.weight;
  const activeFuelGuide = todayMinutes > 0 ? FUEL_GUIDE.find((g) => todayMinutes >= g.min && todayMinutes < g.max) : null;

  return (
    <div className="px-5 py-5 space-y-6">
      <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-stone-300 text-sm font-medium">Alvo de hoje</h3>
          <span className="text-stone-500 text-xs">{carb.label}</span>
        </div>
        {weight ? (
          <div className="grid grid-cols-2 gap-3 text-center">
            <div>
              <div className="text-amber-400 font-mono text-lg">{Math.round(carb.lo * weight)}–{Math.round(carb.hi * weight)}g</div>
              <div className="text-stone-600 text-[10px]">Carboidratos ({carb.lo}-{carb.hi}g/kg)</div>
            </div>
            <div>
              <div className="text-violet-400 font-mono text-lg">{Math.round(PROTEIN_PER_KG.lo * weight)}–{Math.round(PROTEIN_PER_KG.hi * weight)}g</div>
              <div className="text-stone-600 text-[10px]">Proteína ({PROTEIN_PER_KG.lo}-{PROTEIN_PER_KG.hi}g/kg)</div>
            </div>
          </div>
        ) : (
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            Indica o teu peso para alvos personalizados (kg)
            <input type="number" placeholder="Ex: 72" onChange={(e) => e.target.value && onWeightChange(Number(e.target.value))}
              className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 w-32" />
          </label>
        )}
        <p className="text-stone-600 text-[11px]">Gordura preenche o restante das necessidades calóricas — foco em fontes de qualidade (azeite, frutos secos, peixe gordo, abacate).</p>
      </div>

      <div className="space-y-2">
        <h3 className="text-stone-300 text-sm font-medium">Antes / durante / depois</h3>
        {todayMinutes === 0 ? (
          <div className="rounded-xl border border-stone-800 bg-stone-900/40 p-3 text-stone-500 text-xs">
            Dia de descanso: prioriza proteína e vegetais, carboidratos moderados, hidratação normal.
          </div>
        ) : (
          FUEL_GUIDE.map((g) => {
            const active = activeFuelGuide?.label === g.label;
            return (
              <div key={g.label} className={`rounded-xl border p-3 ${active ? "border-cyan-500/50 bg-cyan-500/10" : "border-stone-800 bg-stone-900/40"}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-sm font-medium ${active ? "text-cyan-300" : "text-stone-400"}`}>{g.label}</span>
                  {active && <span className="text-cyan-400 text-[10px] font-mono">HOJE</span>}
                </div>
                <div className="text-stone-500 text-xs space-y-0.5">
                  <div><span className="text-stone-400 font-medium">Antes: </span>{g.before}</div>
                  <div><span className="text-stone-400 font-medium">Durante: </span>{g.during}</div>
                  <div><span className="text-stone-400 font-medium">Depois: </span>{g.after}</div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-stone-300 text-sm font-medium">Plano de refeições — referência</h3>
        <div className="space-y-2">
          {MEAL_PLANS.map((mp) => (
            <div key={mp.label} className="bg-stone-900/60 border border-stone-800 rounded-xl p-3">
              <div className="text-stone-200 text-sm font-medium mb-1.5">{mp.label}</div>
              <ul className="text-stone-500 text-xs space-y-1 list-disc list-inside">
                {mp.meals.map((m) => <li key={m}>{m}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-stone-600 text-[11px]">Referência genérica — ajusta porções e alimentos às tuas preferências e tolerância digestiva.</p>
      </div>

      <div className="space-y-2">
        <h3 className="text-stone-300 text-sm font-medium">Suplementação — categorias a considerar</h3>
        <div className="space-y-2">
          {SUPPLEMENTS.map((s) => (
            <div key={s.label} className="bg-stone-900/60 border border-stone-800 rounded-xl p-3">
              <div className="text-stone-200 text-sm font-medium">{s.label}</div>
              <div className="text-stone-500 text-xs mt-0.5">{s.note}</div>
            </div>
          ))}
        </div>
        <p className="text-stone-600 text-[11px]">Isto é uma referência geral, não uma prescrição individual. Para doses e necessidades específicas — sobretudo ferro, vitamina D ou outras análises — fala com um médico ou nutricionista desportivo.</p>
      </div>
    </div>
  );
}

function targetPaces(goalMinutes) {
  if (!goalMinutes) return null;
  const T = 20; // transições, mesma estimativa fixa usada em estimateFinish
  const moving = Math.max(60, goalMinutes - T);
  const swimMin = moving * 0.09;
  const bikeMin = moving * 0.55;
  const runMin = moving * 0.36;
  const swimPace100 = swimMin / 38;      // min por 100m
  const bikeSpeed = 180 / (bikeMin / 60); // km/h
  const runPace = runMin / 42.2;          // min por km
  return { swimMin, bikeMin, runMin, swimPace100, bikeSpeed, runPace };
}
function fmtPace(minPerUnit) {
  const m = Math.floor(minPerUnit);
  const s = Math.round((minPerUnit - m) * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ---------- date helpers (tudo em hora local, nunca UTC) ----------
function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d); // construído em hora local, nunca via UTC
}
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function startOfWeek(d) {
  const r = new Date(d);
  const day = (r.getDay() + 6) % 7; // Monday = 0
  r.setDate(r.getDate() - day);
  r.setHours(0, 0, 0, 0);
  return r;
}
function diffWeeks(a, b) { return Math.ceil((b - a) / (7 * 24 * 3600 * 1000)); }
function fmtDate(iso) {
  return parseISO(iso).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" });
}
function weekdayLabel(iso) {
  return ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][parseISO(iso).getDay()];
}
function fmtMin(min) {
  if (min <= 0) return "—";
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h > 0 ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}` : `${m}min`;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------- plan generation ----------
function generatePlan(raceDateISO, todayISO) {
  const today = startOfWeek(parseISO(todayISO));
  const race = parseISO(raceDateISO);
  const totalWeeks = Math.max(12, diffWeeks(today, race));

  const taperWeeks = clamp(Math.round(totalWeeks * 0.05), 2, 3);
  const peakWeeks = Math.max(2, Math.round(totalWeeks * 0.15));
  const buildWeeks = Math.max(3, Math.round(totalWeeks * 0.30));
  const baseWeeks = Math.max(4, totalWeeks - taperWeeks - peakWeeks - buildWeeks);

  const boundaries = [
    { phase: "Base", weeks: baseWeeks },
    { phase: "Build", weeks: buildWeeks },
    { phase: "Peak", weeks: peakWeeks },
    { phase: "Taper", weeks: taperWeeks },
  ];

  const weeks = [];
  let idx = 0;
  for (const block of boundaries) {
    for (let i = 0; i < block.weeks; i++) {
      weeks.push({ index: idx, phase: block.phase, phaseProgress: block.weeks > 1 ? i / (block.weeks - 1) : 1 });
      idx++;
    }
  }

  const grandTotal = weeks.length;
  return weeks.map((w, i) => {
    const globalProgress = clamp(i / Math.max(1, grandTotal - taperWeeks - 1), 0, 1);
    const isCutback = (i + 1) % 4 === 0 && w.phase !== "Taper";
    const isTaper = w.phase === "Taper";
    const taperFactor = isTaper ? lerp(0.6, 0.2, w.phaseProgress) : 1;

    // long-session milestones (minutes)
    let longBike = clamp(lerp(60, 330, globalProgress), 60, 330);
    let longRun = clamp(lerp(30, 150, globalProgress), 30, 150);
    let longSwim = clamp(lerp(20, 75, globalProgress), 20, 75);

    if (isTaper) {
      longBike *= taperFactor / 0.6;
      longRun *= taperFactor / 0.6;
      longSwim *= taperFactor / 0.6 + 0.2;
    }
    if (isCutback) {
      longBike *= 0.65; longRun *= 0.65; longSwim *= 0.75;
    }

    const midBike = longBike * 0.4;
    const midRun = longRun * 0.5;
    const techSwim = longSwim * 0.6;
    const strength = w.phase === "Taper" ? 20 : 35;

    const weekStart = addDays(today, i * 7);
    const vars = { longBike, longRun, longSwim, midBike, midRun, techSwim, strength };
    const days = w.phase === "Base" ? buildBaseDays(weekStart, vars, w.phase) : buildTomasDays(weekStart, vars, w.phase);

    return {
      weekNumber: i + 1,
      phase: w.phase,
      isCutback,
      startDate: toISO(weekStart),
      days,
    };
  });
}

// Fase Base: mantém 1 dia de descanso — prioridade é adaptar o corpo a 3 desportos novos sem lesão.
function buildBaseDays(weekStart, v, phase) {
  const mk = (offset, sessions) => ({ date: toISO(addDays(weekStart, offset)), sessions });
  return [
    mk(0, [{ discipline: "rest", title: "Descanso / Mobilidade", duration: 0, intensity: "—", description: "Recuperação ativa: alongamentos leves ou nada." }]),
    mk(1, [{ discipline: "swim", title: "Natação — técnica", duration: Math.round(v.techSwim), intensity: "Z1-Z2", description: "Foco em técnica e respiração." }]),
    mk(2, [{ discipline: "bike", title: "Bike — endurance", duration: Math.round(v.midBike), intensity: "Z2", description: "Ritmo constante, cadência estável." }]),
    mk(3, [{ discipline: "swim", title: "Natação — contínua", duration: Math.round(v.longSwim * 0.7), intensity: "Z2", description: "Nado contínuo confortável." }]),
    mk(4, [{ discipline: "strength", title: "Força + core", duration: Math.round(v.strength), intensity: "Moderado", description: "Core, estabilidade de ombro/anca, mobilidade." }]),
    mk(5, [{ discipline: "bike", title: "Bike — longa", duration: Math.round(v.longBike), intensity: "Z2 (+Z3 pontual)", description: PHASE_META[phase].desc }]),
    mk(6, [{ discipline: "run", title: "Corrida — longa", duration: Math.round(v.longRun), intensity: "Z2", description: PHASE_META[phase].desc }]),
  ];
}

// Fase Build/Peak/Taper: estrutura sugerida pelo Tomás — sem dia de descanso fixo, dias duplos, brick ao sábado.
function buildTomasDays(weekStart, v, phase) {
  const mk = (offset, sessions) => ({ date: toISO(addDays(weekStart, offset)), sessions });
  return [
    mk(0, [{ discipline: "swim", title: "Natação — Z2", duration: Math.round(v.longSwim * 0.7), intensity: "Z2", description: "Nado contínuo, ritmo controlado." }]),
    mk(1, [{ discipline: "bike", title: "Bike — longa", duration: Math.round(v.longBike), intensity: "Z2 (+Z3 pontual)", description: PHASE_META[phase].desc }]),
    mk(2, [
      { discipline: "swim", title: "Natação — velocidade", duration: Math.round(v.techSwim), intensity: "Z3-Z4", description: "Séries curtas a ritmo mais forte." },
      { discipline: "run", title: "Corrida — Z2", duration: Math.round(v.midRun), intensity: "Z2", description: "Ritmo fácil, cadência estável." },
    ]),
    mk(3, [{ discipline: "bike", title: "Bike — Z2", duration: Math.round(v.midBike), intensity: "Z2", description: "Ritmo constante, cadência estável." }]),
    mk(4, [
      { discipline: "swim", title: "Natação — Z2", duration: Math.round(v.techSwim * 0.9), intensity: "Z2", description: "Nado contínuo confortável." },
      { discipline: "run", title: "Corrida — Z2", duration: Math.round(v.midRun * 0.8), intensity: "Z2", description: "Ritmo fácil." },
    ]),
    mk(5, [
      { discipline: "bike", title: "Bike — ritmo de prova", duration: Math.round(v.midBike * 1.1), intensity: "Ritmo de prova", description: "Simula o esforço/posição que vais usar na prova." },
      { discipline: "run", title: "Brick — transição", duration: 20, intensity: "Transição", description: "Corrida curta logo a seguir à bike, pernas \"pesadas\" propositadamente." },
    ]),
    mk(6, [{ discipline: "run", title: "Corrida — longa", duration: Math.round(v.longRun), intensity: "Z2", description: PHASE_META[phase].desc }]),
  ];
}

// ---------- storage helpers (localStorage, browser padrão) ----------
async function loadKey(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
async function saveKey(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {}
}

// ---------- UI bits ----------
function SessionIcon({ discipline, className }) {
  const meta = DISCIPLINE_META[discipline];
  const Icon = meta.icon;
  return <Icon className={className || `w-5 h-5 ${meta.color}`} />;
}

function CountdownRing({ weeksLeft, totalWeeks }) {
  const pct = clamp(1 - weeksLeft / Math.max(1, totalWeeks), 0, 1);
  const r = 54, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 128 128" className="w-32 h-32 -rotate-90">
      <circle cx="64" cy="64" r={r} fill="none" stroke="currentColor" className="text-stone-800" strokeWidth="10" />
      <circle
        cx="64" cy="64" r={r} fill="none" stroke="currentColor" className="text-cyan-400"
        strokeWidth="10" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round"
      />
    </svg>
  );
}

function BenchmarkTrack({ estimate }) {
  const pos = estimate ? clamp(((estimate.total - TRACK_MIN) / (TRACK_MAX - TRACK_MIN)) * 100, 1, 99) : null;
  return (
    <div className="space-y-1">
      <div className="relative h-3 rounded-full overflow-hidden flex">
        {RACE_BENCHMARKS.map((b, i) => {
          const prevMax = i === 0 ? TRACK_MIN : RACE_BENCHMARKS[i - 1].maxMinutes;
          const width = ((Math.min(b.maxMinutes, TRACK_MAX) - prevMax) / (TRACK_MAX - TRACK_MIN)) * 100;
          return <div key={b.id} className={b.bar} style={{ width: `${width}%` }} />;
        })}
        {pos !== null && (
          <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-stone-950 border-2 border-stone-100 shadow"
            style={{ left: `${pos}%`, transform: "translate(-50%, -50%)" }} />
        )}
      </div>
      <div className="flex justify-between text-[10px] text-stone-600 font-mono">
        <span>8h</span><span>11h</span><span>14h</span><span>17h</span>
      </div>
    </div>
  );
}

function EstimateCard({ estimate, compact }) {
  if (!estimate) {
    return (
      <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-stone-500" />
          <span className="text-stone-300 text-sm font-medium">Estimativa de prova</span>
        </div>
        <BenchmarkTrack estimate={null} />
        <p className="text-stone-500 text-xs">Regista um treino longo (com distância) de natação, bike e corrida para desbloquear a tua estimativa pessoal.</p>
      </div>
    );
  }
  const band = findBand(estimate.total);
  return (
    <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-stone-500" />
          <span className="text-stone-300 text-sm font-medium">Estimativa de prova</span>
        </div>
        <span className={`text-xs font-semibold ${band.color}`}>{band.label}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-mono font-bold text-stone-100">{fmtMin(estimate.total)}</span>
        <span className="text-stone-500 text-xs">tempo total estimado</span>
      </div>
      <BenchmarkTrack estimate={estimate} />
      {!compact && (
        <>
          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div>
              <div className="text-cyan-400 text-sm font-mono">{fmtMin(estimate.swimMin)}</div>
              <div className="text-stone-600 text-[10px]">Natação</div>
            </div>
            <div>
              <div className="text-amber-400 text-sm font-mono">{fmtMin(estimate.bikeMin)}</div>
              <div className="text-stone-600 text-[10px]">Ciclismo</div>
            </div>
            <div>
              <div className="text-rose-400 text-sm font-mono">{fmtMin(estimate.runMin)}</div>
              <div className="text-stone-600 text-[10px]">Corrida</div>
            </div>
          </div>
          <div className="flex items-start gap-1.5 text-stone-600 text-[11px] pt-1 border-t border-stone-800">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>Baseada no teu treino mais longo recente em cada modalidade, projetado para a distância de prova. É uma estimativa aproximada — melhora à medida que registas mais treinos longos.</span>
          </div>
        </>
      )}
    </div>
  );
}

function TechFocusCard({ athlete, weekNumber }) {
  const [expanded, setExpanded] = useState(null);
  if (!athlete.skills?.assessed) {
    return (
      <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-2">
        <h3 className="text-stone-300 text-sm font-medium">Foco técnico</h3>
        <p className="text-stone-500 text-xs">Faz a tua auto-avaliação técnica em Definições para receberes exercícios específicos para os teus pontos mais fracos em cada modalidade.</p>
      </div>
    );
  }
  return (
    <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
      <h3 className="text-stone-300 text-sm font-medium">Foco técnico da semana</h3>
      {["swim", "bike", "run"].map((disc) => {
        const meta = DISCIPLINE_META[disc];
        const weak = weakestSkill(athlete.skills, disc);
        const drill = suggestedDrill(disc, weak.id, weekNumber);
        const isOpen = expanded === disc;
        return (
          <div key={disc} className={`rounded-xl border ${meta.ring} ${meta.soft} p-3`}>
            <div className="flex items-center gap-2 mb-1">
              <SessionIcon discipline={disc} className={`w-4 h-4 ${meta.color}`} />
              <span className="text-stone-200 text-sm font-medium">{meta.label}</span>
              <span className="text-stone-600 text-xs">· ponto a trabalhar: {weak.label.toLowerCase()}</span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-stone-100 text-sm">{drill.title}</div>
                <div className="text-stone-500 text-xs mt-0.5">{drill.description}</div>
              </div>
              <span className="text-stone-400 text-xs font-mono shrink-0">{drill.duration}min</span>
            </div>
            <button onClick={() => setExpanded(isOpen ? null : disc)} className="text-stone-500 text-xs underline mt-1.5">
              {isOpen ? "ocultar alternativas" : "ver outros exercícios"}
            </button>
            {isOpen && (
              <div className="mt-2 space-y-2 border-t border-stone-800 pt-2">
                {DRILLS[disc][weak.id].map((d) => (
                  <div key={d.title} className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-stone-300 text-xs font-medium">{d.title}</div>
                      <div className="text-stone-600 text-[11px]">{d.description}</div>
                    </div>
                    <span className="text-stone-500 text-[11px] font-mono shrink-0">{d.duration}min</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <p className="text-stone-600 text-[11px]">Adiciona o exercício sugerido ao início ou fim da sessão correspondente dessa modalidade.</p>
    </div>
  );
}

function SkillAssessment({ athlete, onChange }) {
  const skills = athlete.skills || defaultSkills();
  function setScore(disc, id, val) {
    const next = { ...skills, assessed: true, [disc]: { ...skills[disc], [id]: val } };
    onChange(next);
  }
  return (
    <div className="space-y-5">
      {["swim", "bike", "run"].map((disc) => (
        <div key={disc}>
          <div className="flex items-center gap-2 mb-2">
            <SessionIcon discipline={disc} className={`w-4 h-4 ${DISCIPLINE_META[disc].color}`} />
            <span className="text-stone-200 text-sm font-medium">{DISCIPLINE_META[disc].label}</span>
          </div>
          <div className="space-y-2.5">
            {SKILL_DEFS[disc].map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3">
                <span className="text-stone-400 text-xs flex-1">{s.label}</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      key={v}
                      onClick={() => setScore(disc, s.id, v)}
                      className={`w-7 h-7 rounded-full text-xs font-mono border ${
                        (skills[disc]?.[s.id] ?? 3) === v
                          ? "bg-cyan-500 border-cyan-500 text-stone-950 font-bold"
                          : "border-stone-700 text-stone-500"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-stone-600 text-[11px]">1 = ponto fraco · 5 = ponto forte. Sê honesto — é isto que gera as sugestões de exercícios técnicos.</p>
    </div>
  );
}

function GoalTab({ athlete, estimate, onSetGoal }) {
  const [h, setH] = useState(athlete.goalMinutes ? Math.floor(athlete.goalMinutes / 60) : "");
  const [m, setM] = useState(athlete.goalMinutes ? athlete.goalMinutes % 60 : "");
  const goal = athlete.goalMinutes;
  const paces = targetPaces(goal);
  const gap = goal && estimate ? estimate.total - goal : null;

  function applyGoal() {
    const hours = Number(h) || 0;
    const mins = Number(m) || 0;
    if (hours > 0 || mins > 0) onSetGoal(hours * 60 + mins);
  }

  return (
    <div className="space-y-6 border-t border-stone-800 pt-5">
      <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
        <h3 className="text-stone-300 text-sm font-medium">O teu objetivo de prova</h3>
        <div className="flex items-end gap-2">
          <label className="text-xs text-stone-500 flex flex-col gap-1">
            Horas
            <input type="number" min="7" max="17" placeholder="hh" value={h} onChange={(e) => setH(e.target.value)}
              className="w-20 bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 text-center" />
          </label>
          <label className="text-xs text-stone-500 flex flex-col gap-1">
            Minutos
            <input type="number" min="0" max="59" placeholder="mm" value={m} onChange={(e) => setM(e.target.value)}
              className="w-20 bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 text-center" />
          </label>
          <button onClick={applyGoal} className="bg-cyan-500 hover:bg-cyan-400 text-stone-950 font-semibold rounded-lg px-4 py-2 text-sm">
            Definir
          </button>
        </div>
        {goal && <p className="text-stone-500 text-xs">Objetivo atual: <span className="text-stone-200 font-mono">{fmtMin(goal)}</span></p>}
      </div>

      {goal && paces && (
        <>
          <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-stone-300 text-sm font-medium">Ritmos-alvo para {fmtMin(goal)}</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-cyan-400 font-mono text-base">{fmtPace(paces.swimPace100)}/100m</div>
                <div className="text-stone-600 text-[10px]">Natação</div>
              </div>
              <div>
                <div className="text-amber-400 font-mono text-base">{paces.bikeSpeed.toFixed(1)} km/h</div>
                <div className="text-stone-600 text-[10px]">Ciclismo</div>
              </div>
              <div>
                <div className="text-rose-400 font-mono text-base">{fmtPace(paces.runPace)}/km</div>
                <div className="text-stone-600 text-[10px]">Corrida</div>
              </div>
            </div>
            <p className="text-stone-600 text-[11px]">São os ritmos que deves conseguir sustentar nas sessões-chave (bike longa, corrida longa, natação contínua) para chegares a este tempo. Calculado a partir de proporções típicas de um Ironman full distance.</p>
          </div>

          {estimate ? (
            <div className={`rounded-2xl border p-4 text-center ${gap <= 0 ? "bg-emerald-500/10 border-emerald-500/30" : "bg-amber-500/10 border-amber-500/30"}`}>
              {gap <= 0 ? (
                <p className="text-stone-200 text-sm">A tua estimativa atual (<span className="font-mono">{fmtMin(estimate.total)}</span>) já está <span className="text-emerald-400 font-semibold">dentro do objetivo</span>. 🎉</p>
              ) : (
                <p className="text-stone-200 text-sm">Estás a <span className="font-mono font-semibold text-amber-400">{fmtMin(gap)}</span> do teu objetivo, com base na tua estimativa atual.</p>
              )}
            </div>
          ) : (
            <p className="text-stone-500 text-xs text-center">Regista treinos longos com distância para veres o gap face ao objetivo.</p>
          )}
        </>
      )}
    </div>
  );
}

function LogForm({ session, existing, onSave, onClose }) {
  const [duration, setDuration] = useState(existing?.actualDuration ?? session.duration ?? "");
  const [distance, setDistance] = useState(existing?.actualDistance ?? "");
  const [hr, setHr] = useState(existing?.avgHR ?? "");
  const [rpe, setRpe] = useState(existing?.rpe ?? 5);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [stravaLink, setStravaLink] = useState(existing?.stravaLink ?? "");

  return (
    <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
      <div className="bg-stone-900 border border-stone-700 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SessionIcon discipline={session.discipline} />
            <h3 className="text-stone-100 font-semibold">{session.title}</h3>
          </div>
          <button onClick={onClose} className="text-stone-500 hover:text-stone-300"><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            Duração (min)
            <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)}
              className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100" />
          </label>
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            Distância (km)
            <input type="number" value={distance} onChange={(e) => setDistance(e.target.value)}
              className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100" />
          </label>
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            FC média (bpm)
            <input type="number" value={hr} onChange={(e) => setHr(e.target.value)}
              className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100" />
          </label>
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            RPE (1-10)
            <input type="number" min="1" max="10" value={rpe} onChange={(e) => setRpe(e.target.value)}
              className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100" />
          </label>
        </div>
        <label className="text-xs text-stone-400 flex flex-col gap-1">
          Notas
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
            className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100 resize-none" />
        </label>
        <label className="text-xs text-stone-400 flex flex-col gap-1">
          Link do Strava (opcional)
          <input type="url" value={stravaLink} onChange={(e) => setStravaLink(e.target.value)} placeholder="https://strava.com/activities/..."
            className="bg-stone-800 border border-stone-700 rounded-lg px-3 py-2 text-stone-100" />
        </label>
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => onSave({ completed: true, actualDuration: Number(duration) || 0, actualDistance: Number(distance) || 0, avgHR: Number(hr) || 0, rpe: Number(rpe) || 0, notes, stravaLink })}
            className="flex-1 bg-cyan-500 hover:bg-cyan-400 text-stone-950 font-semibold rounded-lg py-2.5"
          >
            Guardar treino
          </button>
        </div>
      </div>
    </div>
  );
}

function SessionCard({ session, log, onOpen }) {
  const meta = DISCIPLINE_META[session.discipline];
  const done = log?.completed;
  return (
    <button onClick={() => session.discipline !== "rest" && onOpen(session)}
      className={`w-full text-left rounded-xl border ${meta.ring} ${meta.soft} p-3.5 flex items-center gap-3 transition active:scale-[0.99]`}>
      <SessionIcon discipline={session.discipline} className={`w-5 h-5 ${meta.color} shrink-0`} />
      <div className="flex-1 min-w-0">
        <div className="text-stone-100 text-sm font-medium truncate">{session.title}</div>
        <div className="text-stone-400 text-xs truncate">{session.description}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-stone-200 text-sm font-mono">{fmtMin(session.duration)}</div>
        <div className="text-stone-500 text-[10px]">{session.intensity}</div>
      </div>
      {session.discipline !== "rest" && (
        done ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" /> : <Circle className="w-5 h-5 text-stone-600 shrink-0" />
      )}
      {log?.stravaLink && (
        <a href={log.stravaLink} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
          className="shrink-0 text-orange-400">
          <LinkIcon className="w-4 h-4" />
        </a>
      )}
    </button>
  );
}

// ---------- main app ----------
export default function App() {
  const [loading, setLoading] = useState(true);
  const [athlete, setAthlete] = useState(null);
  const [plan, setPlan] = useState([]);
  const [logs, setLogs] = useState({});
  const [tab, setTab] = useState("home");
  const [weekIdx, setWeekIdx] = useState(0);
  const [activeSession, setActiveSession] = useState(null);
  const [form, setForm] = useState({ name: "", raceName: "Ironman", raceDate: "2027-06-01" });

  useEffect(() => {
    (async () => {
      const a = await loadKey("ironman:athlete");
      const l = await loadKey("ironman:logs");
      if (a) {
        const merged = { ...a, skills: a.skills || defaultSkills(), extraSession: a.extraSession || defaultExtraSession() };
        setAthlete(merged);
        setPlan(generatePlan(merged.raceDate, toISO(new Date())));
      }
      if (l) setLogs(l);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!loading && athlete) {
      const today = toISO(new Date());
      const idx = plan.findIndex((w) => parseISO(w.startDate) <= parseISO(today) && addDays(parseISO(w.startDate), 6) >= parseISO(today));
      setWeekIdx(idx >= 0 ? idx : 0);
    }
    // eslint-disable-next-line
  }, [athlete, plan.length]);

  function createAthlete(a) {
    const withSkills = {
      ...a,
      skills: a.skills || athlete?.skills || defaultSkills(),
      extraSession: a.extraSession || athlete?.extraSession || defaultExtraSession(),
    };
    setAthlete(withSkills);
    saveKey("ironman:athlete", withSkills);
    setPlan(generatePlan(withSkills.raceDate, toISO(new Date())));
  }

  function updateLog(session, data) {
    const key = `${session.date}_${session.discipline}`;
    const next = { ...logs, [key]: data };
    setLogs(next);
    saveKey("ironman:logs", next);
    setActiveSession(null);
  }

  function resetAll() {
    setAthlete(null);
    setPlan([]);
    setLogs({});
    saveKey("ironman:athlete", null);
    saveKey("ironman:logs", null);
  }

  const week = plan[weekIdx];
  const today = toISO(new Date());
  const todayDay = week?.days.find((d) => d.date === today);
  const weeksLeft = athlete ? Math.max(0, diffWeeks(new Date(), parseISO(athlete.raceDate))) : 0;

  const weeklyChartData = useMemo(() => {
    return plan.slice(0, weekIdx + 1).map((w) => {
      const totals = { week: `S${w.weekNumber}`, swim: 0, bike: 0, run: 0 };
      w.days.forEach((day) => {
        day.sessions.forEach((d) => {
          if (d.discipline === "swim") totals.swim += d.duration / 60;
          if (d.discipline === "bike") totals.bike += d.duration / 60;
          if (d.discipline === "run") totals.run += d.duration / 60;
        });
      });
      return totals;
    }).slice(-10);
  }, [plan, weekIdx]);

  const estimate = useMemo(() => estimateFinish(logs), [logs]);

  const extraSession = useMemo(() => {
    if (!week || !athlete?.extraSession?.enabled) return null;
    const offset = athlete.extraSession.day === "sunday" ? 6 : 5;
    const date = week.days[offset]?.date;
    return date ? buildExtraSession(athlete, week.weekNumber, date) : null;
  }, [week, athlete]);

  const todayMinutes = useMemo(() => {
    let total = 0;
    (todayDay?.sessions || []).forEach((d) => { total += d.duration; });
    if (extraSession && extraSession.date === today) total += extraSession.duration;
    return total;
  }, [todayDay, today, extraSession]);

  const completionRate = useMemo(() => {
    if (!week) return 0;
    const all = week.days.flatMap((day) => day.sessions.map((s) => ({ ...s, date: day.date })));
    const relevant = all.filter((d) => d.discipline !== "rest");
    const done = relevant.filter((d) => logs[`${d.date}_${d.discipline}`]?.completed).length;
    return relevant.length ? Math.round((done / relevant.length) * 100) : 0;
  }, [week, logs]);

  if (loading) {
    return <div className="min-h-screen bg-stone-950 flex items-center justify-center text-stone-500">A carregar…</div>;
  }

  if (!athlete) {
    return (
      <div className="min-h-screen bg-stone-950 flex flex-col items-center justify-center px-6 py-12">
        <Flag className="w-10 h-10 text-cyan-400 mb-4" />
        <h1 className="text-3xl font-bold text-stone-100 tracking-tight text-center">O teu Ironman<br />começa aqui</h1>
        <p className="text-stone-500 text-sm mt-2 mb-8 text-center max-w-xs">3.8km natação · 180km bicicleta · 42.2km corrida. Vamos construir o teu plano.</p>
        <div className="w-full max-w-sm space-y-4">
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            O teu nome
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="bg-stone-900 border border-stone-700 rounded-lg px-3 py-2.5 text-stone-100" placeholder="Ex: Rui" />
          </label>
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            Nome da prova
            <input value={form.raceName} onChange={(e) => setForm({ ...form, raceName: e.target.value })}
              className="bg-stone-900 border border-stone-700 rounded-lg px-3 py-2.5 text-stone-100" />
          </label>
          <label className="text-xs text-stone-400 flex flex-col gap-1">
            Data da prova
            <input type="date" value={form.raceDate} onChange={(e) => setForm({ ...form, raceDate: e.target.value })}
              className="bg-stone-900 border border-stone-700 rounded-lg px-3 py-2.5 text-stone-100" />
          </label>
          <p className="text-stone-600 text-[11px]">Ainda não sabes a data exata? Deixa este valor por agora — podes alterá-lo em Definições.</p>
          <button
            onClick={() => form.name && createAthlete(form)}
            disabled={!form.name}
            className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-stone-950 font-semibold rounded-lg py-3"
          >
            Gerar plano de treino
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-950 pb-20 font-sans">
      {/* header */}
      <div className="px-5 pt-6 pb-4 border-b border-stone-900">
        <div className="text-stone-500 text-xs uppercase tracking-widest">{athlete.raceName}</div>
        <div className="text-stone-100 text-lg font-semibold">Olá, {athlete.name}</div>
      </div>

      {tab === "home" && (
        <div className="px-5 py-5 space-y-6">
          <div className="flex items-center gap-5 bg-stone-900/60 border border-stone-800 rounded-2xl p-5">
            <div className="relative shrink-0">
              <CountdownRing weeksLeft={weeksLeft} totalWeeks={plan.length} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-mono font-bold text-stone-100">{weeksLeft}</span>
                <span className="text-[10px] text-stone-500 uppercase tracking-wide">semanas</span>
              </div>
            </div>
            <div>
              <div className="text-stone-200 font-medium">{PHASE_META[week?.phase || "Base"].label}</div>
              <div className="text-stone-500 text-sm">{PHASE_META[week?.phase || "Base"].desc}</div>
              <div className="text-stone-600 text-xs mt-1">Semana {week?.weekNumber} de {plan.length}{week?.isCutback ? " · recuperação" : ""}</div>
            </div>
          </div>

          <EstimateCard estimate={estimate} compact />

          <div>
            <h2 className="text-stone-300 text-sm font-medium mb-2">Hoje</h2>
            {todayDay?.sessions.length ? (
              <div className="space-y-2">
                {todayDay.sessions.map((s) => (
                  <SessionCard key={s.date + s.discipline} session={{ ...s, date: todayDay.date }} log={logs[`${todayDay.date}_${s.discipline}`]} onOpen={setActiveSession} />
                ))}
              </div>
            ) : (
              <p className="text-stone-600 text-sm">Sem sessão marcada para hoje.</p>
            )}
            {extraSession && extraSession.date === today && (
              <div className="mt-2">
                <SessionCard session={extraSession} log={logs[`${extraSession.date}_extra`]} onOpen={setActiveSession} />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-stone-300 text-sm font-medium">Esta semana</h2>
              <span className="text-stone-500 text-xs font-mono">{completionRate}% concluído</span>
            </div>
            <div className="space-y-2">
              {week?.days.map((day) => (
                <React.Fragment key={day.date}>
                  {day.sessions.map((s) => (
                    <SessionCard key={day.date + s.discipline} session={{ ...s, date: day.date }} log={logs[`${day.date}_${s.discipline}`]} onOpen={setActiveSession} />
                  ))}
                  {extraSession && extraSession.date === day.date && (
                    <SessionCard session={extraSession} log={logs[`${extraSession.date}_extra`]} onOpen={setActiveSession} />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "plan" && week && (
        <div className="px-5 py-5 space-y-4">
          <TechFocusCard athlete={athlete} weekNumber={week.weekNumber} />
          <div className="flex items-center justify-between">
            <button onClick={() => setWeekIdx((i) => Math.max(0, i - 1))} className="p-2 text-stone-400 disabled:opacity-30" disabled={weekIdx === 0}>
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="text-center">
              <div className="text-stone-100 font-semibold">Semana {week.weekNumber}</div>
              <div className="text-stone-500 text-xs">{fmtDate(week.startDate)} · {PHASE_META[week.phase].label}{week.isCutback ? " · recuperação" : ""}</div>
            </div>
            <button onClick={() => setWeekIdx((i) => Math.min(plan.length - 1, i + 1))} className="p-2 text-stone-400 disabled:opacity-30" disabled={weekIdx === plan.length - 1}>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-2">
            {week.days.map((day) => (
              <div key={day.date}>
                <div className="text-stone-600 text-[10px] uppercase tracking-wide mb-1 pl-1">{weekdayLabel(day.date)} · {fmtDate(day.date)}</div>
                <div className="space-y-2">
                  {day.sessions.map((s) => (
                    <SessionCard key={day.date + s.discipline} session={{ ...s, date: day.date }} log={logs[`${day.date}_${s.discipline}`]} onOpen={setActiveSession} />
                  ))}
                </div>
                {extraSession && extraSession.date === day.date && (
                  <div className="mt-2">
                    <SessionCard session={extraSession} log={logs[`${extraSession.date}_extra`]} onOpen={setActiveSession} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "forecast" && (
        <div className="px-5 py-5 space-y-5">
          <EstimateCard estimate={estimate} />

          <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-stone-300 text-sm font-medium">Grupos de referência</h3>
            {RACE_BENCHMARKS.map((b, i) => {
              const prevMax = i === 0 ? TRACK_MIN : RACE_BENCHMARKS[i - 1].maxMinutes;
              const isCurrent = estimate && findBand(estimate.total).id === b.id;
              return (
                <div key={b.id} className={`flex items-center gap-3 rounded-xl p-2.5 ${isCurrent ? "bg-stone-800/80 border border-stone-700" : ""}`}>
                  <div className={`w-2.5 h-2.5 rounded-full ${b.bar} shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${b.color}`}>{b.label}</div>
                    <div className="text-stone-600 text-xs truncate">{b.sub}</div>
                  </div>
                  <div className="text-stone-400 text-xs font-mono text-right shrink-0">
                    {fmtMin(prevMax)}–{fmtMin(b.maxMinutes)}
                  </div>
                  {isCurrent && <Target className="w-4 h-4 text-stone-300 shrink-0" />}
                </div>
              );
            })}
          </div>

          {estimate && (() => {
            const band = findBand(estimate.total);
            const idx = RACE_BENCHMARKS.findIndex((b) => b.id === band.id);
            const next = RACE_BENCHMARKS[idx - 1];
            if (!next) return (
              <p className="text-stone-500 text-sm text-center">Já estás no grupo mais rápido da tabela — foco em consolidar!</p>
            );
            const gap = estimate.total - next.maxMinutes;
            return (
              <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-4 text-center">
                <p className="text-stone-200 text-sm">
                  Faltam <span className="font-mono font-semibold text-cyan-400">{fmtMin(gap)}</span> para entrares no grupo <span className={next.color}>{next.label}</span>.
                </p>
              </div>
            );
          })()}

          <div className="text-stone-600 text-[11px] leading-relaxed border-t border-stone-800 pt-3">
            Bandas construídas a partir de dados públicos de tempos de finish em Ironman full distance (médias por sexo, tempos de qualificação para Kona, e distribuição de tempos de finishers). Servem como referência realista, não como previsão exata — condições de prova, nutrição e pacing têm grande impacto no dia.
          </div>

          <GoalTab athlete={athlete} estimate={estimate} onSetGoal={(goalMinutes) => createAthlete({ ...athlete, goalMinutes })} />
        </div>
      )}

      {tab === "progress" && (
        <div className="px-5 py-5 space-y-6">
          <h2 className="text-stone-200 font-semibold">Volume semanal (horas)</h2>
          <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#292524" />
                <XAxis dataKey="week" stroke="#78716c" fontSize={11} />
                <YAxis stroke="#78716c" fontSize={11} />
                <Tooltip contentStyle={{ background: "#1c1917", border: "1px solid #44403c", borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="swim" name="Natação" stackId="a" fill="#22d3ee" radius={[0,0,0,0]} />
                <Bar dataKey="bike" name="Ciclismo" stackId="a" fill="#fbbf24" />
                <Bar dataKey="run" name="Corrida" stackId="a" fill="#fb7185" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 flex items-center justify-between">
            <span className="text-stone-400 text-sm">Taxa de conclusão (semana atual)</span>
            <span className="text-stone-100 font-mono text-lg">{completionRate}%</span>
          </div>
        </div>
      )}

      {tab === "nutrition" && (
        <NutritionTab
          athlete={athlete}
          todayMinutes={todayMinutes}
          onWeightChange={(w) => createAthlete({ ...athlete, weight: w })}
        />
      )}

      {tab === "settings" && (
        <div className="px-5 py-5 space-y-6">
          <div>
            <label className="text-xs text-stone-400 flex flex-col gap-1">
              Data da prova
              <input type="date" value={athlete.raceDate}
                onChange={(e) => createAthlete({ ...athlete, raceDate: e.target.value })}
                className="bg-stone-900 border border-stone-700 rounded-lg px-3 py-2.5 text-stone-100" />
            </label>
            <p className="text-stone-600 text-[11px] mt-1">Alterar a data recalcula todo o plano (os registos de treino mantêm-se).</p>
          </div>

          <div className="border-t border-stone-800 pt-5">
            <label className="text-xs text-stone-400 flex flex-col gap-1 max-w-[10rem]">
              Peso (kg)
              <input type="number" value={athlete.weight || ""} placeholder="Ex: 72"
                onChange={(e) => createAthlete({ ...athlete, weight: Number(e.target.value) || null })}
                className="bg-stone-900 border border-stone-700 rounded-lg px-3 py-2.5 text-stone-100" />
            </label>
            <p className="text-stone-600 text-[11px] mt-1">Usado apenas para calcular alvos de nutrição personalizados (g de carboidratos/proteína).</p>
          </div>

          <div className="border-t border-stone-800 pt-5">
            <h2 className="text-stone-200 font-semibold mb-1">Avaliação técnica</h2>
            <p className="text-stone-600 text-xs mb-4">Classifica-te em cada sub-competência. A app usa o teu ponto mais fraco de cada modalidade para sugerir exercícios específicos no separador Plano.</p>
            <SkillAssessment athlete={athlete} onChange={(skills) => createAthlete({ ...athlete, skills })} />
          </div>

          <div className="border-t border-stone-800 pt-5">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-stone-200 font-semibold">Sessão extra de fim de semana</h2>
              <button
                onClick={() => createAthlete({ ...athlete, extraSession: { ...athlete.extraSession, enabled: !athlete.extraSession?.enabled } })}
                className={`w-11 h-6 rounded-full relative transition ${athlete.extraSession?.enabled ? "bg-cyan-500" : "bg-stone-700"}`}
              >
                <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-stone-950 transition ${athlete.extraSession?.enabled ? "left-5" : "left-0.5"}`} />
              </button>
            </div>
            <p className="text-stone-600 text-xs mb-3">Combina os teus 2 pontos mais fracos (de qualquer modalidade) numa sessão curta e opcional, tal como farias na calistenia com pull-ups ou pistol squats.</p>
            {athlete.extraSession?.enabled && (
              <div className="flex gap-2">
                {[{ id: "saturday", label: "Sábado" }, { id: "sunday", label: "Domingo" }].map((d) => (
                  <button
                    key={d.id}
                    onClick={() => createAthlete({ ...athlete, extraSession: { ...athlete.extraSession, day: d.id } })}
                    className={`flex-1 rounded-lg py-2 text-sm border ${athlete.extraSession?.day === d.id ? "bg-fuchsia-500/20 border-fuchsia-500/50 text-fuchsia-300" : "border-stone-700 text-stone-500"}`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button onClick={resetAll} className="flex items-center gap-2 text-rose-400 text-sm border-t border-stone-800 pt-5 w-full">
            <Trash2 className="w-4 h-4" /> Apagar tudo e recomeçar
          </button>
        </div>
      )}

      {activeSession && (
        <LogForm
          session={activeSession}
          existing={logs[`${activeSession.date}_${activeSession.discipline}`]}
          onSave={(data) => updateLog(activeSession, data)}
          onClose={() => setActiveSession(null)}
        />
      )}

      {/* bottom nav */}
      <div className="fixed bottom-0 inset-x-0 bg-stone-950/95 backdrop-blur border-t border-stone-900 flex justify-around py-2">
        {[
          { id: "home", icon: HomeIcon, label: "Hoje" },
          { id: "plan", icon: Calendar, label: "Plano" },
          { id: "forecast", icon: Target, label: "Previsão" },
          { id: "nutrition", icon: Utensils, label: "Nutrição" },
          { id: "progress", icon: TrendingUp, label: "Progresso" },
          { id: "settings", icon: SettingsIcon, label: "Definições" },
        ].map(({ id, icon: Icon, label }) => (
          <button key={id} onClick={() => setTab(id)} className="flex flex-col items-center gap-0.5 px-3 py-1">
            <Icon className={`w-5 h-5 ${tab === id ? "text-cyan-400" : "text-stone-600"}`} />
            <span className={`text-[10px] ${tab === id ? "text-cyan-400" : "text-stone-600"}`}>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
