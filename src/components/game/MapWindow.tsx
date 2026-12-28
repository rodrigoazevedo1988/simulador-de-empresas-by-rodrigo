import { useState } from "react";
import { Building2, MapPin, Store } from "lucide-react";
import { cities, type Company } from "@/config/game";
import { botProfiles } from "@/config/bots";
import { compactMoney } from "@/config/realCompanies";
import { headquartersRegion, regionById, regionsOfCity } from "@/config/regions";
import {
  branchCapacity,
  branchCloseBalance,
  branchOpenCost,
  branchRent,
  branchUpgradeCost,
  MAX_BRANCH_LEVEL,
} from "@/engine/branches";
import { canOpenBranches, phaseInfo } from "@/engine/phases";
import type { GameState } from "@/store/game";
import { Metric, WindowFrame } from "./WindowFrame";
import { cash, quantity } from "./format";
import { RichTooltip } from "./RichTooltip";

const factor = (value: number) => `${value.toFixed(2).replace(".", ",")}x`;

export function MapWindow({ state, company }: { state: GameState; company: Company }) {
  const hq = headquartersRegion(company.city);
  const [city, setCity] = useState(company.city);
  const [selectedId, setSelectedId] = useState(hq.id);
  const region = regionById(selectedId) ?? hq;
  const branch = state.branches.find((item) => item.regionId === region.id);
  const isHq = region.id === hq.id;
  const served = isHq || Boolean(branch);
  const today = state.today.byRegion[region.id];
  const heat = today && today.demand > 0 ? today.unmet / today.demand : 0;
  const botsHere = state.bots.filter((bot) => bot.active && (bot.presence[region.id] ?? 0) > 0);
  const canOpen = canOpenBranches(state.phase);
  const rent = branchRent(company, region, state.macro.index);
  const capacity = branch ? branchCapacity(company, branch, state.product) : 0;

  return (
    <WindowFrame
      eyebrow="MAPA · REGIÕES E FILIAIS"
      title={`${city}, Brasil`}
      description="Cada região tem demanda, concorrência, custo de imóvel e impostos próprios. A cor mostra a demanda não atendida."
    >
      <div className="map-tabs">
        {cities.map((item) => (
          <button
            key={item.name}
            className={item.name === city ? "active" : ""}
            onClick={() => {
              setCity(item.name);
              setSelectedId(regionsOfCity(item.name)[0]!.id);
            }}
          >
            {item.name}
            {item.name === company.city && <small>sede</small>}
          </button>
        ))}
      </div>
      <div className="region-map">
        <div className="map-grid-lines" />
        <div className="map-river" />
        {regionsOfCity(city).map((item) => {
          const isServed =
            item.id === hq.id || state.branches.some((unit) => unit.regionId === item.id);
          const itemToday = state.today.byRegion[item.id];
          const itemHeat =
            itemToday && itemToday.demand > 0 ? itemToday.unmet / itemToday.demand : 0;
          const count = state.bots.filter(
            (bot) => bot.active && (bot.presence[item.id] ?? 0) > 0,
          ).length;
          const tone = !isServed
            ? "open"
            : itemHeat > 0.3
              ? "heat-high"
              : itemHeat > 0.05
                ? "heat-mid"
                : "heat-low";
          return (
            <RichTooltip
              key={item.id}
              side="top"
              title={item.name}
              value={`Demanda ${factor(item.demand)} · Concorrência ${factor(item.competition)}`}
              description={
                item.id === hq.id
                  ? "Sede da empresa."
                  : isServed
                    ? "Filial em operação."
                    : "Sem operação: abra uma filial para atender esta região."
              }
              hint={count > 0 ? `${count} concorrente${count > 1 ? "s" : ""} na região` : undefined}
            >
              <button
                className={`region-pin ${tone} ${selectedId === item.id ? "selected" : ""}`}
                style={{ left: `${item.x}%`, top: `${item.y}%` }}
                aria-label={`Região ${item.name}`}
                onClick={() => setSelectedId(item.id)}
              >
                <span className="region-dot" />
                <strong>{item.name}</strong>
                <small>
                  {item.id === hq.id ? "sede" : isServed ? "filial" : "sem operação"}
                  {count > 0 ? ` · ${count} concorrente${count > 1 ? "s" : ""}` : ""}
                </small>
              </button>
            </RichTooltip>
          );
        })}
      </div>
      <div className="region-detail">
        <div className="region-head">
          <div>
            <span className="eyebrow">
              {region.city.toUpperCase()} ·{" "}
              {isHq
                ? "SEDE"
                : branch
                  ? `FILIAL · ${branch.mode === "compra" ? "IMÓVEL PRÓPRIO" : "ALUGUEL"}`
                  : "SEM OPERAÇÃO"}
            </span>
            <h3>{region.name}</h3>
          </div>
          {served ? <Building2 size={20} /> : <Store size={20} />}
        </div>
        <div className="computer-metrics four">
          <Metric label="DEMANDA" value={factor(region.demand)} detail="Multiplicador da região" />
          <Metric
            label="CONCORRÊNCIA"
            value={factor(region.competition)}
            detail={`${botsHere.length} concorrente(s)`}
          />
          <Metric label="ALUGUEL" value={cash(rent, compactMoney)} detail="Por mês" />
          <Metric label="IMPOSTOS" value={factor(region.tax)} detail="Sobre a receita local" />
        </div>
        {served ? (
          <div className="region-status">
            <span>
              Hoje: <strong>{quantity(today?.demand ?? 0)}</strong> de demanda,{" "}
              <strong>{quantity(today?.sales ?? 0)}</strong> vendas e{" "}
              <strong className={heat > 0.05 ? "negative" : ""}>
                {quantity(today?.unmet ?? 0)}
              </strong>{" "}
              não atendidas
            </span>
            {branch && (
              <button
                className="secondary-button"
                disabled={
                  branch.level >= MAX_BRANCH_LEVEL ||
                  state.cash < branchUpgradeCost(company, branch)
                }
                onClick={() => state.upgradeBranch(branch.id)}
              >
                Ampliar filial para o nível {branch.level + 1} ·{" "}
                {cash(branchUpgradeCost(company, branch), compactMoney)}
              </button>
            )}
            {branch && <small>Capacidade da filial: {quantity(capacity)} por dia</small>}
            {branch && (
              <button className="quiet-button" onClick={() => state.closeBranch(branch.id)}>
                Fechar filial ·{" "}
                {branch.mode === "compra"
                  ? `venda de ${cash(branchCloseBalance(company, branch, state.macro.index), compactMoney)}`
                  : `multa de ${cash(-branchCloseBalance(company, branch, state.macro.index), compactMoney)}`}
              </button>
            )}
          </div>
        ) : canOpen ? (
          <div className="region-actions">
            <button
              className="secondary-button"
              disabled={state.cash < branchOpenCost(company, region, "aluguel")}
              onClick={() => state.openBranch(region.id, "aluguel")}
            >
              Alugar · caução de {cash(branchOpenCost(company, region, "aluguel"), compactMoney)}
            </button>
            <button
              className="secondary-button"
              disabled={state.cash < branchOpenCost(company, region, "compra")}
              onClick={() => state.openBranch(region.id, "compra")}
            >
              Comprar imóvel · {cash(branchOpenCost(company, region, "compra"), compactMoney)}
            </button>
            <small>Cada filial acrescenta uma pessoa em Comercial e uma em Operações.</small>
          </div>
        ) : (
          <p className="fineprint">
            Filiais são liberadas na fase PME. Sua empresa está na fase{" "}
            {phaseInfo(state.phase).name}.
          </p>
        )}
        {botsHere.length > 0 && (
          <div className="region-bots">
            {botsHere.map((bot) => (
              <span key={bot.id} style={{ color: bot.color }}>
                {bot.symbol} · {bot.name} ({botProfiles[bot.profile].name})
              </span>
            ))}
          </div>
        )}
      </div>
    </WindowFrame>
  );
}
