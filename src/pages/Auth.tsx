import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useApp, useAuth, useToast } from '../state/AppProvider';
import { Button, ButtonLink, Card, Field, Input, Logo, Notice } from '../components/ui';
import { useSeo } from '../lib/seo';

function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" aria-label="MonMenu, accueil" className="inline-flex min-h-11 items-center"><Logo /></Link>
          <Link to="/app" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Retour à l’application
          </Link>
        </div>
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </Card>
      </div>
    </div>
  );
}

/** Renvoi du lien de confirmation, avec une pause d'une minute entre deux envois. */
function ResendConfirmation({ email }: { email: string }) {
  const { resendConfirmation } = useAuth();
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const resend = async () => {
    if (!email.trim()) return setError('Indiquez d’abord votre adresse e-mail.');
    setState('busy'); setError(null);
    try {
      await resendConfirmation(email.trim());
      setState('sent');
      toast('Nouveau lien envoyé. Pensez à regarder dans les courriers indésirables.', 'success');
      window.setTimeout(() => setState('idle'), 60_000);
    } catch (err) {
      setError((err as Error).message);
      setState('idle');
    }
  };
  return (
    <div className="space-y-2">
      <Button type="button" variant="secondary" className="w-full" disabled={state !== 'idle'} onClick={resend}>
        {state === 'busy' ? 'Envoi…' : state === 'sent' ? 'Lien renvoyé' : 'Renvoyer le lien de confirmation'}
      </Button>
      {error && <p role="alert" className="text-sm font-semibold text-terra-700">{error}</p>}
    </div>
  );
}

function LocalModeNotice() {
  const { prefs } = useApp();
  return (
    <div className="space-y-4">
      <Notice title="Comptes bientôt disponibles">
        Cette version fonctionne sans serveur : la création de compte s’activera dès que la base de données (Supabase) sera configurée.
        En attendant, toutes vos données (préférences, menus, favoris, liste de courses) sont enregistrées sur cet appareil.
      </Notice>
      <ButtonLink to={prefs.onboarded ? '/app' : '/demarrer'} className="w-full">Continuer sans compte</ButtonLink>
    </div>
  );
}

export function Login() {
  useSeo({ title: 'Se connecter', description: 'Connectez-vous à MonMenu pour retrouver vos menus, vos favoris et votre liste de courses sur tous vos appareils.', noindex: true });
  const { configured, signIn } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const back = params.get('retour') ?? '/app';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await signIn(email.trim(), password);
      nav(back.startsWith('/') ? back : '/app');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <AuthLayout title="Connexion" subtitle="Retrouvez vos menus et listes sur tous vos appareils.">
      {!configured ? <LocalModeNotice /> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Adresse e-mail" htmlFor="login-email">
            <Input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Mot de passe" htmlFor="login-password">
            <Input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p role="alert" className="text-sm font-semibold text-terra-700">{error}</p>}
          {error && /confirmez/i.test(error) && <ResendConfirmation email={email} />}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <Link to="/mot-de-passe" className="font-semibold text-olive-700 underline underline-offset-2">Mot de passe oublié ?</Link>
            <Link to={`/inscription${params.get('retour') ? `?retour=${encodeURIComponent(back)}` : ''}`} className="font-semibold text-olive-700 underline underline-offset-2">Créer un compte</Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

export function Signup() {
  useSeo({ title: 'Créer un compte', description: 'Créez votre compte MonMenu pour enregistrer vos menus et votre liste de courses.', noindex: true });
  const { configured, signUp } = useAuth();
  const app = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (!terms || !privacy) return setError('Veuillez accepter les conditions d’utilisation et la politique de confidentialité.');
    setBusy(true); setError(null);
    try {
      const { needsConfirmation } = await signUp(email.trim(), password, { country: app.prefs.country, language: app.prefs.language, marketing });
      const now = new Date().toISOString();
      app.update({ consents: { termsAt: now, privacyAt: now } });
      if (needsConfirmation) setSent(true);
      else nav(params.get('retour') ?? '/app');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <AuthLayout title="Vérifiez votre boîte e-mail">
        <div className="space-y-4 text-center">
          <MailCheck className="mx-auto h-12 w-12 text-olive-500" />
          <p className="text-ink-700">Un lien de confirmation a été envoyé à <strong>{email}</strong>. Ouvrez-le pour activer votre compte.</p>
          <p className="text-sm text-ink-500">Rien reçu après quelques minutes ? Regardez dans les courriers indésirables, ou demandez un nouveau lien.</p>
          <ResendConfirmation email={email} />
          <p className="text-sm text-ink-500">À votre première connexion, MonMenu vous proposera de garder sur votre compte les menus et préférences de cet appareil.</p>
          <ButtonLink to="/connexion" className="w-full">Aller à la connexion</ButtonLink>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Créer mon compte" subtitle="Gratuit. Vos menus, favoris et listes sont sauvegardés et synchronisés.">
      {!configured ? <LocalModeNotice /> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Adresse e-mail" htmlFor="su-email">
            <Input id="su-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Mot de passe" hint="8 caractères minimum" htmlFor="su-password">
            <Input id="su-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <div className="space-y-3 rounded-2xl bg-cream p-4 text-sm">
            <Check checked={terms} onChange={setTerms}>
              J’accepte les <Link to="/legal/conditions" target="_blank" className="font-semibold text-olive-600 underline">conditions d’utilisation</Link> <span className="text-terra-700">*</span>
            </Check>
            <Check checked={privacy} onChange={setPrivacy}>
              J’ai lu la <Link to="/legal/confidentialite" target="_blank" className="font-semibold text-olive-600 underline">politique de confidentialité</Link> <span className="text-terra-700">*</span>
            </Check>
            <Check checked={marketing} onChange={setMarketing}>
              J’accepte de recevoir des nouveautés de MonMenu par e-mail (facultatif, révocable à tout moment).
            </Check>
          </div>
          {error && <p role="alert" className="text-sm font-semibold text-terra-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Création…' : 'Créer mon compte'}</Button>
          <p className="text-center text-sm">
            Déjà inscrit ? <Link to="/connexion" className="font-semibold text-olive-700 underline underline-offset-2">Se connecter</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-olive-500" />
      <span>{children}</span>
    </label>
  );
}

export function PasswordReset() {
  useSeo({ title: 'Mot de passe', description: 'Réinitialisez le mot de passe de votre compte MonMenu.', noindex: true });
  const { configured, resetPassword, recovery, updatePassword } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!configured) return <AuthLayout title="Mot de passe oublié"><LocalModeNotice /></AuthLayout>;

  if (recovery) {
    const submit = async (e: FormEvent) => {
      e.preventDefault();
      if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
      setBusy(true); setError(null);
      try { await updatePassword(password); toast('Mot de passe modifié.', 'success'); nav('/app'); }
      catch (err) { setError((err as Error).message); }
      finally { setBusy(false); }
    };
    return (
      <AuthLayout title="Nouveau mot de passe">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nouveau mot de passe" hint="8 caractères minimum" htmlFor="new-pw">
            <Input id="new-pw" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p role="alert" className="text-sm font-semibold text-terra-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>Enregistrer</Button>
        </form>
      </AuthLayout>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await resetPassword(email.trim()); setSent(true); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <AuthLayout title="Mot de passe oublié" subtitle="Recevez un lien pour choisir un nouveau mot de passe.">
      {sent ? (
        <p className="text-ink-700">Si un compte existe pour <strong>{email}</strong>, un e-mail vient d’être envoyé. Pensez à vérifier vos courriers indésirables.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Adresse e-mail" htmlFor="reset-email">
            <Input id="reset-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <p role="alert" className="text-sm font-semibold text-terra-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>Envoyer le lien</Button>
          <Link to="/connexion" className="block text-center text-sm font-semibold text-olive-700 underline underline-offset-2">Retour à la connexion</Link>
        </form>
      )}
    </AuthLayout>
  );
}
