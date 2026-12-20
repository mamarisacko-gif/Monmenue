import { useCallback, useEffect, useState } from 'react';
import { Check, Mail, MessageCircle, RotateCcw } from 'lucide-react';
import { useAuth, useContent } from '../../state/AppProvider';
import { can } from '../../lib/permissions';
import { Badge, Button, Card, Field, Input, Notice } from '../../components/ui';
import { ENV_CONTACT, isEmail, isWhatsappNumber, resolveContact, SUPPORT_TOPICS, whatsappUrl, type ContactSettings, type SupportRequest } from '../../lib/contact';
import { AdminSection, ReadOnlyNote, useAdminAction } from './kit';

/** Coordonnées publiques (page Contact, pied de page) et messages reçus par le formulaire. */
export function ContactAdmin() {
  const { settings, repo } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'messages', 'write');
  const run = useAdminAction();
  const [form, setForm] = useState<ContactSettings>(() => resolveContact(settings.contact));
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<SupportRequest[] | null>(null);

  const load = useCallback(() => { repo.listSupportRequests().then(setItems, () => setItems([])); }, [repo]);
  useEffect(load, [load]);

  const save = () => {
    setError(null);
    if (form.whatsapp && !isWhatsappNumber(form.whatsapp)) return setError('Numéro WhatsApp invalide : indiquez l’indicatif du pays, par exemple +223 70 00 00 00.');
    if (form.email && !isEmail(form.email)) return setError('Adresse e-mail invalide.');
    if (!form.city.trim() || !form.country.trim()) return setError('La ville et le pays sont obligatoires.');
    void run(() => repo.saveContact({ ...form, whatsapp: form.whatsapp.trim(), email: form.email.trim() }), 'Coordonnées enregistrées.');
  };
  const set = (k: keyof ContactSettings) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <AdminSection title="Contact et messages" subtitle="Ces coordonnées s’affichent sur la page Contact et en bas de chaque page publique. Un champ vide n’est pas affiché.">
      {!write && <ReadOnlyNote />}
      <Card className="mb-8 grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Numéro WhatsApp" htmlFor="ct-wa" hint="Format international : +223…">
          <Input id="ct-wa" inputMode="tel" value={form.whatsapp} onChange={set('whatsapp')} disabled={!write} />
        </Field>
        <Field label="E-mail de contact" htmlFor="ct-mail" hint={ENV_CONTACT.email ? `Valeur de la construction : ${ENV_CONTACT.email}` : undefined}>
          <Input id="ct-mail" type="email" autoCapitalize="none" value={form.email} onChange={set('email')} disabled={!write} />
        </Field>
        <Field label="Ville" htmlFor="ct-city"><Input id="ct-city" value={form.city} onChange={set('city')} disabled={!write} /></Field>
        <Field label="Pays" htmlFor="ct-country"><Input id="ct-country" value={form.country} onChange={set('country')} disabled={!write} /></Field>
        <div className="sm:col-span-2">
          <Field label="Délai de réponse ou horaires" htmlFor="ct-time" hint="Exemple : « Réponse sous 48 h, du lundi au vendredi. » Laissez vide pour ne rien promettre.">
            <Input id="ct-time" value={form.responseTime} onChange={set('responseTime')} disabled={!write} />
          </Field>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-terra-700 sm:col-span-2">{error}</p>}
        {write && <div className="sm:col-span-2"><Button onClick={save}>Enregistrer les coordonnées</Button></div>}
      </Card>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">Messages reçus</h3>
        <Button size="sm" variant="secondary" onClick={load}><RotateCcw className="h-4 w-4" aria-hidden /> Actualiser</Button>
      </div>
      {repo.mode === 'local' && <Notice className="mb-4">En version de démonstration, le formulaire de contact n’envoie rien : aucun message ne peut arriver ici.</Notice>}
      {items === null ? (
        <p className="text-sm text-ink-500" role="status">Chargement…</p>
      ) : !items.length ? (
        <p className="text-sm text-ink-500">Aucun message pour l’instant.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((m) => (
            <li key={m.id}>
              <Card className={`p-5 ${m.status === 'done' ? 'opacity-70' : ''}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={m.status === 'new' ? 'terra' : 'neutral'}>{m.status === 'new' ? 'Nouveau' : 'Traité'}</Badge>
                  <Badge>{SUPPORT_TOPICS[m.topic] ?? m.topic}</Badge>
                  <span className="tnum text-xs text-ink-500">{new Date(m.createdAt).toLocaleString('fr-FR')}</span>
                </div>
                <p className="mt-2 font-bold [overflow-wrap:anywhere]">{m.name}</p>
                <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink-700 [overflow-wrap:anywhere]">{m.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {isEmail(m.replyTo) ? (
                    <a className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sand px-4 text-sm font-semibold" href={`mailto:${m.replyTo}?subject=${encodeURIComponent('MonMenu : ' + (SUPPORT_TOPICS[m.topic] ?? 'votre message'))}`}><Mail className="h-4 w-4" aria-hidden /> Répondre à {m.replyTo}</a>
                  ) : (
                    <a className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sand px-4 text-sm font-semibold" href={whatsappUrl(m.replyTo)} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" aria-hidden /> Répondre sur WhatsApp ({m.replyTo})</a>
                  )}
                  {write && (
                    <Button size="sm" variant="ghost" onClick={() => void run(() => repo.setSupportRequestStatus(m.id, m.status === 'new' ? 'done' : 'new'), 'Statut mis à jour.', false).then(load)}>
                      <Check className="h-4 w-4" aria-hidden /> {m.status === 'new' ? 'Marquer comme traité' : 'Remettre en nouveau'}
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </AdminSection>
  );
}
