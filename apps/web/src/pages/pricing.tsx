import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Info } from "lucide-react";
import { PLANS, VAT_NUMBER, type PlanId } from "@app/shared";
import { isDemo } from "../lib/config";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useProfile } from "../lib/queries";
import { errorMessage } from "../lib/utils";
import { Alert, Badge, Button, Card, buttonClasses } from "../components/ui";
import { useToast } from "../components/ui/toast";

export function PricingPage() {
  const [params] = useSearchParams();
  const [pending, setPending] = useState<PlanId | null>(null);
  const { user } = useAuth();
  const { data: profile, refetch } = useProfile();
  const navigate = useNavigate();
  const toast = useToast();
  const gate = params.get("gate");
  const selected = params.get("plan");

  const activeStatus = profile?.subscription.status;
  const hasActive = activeStatus === "active" || activeStatus === "trialing";

  const subscribe = async (planId: PlanId) => {
    if (!user) {
      navigate(`/registrati?next=checkout&plan=${planId}`);
      return;
    }
    setPending(planId);
    try {
      await api.checkout(planId);
      if (isDemo) {
        await refetch();
        toast.push({
          title: "Abbonamento demo attivato",
          description: "In produzione qui si apre Stripe Checkout. Nessun addebito reale.",
          tone: "success",
        });
        navigate("/app");
      }
    } catch (error) {
      toast.push({ title: "Non riesco ad aprire il pagamento", description: errorMessage(error), tone: "error" });
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Prezzi</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Un abbonamento, tutte le varianti che ti servono</h1>
        <p className="mt-3 text-sm text-muted sm:text-base">
          Nessun piano gratuito e nessuna prova gratuita. Il pagamento è mensile e si gestisce dal portale clienti.
          La quota si azzera al rinnovo.
        </p>
      </div>

      {gate ? (
        <div className="mx-auto mt-8 max-w-2xl">
          <Alert tone="warn" title="Accesso bloccato">
            Per generare varianti e pubblicare serve un abbonamento attivo. La registrazione da sola non dà accesso.
          </Alert>
        </div>
      ) : null}

      {isDemo ? (
        <div className="mx-auto mt-6 max-w-2xl">
          <Alert tone="brand" title="Modalità demo">
            Il pagamento è simulato: il piano si attiva subito e non viene addebitato nulla. Con un progetto Firebase e
            Stripe configurati, il pulsante apre Stripe Checkout.
          </Alert>
        </div>
      ) : null}

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent = profile?.subscription.plan === plan.id && hasActive;
          return (
            <Card
              key={plan.id}
              className={`relative flex h-full flex-col p-6 ${plan.highlight ? "ring-2 ring-brand" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{plan.name}</h2>
                  <p className="mt-1 text-sm text-muted">{plan.blurb}</p>
                </div>
                {isCurrent ? <Badge tone="success">Il tuo piano</Badge> : plan.highlight ? <Badge tone="brand">Consigliato</Badge> : null}
              </div>

              <div className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-semibold">{plan.priceEur} €</span>
                <span className="text-sm text-muted">/mese</span>
              </div>
              <p className="mt-1 text-xs text-muted">IVA {selected === plan.id ? "inclusa" : "esclusa"} · {VAT_NUMBER}</p>

              <ul className="mt-5 space-y-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2 text-muted">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-6">
                <Button
                  className="w-full"
                  variant={plan.highlight ? "primary" : "outline"}
                  loading={pending === plan.id}
                  onClick={() => void subscribe(plan.id)}
                  disabled={isCurrent}
                >
                  {isCurrent ? "Piano attivo" : `Scegli ${plan.name}`}
                </Button>
                <p className="mt-2 text-center text-[11px] text-muted">
                  {isCurrent ? "Gestisci il rinnovo dalle impostazioni." : "Pagamento sicuro con carta. Disdici quando vuoi."}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mx-auto mt-10 max-w-3xl space-y-4">
        <Alert tone="neutral" title="Cosa vale per tutti i piani">
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>Massimo 10 varianti per lotto in questa versione, anche se il selettore mostra 20.</li>
            <li>Pubblicazione solo su Instagram, come Reel di prova, con massimo 1 invio all'ora e 10 ogni 24 ore.</li>
            <li>Nessuna conversione automatica del Reel di prova in Reel per i follower.</li>
            <li>Nessuna garanzia di visualizzazioni, copertura o approvazione da parte di Instagram.</li>
            <li>File originali e varianti non selezionate vengono rimossi dopo 14 giorni.</li>
          </ul>
        </Alert>
        <div className="flex items-center justify-center gap-2 text-xs text-muted">
          <Info className="h-3.5 w-3.5" />
          <p>
            Serve un account Instagram Business o Creator collegato. Leggi i{" "}
            <Link to="/legal/termini" className="underline underline-offset-2">termini</Link> prima di acquistare.
          </p>
        </div>
        {!user ? (
          <div className="text-center">
            <Link to="/registrati" className={buttonClasses("ghost", "md")}>
              Crea prima un account →
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
