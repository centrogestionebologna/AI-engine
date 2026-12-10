import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Database, Download, Instagram, LogIn, LogOut, RefreshCcw, ShieldCheck, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useIgAccount, useProfile } from "../lib/queries";
import { errorMessage, formatDate, formatDateTime } from "../lib/utils";
import { Alert, Badge, Button, Card, Input } from "../components/ui";
import { Modal } from "../components/ui/modal";
import { useToast } from "../components/ui/toast";

export function SettingsPage() {
  const { user, signInWithGoogle, signOut } = useAuth();
  const [authBusy, setAuthBusy] = useState(false);
  const { refetch: refetchProfile } = useProfile();
  const { data: igAccount, refetch: refetchIg } = useIgAccount();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const ig = params.get("ig");
    if (ig === "connected") toast.push({ title: "Instagram collegato", tone: "success" });
    if (ig === "error") toast.push({ title: "Collegamento Instagram non riuscito", tone: "error" });
    // Runs once on mount for the OAuth redirect.
  }, [params, toast]);

  const run = async (key: string, action: () => Promise<void>, success?: string) => {
    setBusy(key);
    try {
      await action();
      if (success) toast.push({ title: success, tone: "success" });
      await Promise.all([refetchProfile(), refetchIg()]);
      await queryClient.invalidateQueries({ queryKey: ["batches"] });
    } catch (caught) {
      toast.push({ title: "Operazione non riuscita", description: errorMessage(caught), tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">Impostazioni</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Instagram e dati</h1>
        <p className="mt-1 text-sm text-muted">
          {user?.email || "Sessione automatica, nessun accesso richiesto"}
        </p>
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <LogIn className="h-4 w-4" /> Accesso Google
            </h2>
            <p className="mt-1 text-xs text-muted">Stesso account su telefono e computer, in tempo reale.</p>
          </div>
          {user?.isGoogle ? (
            <Badge tone="success">Collegato</Badge>
          ) : (
            <Badge tone="neutral">Sessione guest</Badge>
          )}
        </div>
        <div className="space-y-3 p-5 text-sm">
          {user?.isGoogle ? (
            <>
              <p className="text-muted">
                Accesso come <span className="font-medium text-fg">{user.email || user.displayName}</span>. I lotti e i post
                sono condivisi tra tutti i tuoi dispositivi.
              </p>
              <Button
                variant="outline"
                size="sm"
                loading={authBusy}
                onClick={() => {
                  setAuthBusy(true);
                  void signOut()
                    .then(() => toast.push({ title: "Disconnesso", tone: "success" }))
                    .catch((caught) => toast.push({ title: "Disconnessione non riuscita", description: errorMessage(caught), tone: "error" }))
                    .finally(() => setAuthBusy(false));
                }}
              >
                <LogOut className="h-3.5 w-3.5" /> Esci
              </Button>
            </>
          ) : (
            <>
              <p className="text-muted">
                Senza accesso i dati restano su questo dispositivo. Accedi con Google per sincronizzare telefono e
                computer.
              </p>
              <Button
                size="md"
                loading={authBusy}
                onClick={() => {
                  setAuthBusy(true);
                  void signInWithGoogle()
                    .then(() => toast.push({ title: "Accesso Google riuscito", tone: "success" }))
                    .catch((caught) => toast.push({ title: "Accesso Google non riuscito", description: errorMessage(caught), tone: "error" }))
                    .finally(() => setAuthBusy(false));
                }}
              >
                <LogIn className="h-4 w-4" /> Accedi con Google
              </Button>
            </>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Instagram className="h-4 w-4" /> Instagram
            </h2>
            <p className="mt-1 text-xs text-muted">Account Business o Creator collegato con Instagram Login.</p>
          </div>
          {igAccount ? (
            <Badge tone={igAccount.status === "connected" ? "success" : "danger"}>
              {igAccount.status === "connected" ? "Collegato" : "Da ricollegare"}
            </Badge>
          ) : (
            <Badge tone="neutral">Non collegato</Badge>
          )}
        </div>
        <div className="space-y-4 p-5 text-sm">
          {igAccount ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold">
                  {igAccount.username.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="font-medium">@{igAccount.username}</p>
                  <p className="text-xs text-muted">
                    Collegato {formatDate(igAccount.connectedAt)} · token valido fino al {formatDate(igAccount.expiresAt)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {igAccount.scopes.map((scope) => (
                  <Badge key={scope} tone="neutral">
                    {scope.replace("instagram_business_", "")}
                  </Badge>
                ))}
              </div>
              {igAccount.status !== "connected" ? (
                <Alert tone="danger" title="Token non valido">
                  Ricollega l'account. I post in coda restano salvati e ripartono dopo il collegamento.
                </Alert>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  loading={busy === "ig"}
                  onClick={() => void run("ig", () => api.startInstagramAuth(), "Collegamento avviato")}
                >
                  <RefreshCcw className="h-3.5 w-3.5" /> Ricollega
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDisconnectOpen(true)}>
                  Scollega
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-muted">
                Senza account collegato puoi generare e scaricare le varianti, ma non pubblicare. Servono i permessi
                per contenuti e insights.
              </p>
              <Button
                size="md"
                loading={busy === "ig"}
                onClick={() => void run("ig", () => api.startInstagramAuth(), "Collegamento avviato")}
              >
                <Instagram className="h-4 w-4" /> Collega Instagram
              </Button>
            </>
          )}
        </div>
      </Card>

      <Card>
        <div className="border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Database className="h-4 w-4" /> Account e dati
          </h2>
          <p className="mt-1 text-xs text-muted">Esportazione, cancellazione e sessione.</p>
        </div>
        <div className="space-y-4 p-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">Esporta i tuoi dati</p>
              <p className="text-xs text-muted">JSON con profilo, lotti, post e log. Valido per un'ora.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              loading={busy === "export"}
              onClick={() => void run("export", () => api.exportData(), "Export pronto")}
            >
              <Download className="h-3.5 w-3.5" /> Esporta
            </Button>
          </div>

          <div className="rounded-xl border border-danger/40 bg-danger/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 font-medium text-danger">
                  <AlertTriangle className="h-4 w-4" /> Cancella account
                </p>
                <p className="mt-1 text-xs text-muted">
                  Rimuove video, varianti, programmazioni e token Instagram. Non si torna indietro.
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Cancella
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="rounded-2xl border border-line bg-surface p-5 text-xs text-muted">
        <p className="flex items-center gap-1.5 font-medium text-fg">
          <ShieldCheck className="h-4 w-4" /> Sicurezza dei dati
        </p>
        <ul className="mt-2 space-y-1">
          <li>· I token Instagram sono cifrati nel backend e non arrivano mai al browser.</li>
          <li>· I video stanno in un bucket privato, con URL firmati a scadenza.</li>
          <li>· Le regole Firestore permettono di leggere solo i propri documenti.</li>
          <li>· Originali e varianti non selezionate si eliminano dopo 14 giorni.</li>
        </ul>
        <p className="mt-3">
          Cancellazione e export restano disponibili qui sopra. Server e chiavi si impostano nella{" "}
          <a className="underline underline-offset-2" href="/app/configurazione">configurazione</a>.
        </p>
      </div>

      <Modal
        open={disconnectOpen}
        onOpenChange={setDisconnectOpen}
        title="Scollegare Instagram?"
        description="I post in coda restano salvati ma non possono partire. Potrai ricollegare quando vuoi."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDisconnectOpen(false)}>
              Annulla
            </Button>
            <Button
              variant="danger"
              loading={busy === "disconnect"}
              onClick={() => {
                void run(
                  "disconnect",
                  async () => {
                    await api.disconnectInstagram();
                    setDisconnectOpen(false);
                  },
                  "Instagram scollegato",
                );
              }}
            >
              Scollega
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Il token cifrato viene eliminato. La coda resta intatta.</p>
      </Modal>

      <Modal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Cancellare l'account?"
        description="Questa azione elimina dati e file. Non può essere annullata."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              No, torna indietro
            </Button>
            <Button
              variant="danger"
              loading={busy === "delete"}
              disabled={deleteText.trim().toUpperCase() !== "ELIMINA"}
              onClick={() => {
                void api
                  .deleteAccount()
                  .then(() => {
                    toast.push({ title: "Account cancellato", tone: "success" });
                    navigate("/");
                  })
                  .catch((caught: unknown) => {
                    toast.push({ title: "Cancellazione non riuscita", description: errorMessage(caught), tone: "error" });
                  });
              }}
            >
              Cancella account
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="text-muted">
            Scriviamo "ELIMINA" per sicurezza. I file e il token Instagram vengono rimossi.
          </p>
          <Input
            aria-label="Scrivi ELIMINA per confermare"
            value={deleteText}
            onChange={(event) => setDeleteText(event.target.value)}
            placeholder="ELIMINA"
          />
          <p className="text-[11px] text-muted">{formatDateTime(new Date().toISOString())}</p>
        </div>
      </Modal>
    </div>
  );
}
