import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { signInSchema, signUpSchema } from "@app/shared";
import { useAuth } from "../lib/auth";
import { getPendingVideo, pendingVideoName } from "../lib/pending";
import { errorMessage } from "../lib/utils";
import { Alert, Button, Card, Field, Input } from "../components/ui";
import { Turnstile } from "../components/turnstile";
import { useToast } from "../components/ui/toast";
import { appName } from "../lib/config";

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
      <div className="hidden lg:block">
        <p className="eyebrow">Area riservata</p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight">{title}</h1>
        <p className="mt-3 max-w-md text-sm text-muted">{subtitle}</p>
        <div className="mt-8 space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm">
          <p className="font-medium">Come inizia il primo lotto</p>
          <ol className="list-decimal space-y-1.5 pl-4 text-muted">
            <li>Carichi un video già girato (MP4 o MOV, max 90 s).</li>
            <li>Colleghi l'account Instagram: serve un profilo Business o Creator.</li>
            <li>Scegli varianti e didascalie, poi confermi gli slot una sola volta.</li>
          </ol>
        </div>
      </div>
      <Card className="mx-auto w-full max-w-md p-6 sm:p-8">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
        {children}
        <div className="mt-6 text-center text-xs text-muted">{footer}</div>
      </Card>
    </div>
  );
}

export function LoginPage() {
  const { user, configured, signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  const next = (location.state as { from?: string } | null)?.from ?? "/app";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      navigate(next, { replace: true });
    } catch (error) {
      toast.push({ title: "Accesso non riuscito", description: errorMessage(error), tone: "error" });
    } finally {
      setPending(false);
    }
  };

  const google = async () => {
    setPending(true);
    try {
      await signInWithGoogle();
      navigate(next, { replace: true });
    } catch (error) {
      toast.push({ title: "Accesso con Google non riuscito", description: errorMessage(error), tone: "error" });
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthShell
      title="Bentornato"
      subtitle="Accedi per vedere i lotti, le varianti e la classifica."
      footer={
        <>
          Non hai un account?{" "}
          <Link to="/registrati" className="font-medium text-fg underline underline-offset-2">
            Registrati
          </Link>
        </>
      }
    >
      {!configured ? (
        <div className="mt-4">
          <Alert tone="warn" title="Accesso non disponibile">
            Il progetto Firebase non è configurato. Imposta le variabili VITE_FIREBASE_* e riavvia la build. Vedi la
            pagina setup.
          </Alert>
        </div>
      ) : null}

      <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nome@studio.it"
            required
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="La tua password"
              className="pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted hover:text-fg"
              aria-label={showPassword ? "Nascondi la password" : "Mostra la password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" className="w-full" loading={pending} size="lg" disabled={!configured}>
          Accedi
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> oppure <span className="h-px flex-1 bg-line" />
      </div>
      <Button type="button" variant="outline" className="w-full" onClick={() => void google()} disabled={pending}>
        Continua con Google
      </Button>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { user, configured, signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accept, setAccept] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const onToken = useCallback((token: string | null) => setTurnstileToken(token), []);

  if (user) return <Navigate to="/app" replace />;

  const next = params.get("next");
  const fileReady = Boolean(getPendingVideo()) || Boolean(pendingVideoName());

  const goNext = () => {
    if (next === "upload") navigate("/app/lotti/nuovo");
    else navigate("/app");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = signUpSchema.safeParse({ displayName, email, password, acceptTerms: accept });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
      setErrors(fieldErrors);
      return;
    }
    if (turnstileToken === null && import.meta.env.VITE_TURNSTILE_SITE_KEY) {
      toast.push({ title: "Completa la verifica di sicurezza", tone: "info" });
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await signUp(parsed.data.email, parsed.data.password, parsed.data.displayName);
      toast.push({ title: "Account creato", description: "Ora carica il tuo primo video.", tone: "success" });
      goNext();
    } catch (error) {
      toast.push({ title: "Registrazione non riuscita", description: errorMessage(error), tone: "error" });
    } finally {
      setPending(false);
    }
  };

  const google = async () => {
    setPending(true);
    try {
      await signInWithGoogle();
      goNext();
    } catch (error) {
      toast.push({ title: "Accesso con Google non riuscito", description: errorMessage(error), tone: "error" });
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthShell
      title="Crea il tuo account"
      subtitle={`Registrati per usare ${appName}. L'accesso è gratuito: nessun pagamento richiesto.`}
      footer={
        <>
          Hai già un account?{" "}
          <Link to="/login" className="font-medium text-fg underline underline-offset-2">
            Accedi
          </Link>
        </>
      }
    >
      {!configured ? (
        <div className="mt-4">
          <Alert tone="warn" title="Registrazione non disponibile">
            Il progetto Firebase non è configurato. Imposta le variabili VITE_FIREBASE_* prima di creare account.
          </Alert>
        </div>
      ) : null}

      {fileReady ? (
        <div className="mt-4">
          <Alert tone="brand" title="Video in attesa">
            Abbiamo tenuto il file in locale. Dopo l'accesso puoi continuare dal punto in cui eri.
          </Alert>
        </div>
      ) : null}

      <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
        <Field label="Nome" htmlFor="name" error={errors.displayName}>
          <Input
            id="name"
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Come ti chiami"
            required
          />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nome@studio.it"
            required
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={errors.password}
          hint="Almeno 8 caratteri, con una lettera e un numero."
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>
        <div className="flex items-start gap-2.5">
          <input
            id="terms"
            type="checkbox"
            checked={accept}
            onChange={(event) => setAccept(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-line accent-brand"
          />
          <label htmlFor="terms" className="text-xs leading-relaxed text-muted">
            Accetto i{" "}
            <Link to="/legal/termini" className="underline underline-offset-2" target="_blank">
              termini
            </Link>{" "}
            e la{" "}
            <Link to="/legal/privacy" className="underline underline-offset-2" target="_blank">
              privacy policy
            </Link>
            . Confermo di caricare solo video miei.
          </label>
        </div>
        {errors.acceptTerms ? <p className="text-xs font-medium text-danger">{errors.acceptTerms}</p> : null}

        <Turnstile onToken={onToken} />

        <Button type="submit" className="w-full" size="lg" loading={pending} disabled={!configured}>
          Crea account
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> oppure <span className="h-px flex-1 bg-line" />
      </div>
      <Button type="button" variant="outline" className="w-full" onClick={() => void google()} disabled={pending}>
        Continua con Google
      </Button>
    </AuthShell>
  );
}
