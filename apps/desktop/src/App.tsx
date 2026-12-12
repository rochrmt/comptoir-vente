import { buildTicketModel, type Establishment, type EstablishmentSettings } from "@barpos/shared";
import { TicketPreview } from "@barpos/ui";

/**
 * Coquille de Phase 1 : vérifie l'intégration des packages partagés.
 * L'interface de caisse réelle (offline-first, synchro, impression)
 * est développée en Phase 4.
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
  paperWidth: 58,
  printerName: null,
  currencyCode: "CDF",
  currencySymbol: "FC",
  lowStockAlertsEnabled: true,
  updatedAt: new Date().toISOString(),
};

function App() {
  const ticket = buildTicketModel({
    establishment: demoEstablishment,
    settings: demoSettings,
    sale: { id: "a1b2c3d4-0000-4000-8000-000000000000", createdAt: new Date().toISOString(), tableRef: null, total: 5000 },
    items: [{ productName: "Produit exemple", quantity: 2, unitPrice: 2500, total: 5000 }],
    payments: [{ method: "MOBILE_MONEY", amount: 5000 }],
  });

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-white">bar-pos — Caisse</h1>
          <p className="text-sm text-slate-400">
            Phase 1 : vérification de l'intégration. L'interface de caisse arrive en Phase 4.
          </p>
        </header>
        <section className="rounded-lg bg-slate-800 p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">Rendu de ticket partagé (format 58 mm)</h2>
          <TicketPreview model={ticket} />
        </section>
      </div>
    </div>
  );
}

export default App;
