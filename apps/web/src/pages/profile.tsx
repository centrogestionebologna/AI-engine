import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CalendarClock, LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { errorMessage, formatDateTime } from "../lib/utils";
import { Badge, Button, Card } from "../components/ui";
import { useToast } from "../components/ui/toast";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line py-2 last:border-0">
      <span className="text-xs text-muted">{label}</span>
      <span className="break-all text-sm">{value}</span>
    </div>
  );
}

/** Profilo dell'account che ha fatto l'accesso: email e pulsante Esci. */
export function ProfilePage() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const { data: account } = useQuery({
    queryKey: ["account", user?.uid],
    queryFn: () => api.getMyAccount(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const email = account?.email || user?.email || "—";
  const name = account?.displayName || user?.displayName || "Utente";
  const initial = name.trim().charAt(0).toUpperCase() || "U";

  const logout = () => {
    setBusy(true);
    void signOut()
      .then(() => {
        toast.push({ title: "Sei uscito", tone: "success" });
        navigate("/", { replace: true });
      })
      .catch((caught) => toast.push({ title: "Disconnessione non riuscita", description: errorMessage(caught), tone: "error" }))
      .finally(() => setBusy(false));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="eyebrow">Profilo</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Il tuo account</h1>
        <p className="mt-1 text-sm text-muted">Qui vedi con quale account sei entrato e puoi uscire.</p>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          {account?.photoUrl ? (
            <img
              src={account.photoUrl}
              alt=""
              className="h-14 w-14 rounded-full border border-line object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-xl font-semibold text-brand">
              {initial}
            </span>
          )}
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              {name}
              <Badge tone="success">
                <BadgeCheck className="mr-1 h-3 w-3" /> Accesso Google
              </Badge>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
              <Mail className="h-3.5 w-3.5" /> {email}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <Row label="Email" value={email} />
          <Row label="Metodo di accesso" value="Google" />
          <Row label="Primo accesso" value={account?.createdAt ? formatDateTime(account.createdAt) : "—"} />
          <Row label="Ultimo accesso" value={account?.lastSeenAt ? formatDateTime(account.lastSeenAt) : "—"} />
          <Row label="Accessi totali" value={account ? String(account.signIns) : "—"} />
          <Row label="Identificativo utente" value={user?.uid ?? "—"} />
        </div>

        {!account ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 p-2.5 text-[11px] text-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
            La scheda su Firestore non è ancora leggibile. Controlla l'URL del backend in Configurazione: l'app salva i
            dati di accesso al primo ingresso.
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" loading={busy} onClick={logout}>
            <LogOut className="h-4 w-4" /> Esci
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <UserRound className="h-4 w-4" /> Dati salvati
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Ogni accesso salva in Firestore, nella raccolta <code className="rounded bg-elevated px-1 py-0.5">appUsers</code>,
          l'email, il nome, la foto del profilo e la data dell'ultimo accesso, con il tuo identificativo utente. La
          raccolta la scrive solo il backend: dal browser non si legge e non si modifica.
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
          <CalendarClock className="h-3 w-3" /> Gli accessi restano aggiornati su telefono e computer.
        </p>
      </Card>
    </div>
  );
}
