import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import type { Company } from "@/config/game";
import { compactMoney } from "@/config/realCompanies";
import { buildMaNewsFeed, type MaNewsCategory, type MaNewsItem } from "@/engine/maNews";
import { clock } from "@/engine/time";
import type { GameState } from "@/store/game";

type FilterKey = "all" | "sector" | MaNewsCategory;

const FILTERS: Array<{ id: FilterKey; label: string }> = [
  { id: "all", label: "Todas" },
  { id: "sector", label: "Seu setor" },
  { id: "fusao", label: "Fusões" },
  { id: "aquisicao", label: "Aquisições" },
  { id: "rodada", label: "Rodadas & IPO" },
];

const IMPACT_LABELS = {
  positivo: "Favorável",
  neutro: "Neutro",
  atencao: "Atenção competitiva",
} as const;

export function MaNewsFeed({
  state,
  company,
  variant = "full",
  onOpenWindow,
}: {
  state: GameState;
  company: Company;
  variant?: "full" | "rail";
  onOpenWindow?: (window: "market" | "capital") => void;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [liveTick, setLiveTick] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Atualiza automaticamente o radar com novas movimentações em tempo real enquanto o terminal está aberto.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveTick((prev) => prev + 1);
    }, 18_000);
    return () => window.clearInterval(timer);
  }, []);

  const allItems = useMemo(
    () =>
      buildMaNewsFeed({
        company,
        day: state.day,
        minute: state.minute,
        bots: state.bots,
        capital: state.capital,
        macro: state.macro,
        liveTick,
        limit: variant === "rail" ? 8 : 10,
      }),
    [company, state.day, state.minute, state.bots, state.capital, state.macro, liveTick, variant],
  );

  const visibleItems = useMemo(() => {
    if (filter === "all") return allItems;
    if (filter === "sector") return allItems.filter((item) => item.sameSector);
    return allItems.filter((item) => item.category === filter);
  }, [allItems, filter]);

  const activeExpandedId =
    expandedId !== null && visibleItems.some((item) => item.id === expandedId)
      ? expandedId
      : variant === "full"
        ? (visibleItems[0]?.id ?? null)
        : null;

  const toggleItem = (id: string) => {
    setExpandedId((current) => (current === id ? null : id));
  };

  if (variant === "rail") {
    return (
      <div className="ma-rail" data-testid="ma-news-rail">
        <div className="ma-rail-bar">
          <span>{allItems.length} movimentações</span>
          <button
            type="button"
            className="ma-rail-refresh"
            aria-label="Atualizar radar de M&A"
            onClick={() => setLiveTick((prev) => prev + 1)}
          >
            <RefreshCw size={11} aria-hidden="true" />
            Atualizar
          </button>
        </div>
        <div className="ma-rail-list">
          {allItems.map((item) => {
            const expanded = activeExpandedId === item.id;
            return (
              <article key={item.id} className="ma-rail-item">
                <button
                  type="button"
                  className="ma-rail-trigger"
                  aria-expanded={expanded}
                  onClick={() => toggleItem(item.id)}
                >
                  <div className="ma-rail-meta">
                    <span className={item.isPlayerDeal ? "positive" : ""}>
                      {item.isPlayerDeal ? "Sua empresa" : item.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time>
                      D{item.day} {clock(item.minute)}
                    </time>
                  </div>
                  <strong className="ma-rail-headline">{item.headline}</strong>
                  <div className="ma-rail-deal">
                    <b>{compactMoney(item.dealValueBrl)}</b>
                    <span aria-hidden="true">·</span>
                    <span>{item.status}</span>
                  </div>
                </button>
                {expanded && (
                  <div className="ma-rail-detail">
                    <p>{item.summary}</p>
                    <small className={`ma-impact ma-impact-${item.impactTone}`}>
                      {IMPACT_LABELS[item.impactTone]}: {item.impactText}
                    </small>
                    {onOpenWindow && (
                      <button
                        type="button"
                        className="exec-inline-link ma-rail-link"
                        onClick={() =>
                          onOpenWindow(item.category === "rodada" ? "capital" : "market")
                        }
                      >
                        {item.category === "rodada" ? "Abrir Capitais" : "Abrir Mercado"}
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section
      className="window-panel ma-news-panel"
      aria-label="Notícias de M&A e fusões em tempo real"
      data-testid="ma-news-section"
    >
      <div className="ma-news-head">
        <div className="ma-news-title">
          <h3>Radar de M&amp;A e fusões</h3>
          <p className="ma-news-meta">
            <span>Tempo real</span>
            <span aria-hidden="true">·</span>
            <span>
              Dia {state.day} · {clock(state.minute)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {visibleItems.length} {visibleItems.length === 1 ? "movimentação" : "movimentações"}
            </span>
          </p>
        </div>

        <div className="ma-news-actions">
          <button
            type="button"
            className="ma-refresh-btn"
            onClick={() => setLiveTick((prev) => prev + 1)}
          >
            <RefreshCw size={12} aria-hidden="true" />
            Atualizar radar
          </button>
          {onOpenWindow && (
            <button
              type="button"
              className="exec-inline-link"
              onClick={() => onOpenWindow("market")}
            >
              Mercado e M&amp;A
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="ma-filter-bar" role="tablist" aria-label="Filtrar notícias de M&A">
        {FILTERS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            className={`ma-filter-tab ${filter === tab.id ? "active" : ""}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <p className="empty-copy ma-empty">
          Nenhuma movimentação encontrada para este filtro no momento. Atualize o radar ou selecione
          outra categoria.
        </p>
      ) : (
        <div className="ma-news-list">
          {visibleItems.slice(0, 6).map((item) => (
            <MaNewsRow
              key={item.id}
              item={item}
              expanded={activeExpandedId === item.id}
              onToggle={() => toggleItem(item.id)}
              onOpenWindow={onOpenWindow}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function MaNewsRow({
  item,
  expanded,
  onToggle,
  onOpenWindow,
}: {
  item: MaNewsItem;
  expanded: boolean;
  onToggle: () => void;
  onOpenWindow?: ((window: "market" | "capital") => void) | undefined;
}) {
  return (
    <article className={`ma-news-row ${expanded ? "expanded" : ""}`}>
      <button type="button" className="ma-row-trigger" aria-expanded={expanded} onClick={onToggle}>
        <div className="ma-row-main">
          <div className="ma-row-meta">
            <span className={item.isPlayerDeal ? "ma-meta-player" : "ma-meta-cat"}>
              {item.isPlayerDeal ? "Sua operação" : item.categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{item.status}</span>
            <span aria-hidden="true">·</span>
            <span>{item.sameSector ? `Seu setor (${item.sectorLabel})` : item.sectorLabel}</span>
            <span aria-hidden="true">·</span>
            <time>
              Dia {item.day} · {clock(item.minute)}
            </time>
            {item.isBreaking && (
              <>
                <span aria-hidden="true">·</span>
                <span className="ma-meta-new">Recente</span>
              </>
            )}
          </div>
          <h4 className="ma-row-headline">{item.headline}</h4>
        </div>

        <div className="ma-row-figures">
          <strong>{compactMoney(item.dealValueBrl)}</strong>
          <small>{item.multipleLabel}</small>
        </div>

        <span className="ma-row-chevron" aria-hidden="true">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {expanded && (
        <div className="ma-row-body">
          <p className="ma-row-summary">{item.summary}</p>
          <div className="ma-row-foot">
            <div className="ma-row-parties">
              <span>
                Partes: <b>{item.acquirer}</b> → <b>{item.target}</b>
              </span>
              <span aria-hidden="true">·</span>
              <span className={`ma-impact ma-impact-${item.impactTone}`}>
                {IMPACT_LABELS[item.impactTone]}: {item.impactText}
              </span>
            </div>
            {onOpenWindow && (
              <button
                type="button"
                className="exec-inline-link"
                onClick={() => onOpenWindow(item.category === "rodada" ? "capital" : "market")}
              >
                {item.category === "rodada" ? "Avaliar em Capitais" : "Analisar rivais"}
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
