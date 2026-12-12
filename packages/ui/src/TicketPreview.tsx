import { renderTicketText, ticketCharWidth, type TicketModel } from "@barpos/shared";

export interface TicketPreviewProps {
  model: TicketModel;
  /** URL résolue du logo (diffère selon l'app : URL API côté web, fichier local côté desktop). */
  logoUrl?: string | null;
  className?: string;
}

/**
 * Aperçu fidèle du ticket de caisse : même rendu que renderTicketText
 * (utilisé pour l'impression thermique), présenté comme un ticket papier.
 * Partagé entre l'interface web (paramètres) et l'application desktop (caisse).
 */
export function TicketPreview({ model, logoUrl, className }: TicketPreviewProps) {
  const lines = renderTicketText(model);
  const charWidth = ticketCharWidth(model.paperWidth);
  // Largeur approximative en px : ~7.8 px par caractère en monospace 13px.
  const widthPx = Math.round(charWidth * 7.8) + 32;
  const logo = logoUrl ?? model.logoPath;

  return (
    <div
      className={`inline-block bg-white text-gray-900 shadow-lg border border-gray-200 ${className ?? ""}`}
      style={{ width: widthPx, fontFamily: "ui-monospace, Consolas, monospace" }}
      data-testid="ticket-preview"
    >
      <div className="px-4 py-3">
        {model.showLogo && logo ? (
          <div className="flex justify-center mb-2">
            {/* eslint-disable-next-line jsx-a11y/img-redundant-alt */}
            <img src={logo} alt="Logo de l'établissement" className="max-h-16 max-w-full object-contain" />
          </div>
        ) : null}
        <pre className="whitespace-pre-wrap break-all text-[13px] leading-snug m-0">
          {lines.join("\n")}
        </pre>
      </div>
      <div
        className="h-2 bg-white"
        style={{
          backgroundImage: "linear-gradient(45deg, transparent 33%, #e5e7eb 33%, #e5e7eb 66%, transparent 66%), linear-gradient(-45deg, transparent 33%, #e5e7eb 33%, #e5e7eb 66%, transparent 66%)",
          backgroundSize: "8px 16px",
        }}
      />
    </div>
  );
}
