import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Clock, Download, EyeOff, ShieldCheck, Sparkles, Upload, Wand2 } from "lucide-react";
import { LIMITS, PLANS, PRODUCT_RULES, planById } from "@app/shared";
import { useAuth } from "../lib/auth";
import { setPendingVideo } from "../lib/pending";
import { formatCompactNumber } from "@app/shared";
import { DemoVariantsGrid } from "../components/demo-variants-grid";
import { FaqList } from "../components/faq-list";
import { VideoDropzone, type SelectedVideo } from "../components/video-dropzone";
import { useToast } from "../components/ui/toast";
import { Button, buttonClasses, Card, Progress } from "../components/ui";
import { appName } from "../lib/config";

const steps = [
  {
    icon: Upload,
    title: "Carica un video",
    text: "Un solo girato verticale, fino a 90 secondi. Lo carichi dal browser: il file è tuo e resta privato.",
  },
  {
    icon: Wand2,
    title: "Scegli le varianti",
    text: "3, 5 o 10 versioni con parametri salvati e riproducibili. Guardi l'anteprima e scegli le didascalie.",
  },
  {
    icon: ShieldCheck,
    title: "Confermi una volta",
    text: "Vedi slot e didascalie, dai una sola conferma. Gli invii rispettano 1 all'ora e 10 ogni 24 ore.",
  },
];

const faqPreview = [
  {
    question: "Cos'è un Reel di prova?",
    answer: (
      <p>
        È un Reel che Instagram mostra solo a chi non ti segue. Serve a testare un gancio o un formato senza toccare i
        follower. Un Reel di prova non diventa un Reel per i follower in modo automatico.
      </p>
    ),
  },
  {
    question: "Posso scaricare le varianti?",
    answer: <p>Sì. Ogni variante pronta si scarica in MP4 dalla pagina del lotto.</p>,
  },
  {
    question: "Quanto costa?",
    answer: (
      <p>
        Solo abbonamento mensile, da {PLANS[0].priceEur} € al mese. Nessun piano gratuito e nessuna prova gratuita:
        senza abbonamento attivo non si genera e non si pubblica.
      </p>
    ),
  },
  {
    question: "Pubblicate senza il mio ok?",
    answer: (
      <p>No. Prima degli invii vedi varianti, slot e didascalie e dai una conferma esplicita. Senza quella conferma non parte nulla.</p>
    ),
  },
];

export function LandingPage() {
  const [video, setVideo] = useState<SelectedVideo | null>(null);
  const [variantCount, setVariantCount] = useState<3 | 5 | 10>(10);
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const start = () => {
    if (!video) {
      toast.push({ title: "Prima scegli un video", description: "Trascina un file MP4 o MOV.", tone: "info" });
      document.getElementById("carica")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setPendingVideo(video.file, video.meta);
    if (user) navigate("/app/lotti/nuovo");
    else navigate("/registrati?next=upload");
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="mesh absolute inset-0 -z-10" aria-hidden="true" />
        <div className="grid-lines absolute inset-0 -z-10" aria-hidden="true" />
        <div className="container-page relative grid gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-medium text-muted backdrop-blur">
              <EyeOff className="h-3.5 w-3.5" /> Reel di prova · visibili solo a chi non ti segue
            </p>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.05] sm:text-5xl lg:text-6xl">
              Un video girato.
              <br />
              <span className="bg-gradient-to-r from-brand to-fg bg-clip-text text-transparent">10 Reel da testare.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Carichi un video già girato. {appName} prepara fino a 10 varianti con zoom, colore, ritmo e taglio diversi,
              poi le mette in coda su Instagram come Reel di prova. Una all'ora, con una sola conferma.
            </p>

            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              <li className="inline-flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-brand" /> ~2 minuti per 10 varianti</li>
              <li className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-brand" /> max 1 invio all'ora</li>
              <li className="inline-flex items-center gap-1.5"><Download className="h-4 w-4 text-brand" /> download sempre disponibile</li>
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={start} className={buttonClasses("accent", "lg")}>
                Genera i miei 10 Reel <ArrowRight className="h-4 w-4" />
              </button>
              <Link to="/prezzi" className={buttonClasses("outline", "lg")}>
                Vedi i prezzi
              </Link>
            </div>
            <p className="mt-3 text-xs text-muted">
              Nessun piano gratuito. L'abbonamento parte solo dopo la conferma del pagamento.
            </p>
          </div>

          <div id="carica" className="animate-fade-up">
            <Card className="rounded-3xl p-5 shadow-lift sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Il tuo video, pronto per il test</h2>
                  <p className="mt-1 text-xs text-muted">Il file resta sul dispositivo finché non accedi.</p>
                </div>
                <span className="whitespace-nowrap rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-fg">
                  passo 1 di 3
                </span>
              </div>

              <div className="mt-4">
                <VideoDropzone value={video} onChange={setVideo} />
              </div>

              <div className="mt-5 space-y-2">
                <p className="text-xs font-medium text-muted">Quante varianti vuoi?</p>
                <div className="flex gap-2" role="group" aria-label="Numero di varianti">
                  {[3, 5, 10].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setVariantCount(count as 3 | 5 | 10)}
                      aria-pressed={variantCount === count}
                      className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                        variantCount === count
                          ? "border-brand bg-brand-soft text-fg"
                          : "border-line bg-surface text-muted hover:text-fg"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-muted">
                  Il selettore rapido arriva a 20, ma in questa versione il massimo per lotto è {LIMITS.maxVariantsPerBatch}.
                  Il piano decide quante varianti al mese puoi generare.
                </p>
              </div>

              <Button className="mt-5 w-full" variant="primary" size="lg" onClick={start}>
                Genera i miei {variantCount} Reel
              </Button>
              <p className="mt-2 text-center text-[11px] text-muted">
                Dopo l'accesso vedi prezzi e attivi il piano. Poi riprendi con lo stesso file.
              </p>

              <div className="mt-5 rounded-xl border border-line bg-elevated p-3">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>Esempio di avanzamento</span>
                  <span>6/10</span>
                </div>
                <div className="mt-2">
                  <Progress value={60} label="Esempio di avanzamento della generazione" />
                </div>
                <p className="mt-2 text-[11px] text-muted">Le versioni si vedono una alla volta, in griglia, con anteprima.</p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-surface">
        <div className="container-page grid gap-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs font-medium text-muted">Instagram</p>
            <p className="mt-1 text-sm font-semibold">10 Reel di prova in coda</p>
            <p className="mt-1 text-xs text-muted">Solo non-follower. Nessuna conversione automatica.</p>
          </div>
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs font-medium text-muted">TikTok · YouTube Shorts · Facebook</p>
            <p className="mt-1 text-sm font-semibold">L'originale resta tuo</p>
            <p className="mt-1 text-xs text-muted">Lo pubblichi tu, dove vuoi, quando vuoi.</p>
          </div>
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs font-medium text-muted">Cadenze</p>
            <p className="mt-1 text-sm font-semibold">1 all'ora · 10 in 24 h</p>
            <p className="mt-1 text-xs text-muted">Slot proposti e modificabili dentro questi limiti.</p>
          </div>
          <div className="rounded-xl border border-line bg-bg p-4">
            <p className="text-xs font-medium text-muted">Trasparenza</p>
            <p className="mt-1 text-sm font-semibold">Nessuna promessa di copertura</p>
            <p className="mt-1 text-xs text-muted">I risultati dipendono dal contenuto e da Instagram.</p>
          </div>
        </div>
      </section>

      <section className="container-page py-16 lg:py-24">
        <div className="max-w-2xl">
          <p className="eyebrow">Varianti</p>
          <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">10 versioni, abbastanza diverse per Instagram</h2>
          <p className="mt-3 text-sm text-muted sm:text-base">
            Ogni variante ha parametri deterministici e salvati: zoom, rotazione minima, colore, velocità, taglio
            iniziale e codifica. Puoi rivederli e rigenerare lo stesso risultato. I livelli Leggero, Medio e Forte
            cambiano l'ampiezza delle differenze.
          </p>
        </div>
        <div className="mt-8">
          <DemoVariantsGrid />
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/registrati?next=upload" className={buttonClasses("primary", "md")}>
            Prova con un tuo video
          </Link>
          <Link to="/faq" className={buttonClasses("outline", "md")}>
            Come funziona la pubblicazione
          </Link>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="container-page py-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="eyebrow">Come funziona</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Tre passi, una conferma</h2>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <Card key={step.title} className="p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-semibold text-muted">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm text-muted">{step.text}</p>
                </Card>
              );
            })}
          </div>
          <div className="mt-8 grid gap-4 rounded-2xl border border-line bg-bg p-6 sm:grid-cols-3">
            <div>
              <p className="text-2xl font-semibold">{LIMITS.maxVariantsPerBatch} max</p>
              <p className="mt-1 text-xs text-muted">varianti per lotto in questa versione (selettore 3/5/10/20)</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">~2 min</p>
              <p className="mt-1 text-xs text-muted">per generare 10 varianti con un video da 30 secondi</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">10 / 24 h</p>
              <p className="mt-1 text-xs text-muted">limite di invii per account, con massimo 1 all'ora</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-16 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <p className="eyebrow">Regole del prodotto</p>
            <h2 className="mt-2 text-3xl font-semibold">Cosa non facciamo</h2>
            <p className="mt-3 text-sm text-muted">
              Preferiamo essere chiari prima del pagamento. Queste regole sono nei Termini e non cambiano con il piano.
            </p>
            <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
              <p className="text-sm font-medium">Testimonianze</p>
              <p className="mt-1 text-xs text-muted">
                Qui non trovi recensioni inventate. Quando avremo testimonianze reali e verificabili, le pubblicheremo
                con nome, ruolo e autorizzazione. Fino a quel momento lo spazio resta vuoto.
              </p>
            </div>
          </div>
          <ul className="space-y-3">
            {PRODUCT_RULES.map((rule) => (
              <li key={rule} className="flex gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-fg">
                  ✓
                </span>
                <span className="text-muted">{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="container-page py-16 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Domande frequenti</p>
              <h2 className="mt-2 text-3xl font-semibold">Le risposte brevi</h2>
            </div>
            <Link to="/faq" className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
              Tutte le domande →
            </Link>
          </div>
          <div className="mt-6">
            <FaqList items={faqPreview} />
          </div>
        </div>
      </section>

      <section className="container-page py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Prezzi</p>
            <h2 className="mt-2 text-3xl font-semibold">Un piano, zero sorprese</h2>
            <p className="mt-2 text-sm text-muted">Quota varianti mensile, azzerata al rinnovo. Nessun piano gratuito.</p>
          </div>
          <Link to="/prezzi" className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            Confronta i piani →
          </Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => (
            <Card key={plan.id} className={`p-6 ${plan.highlight ? "ring-2 ring-brand" : ""}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">{plan.name}</h3>
                {plan.highlight ? <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-brand-fg">Consigliato</span> : null}
              </div>
              <p className="mt-3 text-3xl font-semibold">
                {plan.priceEur} €<span className="text-sm font-normal text-muted">/mese</span>
              </p>
              <p className="mt-1 text-xs text-muted">{formatCompactNumber(plan.variantsLimit)} varianti al mese</p>
              <ul className="mt-4 space-y-1.5 text-sm text-muted">
                {plan.features.map((feature) => (
                  <li key={feature}>· {feature}</li>
                ))}
              </ul>
              <Link to={`/prezzi?plan=${plan.id}`} className={buttonClasses(plan.highlight ? "primary" : "outline", "md", "mt-5 w-full")}>
                Scegli {plan.name}
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-fg text-bg">
        <div className="container-page flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-semibold sm:text-3xl">Hai già il video. Manca il test.</h2>
            <p className="mt-2 max-w-lg text-sm opacity-70">
              Carica il girato, guarda le varianti, conferma gli slot. Il resto lo fa la coda di pubblicazione.
            </p>
          </div>
          <Link
            to={user ? "/app/lotti/nuovo" : "/registrati?next=upload"}
            className={buttonClasses("accent", "lg")}
          >
            Inizia ora <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

export function planLabel(planId: string): string {
  return planById(planId)?.name ?? "Nessun piano";
}
