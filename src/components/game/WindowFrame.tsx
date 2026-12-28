import type { ReactNode } from "react";

/** Moldura comum das janelas do computador da mesa. */
export function WindowFrame({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="computer-window">
      <div className="window-heading">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className="window-status">
          <span className="live-dot" />
          ATIVO
        </span>
      </div>
      {children}
    </div>
  );
}

export function Metric({
  label,
  value,
  detail,
  tone = "",
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: string;
}) {
  return (
    <div className="computer-metric">
      <small>{label}</small>
      <strong className={tone}>{value}</strong>
      {detail && <span>{detail}</span>}
    </div>
  );
}
