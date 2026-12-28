import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LandingPage } from "@/components/landing/LandingPage";
import { NewGame } from "@/components/game/NewGame";
import { Game } from "@/components/game/Game";
import { SaveLoadDialog } from "@/components/game/SaveLoadDialog";
import { useGame } from "@/store/game";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FUNDADOR — Simulação Executiva · By Rodrigo" },
      {
        name: "description",
        content:
          "Construa uma empresa da primeira mesa à grande corporação ou assuma gigantes reais do Brasil em um simulador de gestão com escritório vivo, DRE, crises e macroeconomia.",
      },
      { property: "og:title", content: "FUNDADOR — Simulação Executiva · By Rodrigo" },
      {
        property: "og:description",
        content:
          "Escritório isométrico vivo, terminal executivo com 8 módulos e 10 companhias reais com dados de 2025. Sua empresa. Suas decisões. Seu legado.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [ready, setReady] = useState(false);
  const [wizardState, setWizardState] = useState<{
    open: boolean;
    mode: "custom" | "real";
    realCompanyId?: string | undefined;
  }>({ open: false, mode: "custom" });
  const [playing, setPlaying] = useState(false);
  const [saves, setSaves] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const company = useGame((s) => s.company);
  const day = useGame((s) => s.day);

  useEffect(() => {
    setReady(true);
    setMotionPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  if (playing && company) return <Game onHome={() => setPlaying(false)} />;

  const openCustomWizard = () => setWizardState({ open: true, mode: "custom" });
  const openRealWizard = (realCompanyId?: string) =>
    setWizardState({ open: true, mode: "real", realCompanyId });

  return (
    <>
      <LandingPage
        ready={ready}
        company={company}
        day={day}
        motionPaused={motionPaused}
        onToggleMotion={() => setMotionPaused((paused) => !paused)}
        onNewCustom={openCustomWizard}
        onNewReal={openRealWizard}
        onContinue={() => {
          setPlaying(true);
          useGame.getState().setSpeed(1);
        }}
        onOpenSaves={() => setSaves(true)}
      />
      <NewGame
        open={wizardState.open}
        initialMode={wizardState.mode}
        initialRealCompanyId={wizardState.realCompanyId}
        onClose={() => setWizardState((current) => ({ ...current, open: false }))}
        onStart={() => setPlaying(true)}
      />
      <SaveLoadDialog
        open={saves}
        onOpenChange={setSaves}
        mode="home"
        onLoaded={() => setPlaying(true)}
      />
    </>
  );
}
