import { useEffect, useState } from "react";
import { buildTicketModel, type Establishment, type EstablishmentSettings } from "@barpos/shared";
import { TicketPreview } from "@barpos/ui";

/**
 * Coquille de Phase 1 : vérifie l'intégration API + packages partagés.
 * Le tableau de bord réel est développé en Phase 3.
 */

const demoEstablishment: Establishment = {
  id: "demo",
  name: "Mon Bar",
  legalName: null,
  description: null,
  address: "1 av. Exemple",
  city: "Kinshasa",
  country: "RDC",
  phone: "+243 000 000 000",
  email: null,
  logoPath: null,
  rccm: null,
  nif: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const demoSettings: EstablishmentSettings = {
  establishmentId: "demo",
  ticketHeaderMessage: null,
  ticketFooterMessage: "Merci de votre visite !",
  legalMentions: null,
  showLogo: false,
  showContactOnTicket: true,
  paperWidth: 80,
  printerName: null,
  currencyCode: "CDF",
  currencySymbol: "FC",
  lowStockAlertsEnabled: true,
  updatedAt: new Date().toISOString(),
};

function App() {
  const [apiStatus, setApiStatus] = useState<string>("vérification…");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(() => setApiStatus("connectée"))
      .catch(() => setApiStatus("non démarrée"));
  }, []);

  const ticket = buildTicketModel({
    establishment: demoEstablishment,
    settings: demoSettings,
    sale: { id: "a1b2c3d4-0000-4000-8000-000000000000", createdAt: new Date().toISOString(), tableRef: "T2", total: 7500 },
    items: [
      { productName: "Produit exemple A", quantity: 2, unitPrice: 2500, total: 5000 },
      { productName: "Produit exemple B", quantity: 1, unitPrice: 2500, total: 2500 },
    ],
    payments: [{ method: "CASH", amount: 7500 }],
    cashierName: "Démo",
  });

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-gray-900">bar-pos — Administration</h1>
          <p className="text-sm text-gray-500">
            Phase 1 : vérification de l'intégration. API :{" "}
            <span className={apiStatus === "connectée" ? "text-green-600 font-medium" : "text-amber-600"}>
              {apiStatus}
            </span>
          </p>
        </header>
        <section className="rounded-lg bg-white p-6 shadow">
          <h2 className="mb-4 text-lg font-semibold">Rendu de ticket partagé (web + caisse)</h2>
          <TicketPreview model={ticket} />
        </section>
      </div>
    </div>
  );
}

export default App;
