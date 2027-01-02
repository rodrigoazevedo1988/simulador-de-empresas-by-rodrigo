import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  ChevronLeft,
  CircleAlert,
  CircleHelp,
  Coffee,
  FastForward,
  FolderOpen,
  Heart,
  History,
  Mail,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Monitor,
  Package,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Office } from "@/scenes/Office";
import { Computer, type WindowId } from "@/components/game/Computer";
import { CommandPalette, type PaletteCommand } from "@/components/game/CommandPalette";
import {
  BoardMeetingDialog,
  DismissedDialog,
  PhaseCutsceneDialog,
  WeekReportDialog,
  YearReviewDialog,
} from "@/components/game/CycleDialogs";
import { AutopsyDialog, RecoveryBanner, RecoveryDialog } from "@/components/game/InsolvencyDialogs";
import { PersonCard } from "@/components/game/PersonCard";
import { RichTooltip } from "@/components/game/RichTooltip";
import { AchievementToast } from "@/components/game/AchievementToast";
import { SaveLoadDialog } from "@/components/game/SaveLoadDialog";
import { SectorPanel } from "@/components/game/SectorPanel";
import { playSound, setSoundEnabled, soundEnabled, subscribeSound } from "@/audio/sound";
import { syncLiveMarket } from "@/lib/liveMarketClient";
import { alertLevel, isOver, useGame } from "@/store/game";
import { clock, gameDate, START, END, type Speed } from "@/engine/time";
import { money, sectors } from "@/config/game";
import { eventById } from "@/config/events";
import { campaignById } from "@/config/marketing";
import { realCompanyById } from "@/config/realCompanies";
import { areaByFloor, areaIds, type AreaId } from "@/config/team";
import { economyFor } from "@/engine/economy";
import { isCrisisEvent, pendingDecisions } from "@/engine/events";
import { activeCampaigns } from "@/engine/marketing";
import { sectorMetricsFor, totalPeople } from "@/engine/people";
import { phaseInfo } from "@/engine/phases";

export function Game({ onHome }: { onHome: () => void }) {
  // Seletores por fatia: só o relógio e a barra de progresso mudam a cada quadro do expediente.
  const company = useGame((s) => s.company);
  const day = useGame((s) => s.day);
  const cash = useGame((s) => s.cash);
  const reputation = useGame((s) => s.reputation);
  const morale = useGame((s) => s.morale);
  const speed = useGame((s) => s.speed);
  const summary = useGame((s) => s.summary);
  const lastDay = useGame((s) => s.lastDay);
  const hour = useGame((s) => Math.floor(s.minute / 60));
  const minuteBucket = useGame((s) => Math.floor(s.minute / 30) * 30);
  const team = useGame((s) => s.team);
  const product = useGame((s) => s.product);
  const macroIndex = useGame((s) => s.macro.index);
  const branches = useGame((s) => s.branches);
  const todayDemand = useGame((s) => s.today.demand);
  const todayCapacity = useGame((s) => s.today.capacity);
  const unmet = useGame((s) => s.today.unmet);
  const latestLog = useGame((s) => s.logs.find((log) => log.day === s.day)?.text ?? "");
  const setSpeed = useGame((s) => s.setSpeed);
  const finish = useGame((s) => s.finish);
  const next = useGame((s) => s.next);
  const skipToEvent = useGame((s) => s.skipToEvent);
  const dismissNotice = useGame((s) => s.dismissNotice);
  const level = useGame((s) => alertLevel(s));
  const over = useGame((s) => isOver(s));
  const notices = useGame((s) => s.notices);
  const people = useGame((s) => totalPeople(s.team));
  const campaign = useGame((s) => activeCampaigns(s.campaigns, s.day)[0]?.id ?? null);
  const pending = useGame((s) => pendingDecisions(s).length);
  const phase = useGame((s) => s.phase);
  const weekReport = useGame((s) => s.weekReport);
  const boardMeeting = useGame((s) => s.boardMeeting);
  const yearReview = useGame((s) => s.yearReview);
  const phaseCutscene = useGame((s) => s.phaseCutscene);
  const pendingMailId = useGame((s) => {
    const first = pendingDecisions(s)[0];
    return first ? (s.emails.find((mail) => mail.eventId === first.id)?.id ?? null) : null;
  });
  const [desk, setDesk] = useState(false);
  const [focus, setFocus] = useState<{ window: WindowId; mailId: number | null } | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [saves, setSaves] = useState(false);
  const [selectedArea, setSelectedArea] = useState<AreaId | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [resumeSpeed, setResumeSpeed] = useState<Speed>(1);
  const soundOn = useSyncExternalStore(subscribeSound, soundEnabled, soundEnabled);
  const sales = useGame((s) => s.today.sales);
  const todayRevenue = useGame((s) => s.today.revenue);
  const moments = useGame((s) => s.moments);
  const resolveMoment = useGame((s) => s.resolveMoment);
  const mailCount = useGame((s) => s.emails.length);
  const achievementCount = useGame((s) => s.achievements.length);
  const insolvencyLevel = useGame((s) => s.insolvency.level);
  const pendingCrisisCount = useGame(
    (s) =>
      s.events.filter(
        (event) => event.status === "pendente" && isCrisisEvent(eventById(event.eventId)),
      ).length,
  );
  const isRealScale = Boolean(company?.realCompanyId);
  const heard = useRef({
    sales,
    revenue: todayRevenue,
    mail: mailCount,
    achievements: achievementCount,
    level,
    insolvencyLevel,
    pendingCrisisCount,
    summary,
  });
  useEffect(() => {
    if (sales > heard.current.sales) {
      const deltaRev = todayRevenue - heard.current.revenue;
      const bigDeal = deltaRev >= (isRealScale ? 250_000 : 12_000);
      playSound(bigDeal ? "cashRegister" : "sale");
    }
    heard.current.sales = sales;
    heard.current.revenue = todayRevenue;
  }, [sales, todayRevenue, isRealScale]);
  useEffect(() => {
    const newCrisisEvent = pendingCrisisCount > heard.current.pendingCrisisCount;
    const escalatedInsolvency =
      insolvencyLevel !== heard.current.insolvencyLevel &&
      (insolvencyLevel === "recuperacao" || insolvencyLevel === "falencia");
    const enteredCrisis = level !== heard.current.level && level === "crise";
    const enteredAlert = level !== heard.current.level && level === "alerta";

    if (newCrisisEvent || escalatedInsolvency || enteredCrisis) {
      playSound("crisis");
    } else if (enteredAlert) {
      playSound("alert");
    }

    if (mailCount > heard.current.mail && !newCrisisEvent) {
      playSound("mail");
    }

    heard.current.pendingCrisisCount = pendingCrisisCount;
    heard.current.insolvencyLevel = insolvencyLevel;
    heard.current.level = level;
    heard.current.mail = mailCount;
  }, [level, insolvencyLevel, pendingCrisisCount, mailCount]);
  useEffect(() => {
    if (achievementCount > heard.current.achievements) playSound("achievement");
    heard.current.achievements = achievementCount;
  }, [achievementCount]);
  useEffect(() => {
    if (summary && !heard.current.summary) playSound("day");
    heard.current.summary = summary;
  }, [summary]);
  useEffect(() => {
    if (notices.length === 0) return;
    const timers = notices.map((notice) =>
      window.setTimeout(() => useGame.getState().dismissNotice(notice.id), 9000),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [notices]);
  useEffect(() => {
    setSelectedArea(null);
    setSelectedPersonId(null);
  }, [phase, company?.name]);
  useEffect(() => {
    void syncLiveMarket();
    const onOnline = () => {
      void syncLiveMarket();
    };
    window.addEventListener("online", onOnline);
    const interval = window.setInterval(
      () => {
        void syncLiveMarket();
      },
      12 * 60 * 1000,
    );
    return () => {
      window.removeEventListener("online", onOnline);
      window.clearInterval(interval);
    };
  }, []);
  useEffect(() => {
    let id = 0;
    let last = 0;
    const frame = (now: number) => {
      if (last) useGame.getState().advance(Math.min(now - last, 250));
      last = now;
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    const onKey = (event: KeyboardEvent) => {
      if (
        desk ||
        help ||
        saves ||
        palette ||
        selectedPersonId !== null ||
        useGame.getState().summary
      )
        return;
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      )
        return;
      if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        const current = useGame.getState();
        current.setSpeed(current.speed === 0 ? 1 : 0);
        return;
      }
      const current = useGame.getState();
      const hasSectors =
        current.phase === "pme" ||
        current.phase === "grande" ||
        Boolean(current.company?.realCompanyId);
      if (!hasSectors) return;
      if (event.key === "1" || event.key === "2" || event.key === "3" || event.key === "4") {
        event.preventDefault();
        setSelectedArea(areaByFloor(Number(event.key)).id);
      } else if (event.key === "Escape" && selectedArea !== null) {
        event.preventDefault();
        setSelectedArea(null);
      } else if (event.key === "ArrowUp" || event.key === "ArrowRight") {
        event.preventDefault();
        setSelectedArea((prev) => {
          if (!prev) return areaIds[0]!;
          return areaIds[(areaIds.indexOf(prev) + 1) % areaIds.length]!;
        });
      } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
        event.preventDefault();
        setSelectedArea((prev) => {
          if (!prev) return areaIds[areaIds.length - 1]!;
          return areaIds[(areaIds.indexOf(prev) - 1 + areaIds.length) % areaIds.length]!;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [desk, help, saves, palette, selectedArea, selectedPersonId]);
  const sectorMetrics = useMemo(() => {
    if (!company) return undefined;
    const utilization = todayCapacity > 0 ? todayDemand / todayCapacity : 0;
    return sectorMetricsFor({
      company,
      product,
      team,
      morale,
      day,
      priceIndex: macroIndex,
      branchLevels: branches.map((branch) => branch.level),
      utilization,
    });
  }, [company, product, team, morale, day, macroIndex, branches, todayDemand, todayCapacity]);
  const openWindow = (window: WindowId, mailId: number | null = null) => {
    const current = useGame.getState();
    setResumeSpeed(current.speed);
    current.setSpeed(0);
    setFocus({ window, mailId });
    setDesk(true);
  };
  const openDesk = (mailId: number | null = null) =>
    openWindow(mailId !== null ? "mail" : "desktop", mailId);
  const closeDesk = (open: boolean) => {
    setDesk(open);
    if (!open) {
      setFocus(null);
      const current = useGame.getState();
      if (!current.summary) current.setSpeed(resumeSpeed);
    }
  };
  const openPerson = (personId: number) => {
    if (!desk) {
      const current = useGame.getState();
      setResumeSpeed(current.speed);
      current.setSpeed(0);
    }
    setSelectedPersonId(personId);
  };
  const closePerson = () => {
    setSelectedPersonId(null);
    if (!desk) {
      const current = useGame.getState();
      if (!current.summary) current.setSpeed(resumeSpeed);
    }
  };
  const mailIdFor = (eventId: number) =>
    useGame.getState().emails.find((mail) => mail.eventId === eventId)?.id ?? null;
  const openSaves = () => {
    const current = useGame.getState();
    setResumeSpeed(current.speed);
    current.setSpeed(0);
    setSaves(true);
  };
  const closeSaves = (open: boolean) => {
    setSaves(open);
    if (!open) {
      const current = useGame.getState();
      if (!current.summary) current.setSpeed(resumeSpeed);
    }
  };
  const toggleSound = () => {
    const nextEnabled = !soundOn;
    setSoundEnabled(nextEnabled);
    if (nextEnabled) playSound("click");
  };
  const commands: PaletteCommand[] = [
    {
      id: "mail",
      group: "Computador",
      label: "Abrir E-mail",
      icon: <Mail size={15} />,
      run: () => openWindow("mail"),
    },
    {
      id: "finance",
      group: "Computador",
      label: "Abrir Finanças",
      icon: <Wallet size={15} />,
      run: () => openWindow("finance"),
    },
    {
      id: "product",
      group: "Computador",
      label: "Abrir Produto",
      icon: <Package size={15} />,
      run: () => openWindow("product"),
    },
    {
      id: "team",
      group: "Computador",
      label: "Abrir Equipe",
      icon: <Users size={15} />,
      run: () => openWindow("team"),
    },
    {
      id: "marketing",
      group: "Computador",
      label: "Abrir Marketing",
      icon: <Megaphone size={15} />,
      run: () => openWindow("marketing"),
    },
    {
      id: "market",
      group: "Computador",
      label: "Abrir Mercado",
      icon: <BarChart3 size={15} />,
      run: () => openWindow("market"),
    },
    {
      id: "map",
      group: "Computador",
      label: "Abrir Mapa",
      icon: <MapIcon size={15} />,
      run: () => openWindow("map"),
    },
    {
      id: "historia",
      group: "Computador",
      label: "Abrir História",
      icon: <History size={15} />,
      run: () => openWindow("historia"),
    },
    {
      id: "pause",
      group: "Tempo",
      label: speed === 0 ? "Retomar o tempo" : "Pausar o tempo",
      shortcut: "Espaço",
      icon: speed === 0 ? <Play size={15} /> : <Pause size={15} />,
      run: () => setSpeed(speed === 0 ? 1 : 0),
    },
    { id: "speed-1", group: "Tempo", label: "Velocidade 1x", run: () => setSpeed(1) },
    { id: "speed-2", group: "Tempo", label: "Velocidade 2x", run: () => setSpeed(2) },
    { id: "speed-3", group: "Tempo", label: "Velocidade 3x", run: () => setSpeed(3) },
    {
      id: "finish",
      group: "Tempo",
      label: "Encerrar o dia",
      icon: <SkipForward size={15} />,
      run: finish,
    },
    {
      id: "skip",
      group: "Tempo",
      label: "Pular até o próximo evento",
      icon: <FastForward size={15} />,
      run: skipToEvent,
    },
    {
      id: "saves",
      group: "Arquivo",
      label: "Salvar e carregar partida",
      icon: <FolderOpen size={15} />,
      run: openSaves,
    },
    {
      id: "help",
      group: "Ajuda",
      label: "Como jogar",
      icon: <CircleHelp size={15} />,
      run: () => setHelp(true),
    },
    {
      id: "sound",
      group: "Ajuda",
      label: soundOn ? "Desligar o som" : "Ligar o som",
      icon: soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />,
      run: toggleSound,
    },
  ];
  if (!company) return null;
  const sector = sectors.find((item) => item.id === company.sector) ?? sectors[0]!;
  const real = realCompanyById(company.realCompanyId);
  const economy = economyFor(company.sector, company.realCompanyId);
  const result = lastDay;
  const demandAlert = unmet >= 1;
  const operatingResult = result?.operatingResult ?? 0;
  return (
    <TooltipProvider delayDuration={250}>
      <div className={`game-screen atmo-${level} ${cash < 0 ? "cash-alert" : ""}`}>
        <header className="game-header">
          <button
            className="icon-button"
            aria-label="Voltar ao início"
            onClick={() => {
              setSpeed(0);
              onHome();
            }}
          >
            <ChevronLeft size={20} />
          </button>
          <div className="company-lockup">
            <span style={{ color: company.color }}>{company.symbol}</span>
            <div>
              <strong>{company.name}</strong>
              <small>
                {real ? real.scaleLabel : phaseInfo(phase).name.toUpperCase()} ·{" "}
                {company.difficulty.toUpperCase()}
              </small>
            </div>
          </div>
          <div className="hud-metrics">
            <RichTooltip
              title="Caixa"
              value={money(cash)}
              description="Vendas e custos variáveis entram em tempo real; folha, aluguel e contas saem no fechamento do mês."
              hint={`Resultado de hoje: ${money(operatingResult)}`}
            >
              <div>
                <small>CAIXA</small>
                <strong className={cash < 0 ? "negative" : "positive"}>{money(cash)}</strong>
              </div>
            </RichTooltip>
            <RichTooltip
              title="Reputação"
              value={`${Math.round(reputation)}/100`}
              description="Reconhecimento da marca. Sobe com qualidade, atendimento e campanhas; influencia a demanda."
            >
              <div>
                <small>REPUTAÇÃO</small>
                <strong>
                  {Math.round(reputation)}
                  <span>/100</span>
                </strong>
              </div>
            </RichTooltip>
            <RichTooltip
              title="Moral"
              value={`${Math.round(morale)}/100`}
              description="Bem-estar da equipe. Influencia produtividade e risco de saída."
            >
              <div>
                <small>MORAL</small>
                <strong>
                  {Math.round(morale)}
                  <span>/100</span>
                </strong>
              </div>
            </RichTooltip>
          </div>
          {pending > 0 && (
            <button
              className="icon-button pending-button"
              aria-label={`${pending} ${pending === 1 ? "decisão pendente" : "decisões pendentes"}`}
              title={`${pending} ${pending === 1 ? "decisão pendente" : "decisões pendentes"}`}
              onClick={() => openDesk(pendingMailId)}
            >
              <Bell size={20} />
              <b>{pending}</b>
            </button>
          )}
          <button
            className="icon-button"
            aria-label="Salvar e carregar partida"
            title="Salvar e carregar partida"
            onClick={openSaves}
          >
            <FolderOpen size={20} />
          </button>
          <button
            className="icon-button"
            aria-label={soundOn ? "Desligar o som" : "Ligar o som"}
            aria-pressed={soundOn}
            title={soundOn ? "Som ligado" : "Som desligado"}
            data-sound="none"
            onClick={toggleSound}
          >
            {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button className="icon-button" aria-label="Como jogar" onClick={() => setHelp(true)}>
            <CircleHelp size={20} />
          </button>
        </header>
        <main className="game-main">
          <div className="game-topline">
            <div>
              <span className="eyebrow">SEU ESCRITÓRIO</span>
              <h1>Grandes ideias começam aqui.</h1>
              <p>
                <MapPin size={13} />
                {company.city}, Brasil <span>·</span>
                {real?.niche ?? sector.name}
              </p>
            </div>
            <div className={`atmosphere atmo-${level}`}>
              <span className="live-dot" />
              {level === "crise"
                ? "Crise"
                : level === "alerta"
                  ? "Atenção"
                  : demandAlert
                    ? "Capacidade no limite"
                    : "Tudo tranquilo"}
              <small>
                {level === "crise"
                  ? "Caixa negativo ou evento crítico: aja agora."
                  : level === "alerta"
                    ? "O caixa projetado ou a moral pedem cuidado."
                    : demandAlert
                      ? "Existe demanda esperando atendimento."
                      : "Um bom dia para fazer negócios."}
              </small>
            </div>
          </div>
          <RecoveryBanner />
          <div
            className={`game-scene ${phase === "grande" || Boolean(real) || (phase === "pme" && selectedArea !== null) ? "has-floor-bar" : ""}`}
          >
            <Office
              sector={company.sector}
              name={company.name}
              color={company.color}
              paused={speed === 0}
              interactive
              phase={phase}
              onDesk={() => openDesk()}
              people={real ? 6 : people}
              morale={morale}
              atmosphere={level}
              campaign={campaign ? campaignById(campaign).name : null}
              day={day}
              minute={minuteBucket}
              team={team}
              sectorMetrics={sectorMetrics}
              isRealCompany={Boolean(real)}
              selectedArea={selectedArea}
              selectedPersonId={selectedPersonId}
              achievementsCount={achievementCount}
              hasBottleneck={demandAlert}
              moments={moments}
              onSelectArea={setSelectedArea}
              onSelectPerson={openPerson}
              onResolveMoment={resolveMoment}
            />
            {selectedArea && sectorMetrics && (
              <SectorPanel
                area={selectedArea}
                day={day}
                metrics={sectorMetrics[selectedArea]}
                people={team.people.filter((p) => p.area === selectedArea)}
                isRealCompany={Boolean(real)}
                isTower={phase === "grande" || Boolean(real)}
                onSelectPerson={openPerson}
                onOpenTeam={() => openWindow("team")}
                onBack={() => setSelectedArea(null)}
              />
            )}
            <div className="scene-label">
              <span className="live-dot" />
              ESCRITÓRIO VIVO{" "}
              <span>
                {real
                  ? `SEDE / ${phaseInfo(phase).name.toUpperCase()}`
                  : phaseInfo(phase).name.toUpperCase()}
              </span>
            </div>
            <div className={`office-note ${demandAlert ? "note-warning" : ""}`}>
              {demandAlert ? <CircleAlert size={17} /> : <Coffee size={17} />}
              <div>
                <strong>
                  {demandAlert
                    ? "Sua operação está no limite."
                    : hour < 12
                      ? "O café está pronto."
                      : hour < 15
                        ? "Ideias em movimento."
                        : "Mais um dia de conquistas."}
                </strong>
                <span>
                  {demandAlert
                    ? "Abra o Produto e veja a demanda reprimida."
                    : hour < 12
                      ? "Sua equipe já está por aqui."
                      : "Cada grande negócio começa pequeno."}
                </span>
              </div>
            </div>
            <div className="office-notices" aria-live="polite">
              {notices.map((notice) => (
                <div key={notice.id} className={`notice-card notice-${notice.tone}`}>
                  <div>
                    <strong>{notice.title}</strong>
                    <span>{notice.text}</span>
                  </div>
                  <div className="notice-actions">
                    {notice.eventId !== null && (
                      <button
                        className="secondary-button"
                        onClick={() => openDesk(mailIdFor(notice.eventId!))}
                      >
                        Abrir
                      </button>
                    )}
                    <button
                      className="icon-button"
                      aria-label={`Dispensar aviso: ${notice.title}`}
                      onClick={() => dismissNotice(notice.id)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="time-bar">
            <div className="day-date">
              <Sun size={21} />
              <div>
                <strong>
                  Dia {day} <span>· {gameDate(day)}</span>
                </strong>
                <small>EXPEDIENTE 08:00 — 18:00</small>
              </div>
            </div>
            <Clock />
            <div className="time-buttons">
              <RichTooltip
                title={speed === 0 ? "Retomar o tempo" : "Pausar o tempo"}
                description="Barra de espaço também pausa e retoma."
              >
                <button
                  className={speed === 0 ? "active" : ""}
                  aria-label={speed === 0 ? "Retomar tempo" : "Pausar tempo"}
                  onClick={() => setSpeed(speed === 0 ? 1 : 0)}
                >
                  {speed === 0 ? <Play size={16} /> : <Pause size={16} />}
                </button>
              </RichTooltip>
              {([1, 2, 3] as Speed[]).map((item) => (
                <RichTooltip
                  key={item}
                  title={`Velocidade ${item}x`}
                  description={
                    item === 1
                      ? "Um dia dura cerca de 2,5 minutos."
                      : item === 2
                        ? "Um dia dura cerca de 75 segundos."
                        : "Um dia dura cerca de 50 segundos."
                  }
                >
                  <button
                    className={speed === item ? "active" : ""}
                    aria-pressed={speed === item}
                    onClick={() => setSpeed(item)}
                  >
                    {item}x
                  </button>
                </RichTooltip>
              ))}
            </div>
            <RichTooltip
              title="Pular para o resumo"
              description="Simula o restante do expediente e abre o resumo econômico."
            >
              <button className="quiet-button skip-button" onClick={finish}>
                <SkipForward size={16} />
                Pular para o resumo
              </button>
            </RichTooltip>
            <RichTooltip
              title="Pular até o próximo evento"
              description="Avança os dias até chegar uma decisão ou um alerta."
            >
              <button className="quiet-button skip-button" onClick={skipToEvent}>
                <FastForward size={16} />
                Pular até o próximo evento
              </button>
            </RichTooltip>
            <button className="primary-button" onClick={finish}>
              Encerrar dia
              <ArrowRight size={16} />
            </button>
            <DayProgress />
          </div>
          <div className="game-bottom">
            <div>
              <Monitor size={20} />
              <strong>Sua mesa, seu centro de decisões.</strong>
              <p>Abra o computador para gerenciar a empresa.</p>
            </div>
            <div>
              <Users size={20} />
              <strong>
                {real
                  ? `${real.employees.toLocaleString("pt-BR")} pessoas. Uma operação em escala.`
                  : `${people} ${people === 1 ? "pessoa" : "pessoas"}. Uma grande ideia.`}
              </strong>
              <p>{real ? real.niche : sector.area} em funcionamento.</p>
            </div>
            <div className="phase-note">
              <Activity size={18} />
              <span>
                ECONOMIA ATIVA
                <small>{latestLog || "Vendas e custos aparecem aqui em tempo real."}</small>
              </span>
            </div>
          </div>
        </main>
        <Dialog
          open={summary && !over}
          onOpenChange={(value) => {
            if (!value) next();
          }}
        >
          <DialogContent className="summary-dialog">
            <div className="summary-icon">
              <Sun size={30} />
            </div>
            <span className="eyebrow">EXPEDIENTE ENCERRADO · DIA {day}</span>
            <DialogTitle>Um dia mais perto do seu sonho.</DialogTitle>
            <DialogDescription>
              O expediente terminou. Veja o que a sua empresa produziu.
            </DialogDescription>
            <div className="summary-stats">
              <div>
                <small>RECEITA</small>
                <strong className="positive">{money(result?.revenue ?? 0)}</strong>
              </div>
              <div>
                <small>RESULTADO OPERACIONAL</small>
                <strong className={operatingResult < 0 ? "negative" : "positive"}>
                  {money(operatingResult)}
                </strong>
              </div>
              <div>
                <small>CAIXA FINAL</small>
                <strong className={cash < 0 ? "negative" : "positive"}>{money(cash)}</strong>
              </div>
            </div>
            <div className="summary-details">
              <span>
                {result?.sales ?? 0} {economy.unit}
              </span>
              <span>{Math.round(result?.unmet ?? 0)} de demanda reprimida</span>
              <span>
                <Heart size={14} />
                {Math.round(morale)}/100 moral
              </span>
            </div>
            {result?.monthClose && (
              <div className="month-close-summary">
                <div>
                  <Sparkles size={17} />
                  <strong>Fechamento do mês {result.monthClose.month}</strong>
                </div>
                <span>
                  Resultado líquido{" "}
                  <b className={result.monthClose.netResult < 0 ? "negative" : "positive"}>
                    {money(result.monthClose.netResult)}
                  </b>
                </span>
                <small>
                  Salários, aluguel, contas, impostos, juros e principal já foram processados.
                </small>
              </div>
            )}
            <div className="summary-story">
              <CheckIcon />
              <div>
                <strong>
                  {(result?.unmet ?? 0) >= 1
                    ? "Há uma oportunidade esperando capacidade."
                    : day === 1
                      ? "As portas da sua empresa estão abertas."
                      : "Sua equipe completou mais um expediente."}
                </strong>
                <p>
                  {(result?.unmet ?? 0) >= 1
                    ? "Abra o Produto no próximo dia para avaliar uma ampliação."
                    : `Sua empresa registrou ${result?.sales ?? 0} vendas em ${company.city}. O próximo dia começa quando você estiver pronto.`}
                </p>
              </div>
            </div>
            <p className="fineprint">
              Vendas, custos e fechamento mensal são simulados nesta sessão. A partida é salva
              automaticamente ao fim de cada dia.
            </p>
            <button className="primary-button" onClick={next}>
              Começar dia {day + 1}
              <ArrowRight size={17} />
            </button>
          </DialogContent>
        </Dialog>
        <Computer
          open={desk && !over}
          onClose={() => closeDesk(false)}
          focus={focus}
          onSelectPerson={openPerson}
        />
        <PersonCard personId={over ? null : selectedPersonId} onClose={closePerson} />
        <SaveLoadDialog
          open={saves && !over}
          onOpenChange={closeSaves}
          mode="game"
          onLoaded={() => {
            setDesk(false);
            setSaves(false);
            setSelectedArea(null);
            setSelectedPersonId(null);
          }}
        />
        <WeekReportDialog report={over ? null : weekReport} />
        <BoardMeetingDialog verdict={over ? null : boardMeeting} />
        <YearReviewDialog review={over ? null : yearReview} />
        <PhaseCutsceneDialog phase={over ? null : phaseCutscene} />
        <DismissedDialog onHome={onHome} />
        <RecoveryDialog />
        <AutopsyDialog onHome={onHome} />
        <AchievementToast onOpenGallery={() => openWindow("historia")} />
        <CommandPalette open={palette && !over} onOpenChange={setPalette} commands={commands} />
        <Dialog open={help} onOpenChange={setHelp}>
          <DialogContent>
            <DialogTitle>Seu primeiro dia como CEO</DialogTitle>
            <DialogDescription>
              Você está no FUNDADOR — Simulação Executiva · By Rodrigo.
            </DialogDescription>
            <div className="help-lines">
              <p>
                <b>Espaço</b> Pausa ou retoma o tempo.
              </p>
              <p>
                <b>1x / 2x / 3x</b> Ajusta a velocidade. Um dia em 1x dura 2,5 minutos.
              </p>
              <p>
                <b>Setores e andares (1–4 / Setas / Esc)</b> Em PME, Grande Empresa e cenários
                reais, navegue pelos setores clicando ou usando o teclado.
              </p>
              <p>
                <b>Pessoas no escritório</b> Clique em qualquer pessoa da maquete ou na janela
                Equipe para conversar, ajustar salário, promover a líder ou transferir.
              </p>
              <p>
                <b>Minha mesa</b> Abra o computador e pause o escritório.
              </p>
              <p>
                <b>Produto</b> Teste preço, P&D, capacidade e fornecedores com prévia.
              </p>
              <p>
                <b>Finanças</b> Acompanhe o caixa, crédito e o DRE no dia 30.
              </p>
              <p>
                <b>Log ao vivo</b> Vendas e alertas aparecem no computador.
              </p>
              <p>
                <b>Ctrl+K</b> Abre a paleta de comandos: janelas, tempo, salvar e som.
              </p>
              <p>
                <b>Objetivo</b> As metas de longo prazo ficam na janela História. O jogo não
                termina.
              </p>
              <p>
                <b>Caixa negativo</b> 30 dias seguidos no vermelho abrem a recuperação judicial; 60
                dias depois, a falência.
              </p>
              <p>
                <b>Som</b> O ícone de alto-falante liga ou desliga os sons do jogo.
              </p>
              <p>
                <b>Salvar e carregar</b> O ícone de pasta abre o autosave, os três slots e a
                exportação em JSON.
              </p>
              <p>
                <b>Eventos</b> Chegam como avisos no escritório e no E-mail, com escolhas e prévia
                de impacto. Crises pausam o relógio.
              </p>
              <p>
                <b>Pular até o próximo evento</b> Avança os dias até chegar uma decisão ou um
                alerta.
              </p>
            </div>
            <p className="fineprint">
              Eventos sem decisão até o prazo expiram com consequências. Sua partida é salva
              automaticamente ao fim de cada dia.
            </p>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
function Clock() {
  const minute = useGame((s) => s.minute);
  return <time data-testid="game-clock">{clock(minute)}</time>;
}
function DayProgress() {
  const minute = useGame((s) => s.minute);
  return (
    <div className="day-progress">
      <span style={{ width: `${((minute - START) / (END - START)) * 100}%` }} />
    </div>
  );
}
function CheckIcon() {
  return <span className="check-icon">✓</span>;
}
