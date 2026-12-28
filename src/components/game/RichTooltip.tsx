import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Tooltip com título, valor e explicação, no padrão dos avisos do jogo. */
export function RichTooltip({
  title,
  value,
  description,
  hint,
  side = "bottom",
  children,
}: {
  title: string;
  value?: string | undefined;
  description?: string | undefined;
  hint?: string | undefined;
  side?: "top" | "right" | "bottom" | "left" | undefined;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} className="rich-tooltip">
        <strong>{title}</strong>
        {value && <b>{value}</b>}
        {description && <span>{description}</span>}
        {hint && <small>{hint}</small>}
      </TooltipContent>
    </Tooltip>
  );
}
