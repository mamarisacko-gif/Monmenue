import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Mail, MapPin, MessageCircle, Send, CheckCircle2 } from 'lucide-react';
import { Button, Card, Field, Input, Logo, Notice, Select, Textarea } from '../components/ui';
import { SiteFooter } from './Landing';
import { useContent } from '../state/AppProvider';
import { isSupabaseConfigured } from '../lib/supabase';
import { useSeo } from '../lib/seo';
import { isEmail, isWhatsappNumber, resolveContact, SUPPORT_LIMITS, SUPPORT_TOPICS, whatsappUrl, type SupportTopic } from '../lib/contact';

const joinFr = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ou ${l[l.length - 1]}`);

export default function Contact() {
  const { settings, repo } = useContent();
  const contact = resolveContact(settings.contact);
  useSeo({
    title: 'Nous contacter',
    description: `Écrire à l’équipe MonMenu${contact.whatsapp ? ' sur WhatsApp,' : ''}${contact.email ? ' par e-mail' : ''} ou avec le formulaire. MonMenu est basé à ${contact.city}, ${contact.country}.`,
  });

  const formAvailable = isSupabaseConfigured && repo.mode === 'supabase';
  const hasDirect = Boolean(contact.whatsapp || contact.email);
  const ways = [contact.whatsapp && 'sur WhatsApp', contact.email && 'par e-mail', formAvailable && 'avec le formulaire'].filter(Boolean) as string[];

  return (
    <div className="min-h-dvh bg-cream">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}>
        <Link to="/" aria-label="MonMenu, accueil" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <Link to="/" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Accueil</Link>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16">
        <h1 className="text-title font-extrabold text-olive-800">Nous contacter</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-700">
          Une question sur un menu, une recette, votre compte ou votre abonnement ?{' '}
          {ways.length ? `Écrivez-nous ${joinFr(ways)}.` : 'Les coordonnées de l’équipe seront affichées ici dès qu’elles auront été renseignées.'}
        </p>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
          <section aria-labelledby="canaux" className="space-y-3">
            <h2 id="canaux" className="sr-only">Coordonnées</h2>
            {contact.whatsapp && (
              <a href={whatsappUrl(contact.whatsapp, 'Bonjour MonMenu, ')} target="_blank" rel="noreferrer" className="press flex items-center gap-4 rounded-panel bg-white p-5 ring-1 ring-ink/[.06] hover:ring-olive-300">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-olive-100 text-olive-700"><MessageCircle className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block font-bold">WhatsApp</span>
                  <span className="tnum block text-ink-700">{contact.whatsapp}</span>
                </span>
              </a>
            )}
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="press flex items-center gap-4 rounded-panel bg-white p-5 ring-1 ring-ink/[.06] hover:ring-olive-300">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-olive-100 text-olive-700"><Mail className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block font-bold">E-mail</span>
                  <span className="block break-all text-ink-700">{contact.email}</span>
                </span>
              </a>
            )}
            <Card tone="sand" className="space-y-3 p-5">
              <p className="flex items-start gap-3 text-ink-700"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-olive-700" aria-hidden /> MonMenu est basé à {contact.city}, {contact.country}.</p>
              {contact.responseTime && <p className="flex items-start gap-3 text-ink-700"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-olive-700" aria-hidden /> {contact.responseTime}</p>}
            </Card>
            <p className="text-sm leading-relaxed text-ink-500">
              Pour une question de santé personnelle, adressez-vous à un professionnel de santé : MonMenu ne donne pas de conseil médical individuel.
            </p>
          </section>

          <section aria-labelledby="formulaire">
            <h2 id="formulaire" className="mb-4 text-2xl font-extrabold text-olive-800">Écrire un message</h2>
            {formAvailable ? (
              <ContactForm responseTime={contact.responseTime} />
            ) : (
              <Notice tone="info" title="Formulaire indisponible dans cette version">
                Cette version de démonstration n’est pas reliée au serveur : un message envoyé ici ne serait reçu par personne.
                {hasDirect ? ' Utilisez WhatsApp ou l’e-mail indiqués sur cette page.' : ' Les coordonnées seront affichées ici dès que l’équipe les aura renseignées.'}
              </Notice>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function ContactForm({ responseTime }: { responseTime: string }) {
  const { repo } = useContent();
  const [name, setName] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [topic, setTopic] = useState<SupportTopic>('question');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <Card className="p-6" >
        <p className="flex items-center gap-2 text-lg font-bold text-olive-800"><CheckCircle2 className="h-5 w-5" aria-hidden /> Message envoyé</p>
        <p className="mt-2 leading-relaxed text-ink-700">
          Merci. Nous vous répondrons à l’adresse ou au numéro indiqué{responseTime ? ` (${responseTime.replace(/\.$/, '')})` : ''}.
        </p>
      </Card>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (trap) { setSent(true); return; } // champ invisible rempli : robot, rien n'est envoyé
    if (!name.trim()) return setError('Indiquez votre nom ou votre prénom.');
    if (!isEmail(replyTo) && !isWhatsappNumber(replyTo)) return setError('Indiquez une adresse e-mail ou un numéro WhatsApp valide pour que nous puissions vous répondre.');
    if (message.trim().length < SUPPORT_LIMITS.messageMin) return setError(`Votre message est trop court (au moins ${SUPPORT_LIMITS.messageMin} caractères).`);
    if (!consent) return setError('Cochez la case pour accepter que vos coordonnées servent à vous répondre.');
    setBusy(true);
    try {
      await repo.sendSupportRequest({ name, replyTo, topic, message });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Le message n’a pas pu être envoyé.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-panel bg-white p-5 ring-1 ring-ink/[.06] sm:p-6">
      <Field label="Nom ou prénom" htmlFor="c-name">
        <Input id="c-name" autoComplete="name" maxLength={SUPPORT_LIMITS.name} value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Où vous répondre" htmlFor="c-reply" hint="Adresse e-mail ou numéro WhatsApp avec l’indicatif du pays (+223…).">
        <Input id="c-reply" autoComplete="email" inputMode="email" autoCapitalize="none" maxLength={SUPPORT_LIMITS.replyTo} value={replyTo} onChange={(e) => setReplyTo(e.target.value)} required />
      </Field>
      <Field label="Sujet" htmlFor="c-topic">
        <Select id="c-topic" value={topic} onChange={(e) => setTopic(e.target.value as SupportTopic)}>
          {Object.entries(SUPPORT_TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <Field label="Message" htmlFor="c-msg" hint={<span className="tnum">{message.length} / {SUPPORT_LIMITS.messageMax}</span>}>
        <Textarea id="c-msg" rows={6} maxLength={SUPPORT_LIMITS.messageMax} value={message} onChange={(e) => setMessage(e.target.value)} required />
      </Field>
      {/* Piège à robots : invisible et ignoré par les lecteurs d'écran. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
        <label htmlFor="c-site">Site web</label>
        <input id="c-site" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
      </div>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-ink-700">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-olive-500" />
        <span>
          J’accepte que MonMenu utilise ces informations uniquement pour répondre à ma demande.{' '}
          <Link to="/legal/confidentialite" className="font-semibold text-olive-700 underline underline-offset-2">Confidentialité</Link>
        </span>
      </label>
      {error && <p role="alert" className="rounded-field bg-terra-50 px-4 py-3 text-sm font-semibold text-terra-700">{error}</p>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={busy}>
        <Send className="h-4 w-4" aria-hidden /> {busy ? 'Envoi…' : 'Envoyer le message'}
      </Button>
    </form>
  );
}
