import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Loader2 } from 'lucide-react';
import { useApp, useAuth, useContent, useToast } from '../state/AppProvider';
import { callFunction, isSupabaseConfigured } from '../lib/supabase';
import { formatMoney } from '../lib/money';
import { Badge, Button, Notice, PageHeader } from '../components/ui';
import type { PlanOffer } from '../lib/types';

export default function Offers() {
  const { offers } = useContent();
  const app = useApp();
  const { session } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);

  const price = (o: PlanOffer) => {
    if (o.id === 'free') return app.zone === 'europe' ? '0 €' : '0 FCFA';
    if (app.zone === 'europe') return o.priceEur === null ? null : `${formatMoney(o.priceEur, 'EUR')} / mois`;
    return `${formatMoney(o.priceFcfa, app.currency === 'XAF' ? 'XAF' : 'XOF')} / mois`;
  };

  const subscribe = async (o: PlanOffer) => {
    if (!session) return nav('/connexion?retour=/app/offres');
    setBusy(o.id);
    const res = await callFunction<{ redirectUrl: string }>('create-checkout', { kind: 'subscription', productId: o.id });
    setBusy(null);
    if (res.data?.redirectUrl) window.location.href = res.data.redirectUrl;
    else toast(res.error ?? 'Paiement indisponible.', 'error');
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Abonnements" title="Choisissez votre offre" subtitle="Paiement mensuel, sans engagement. Votre abonnement couvre 30 jours à compter du paiement confirmé." />
      {app.previewUnlock && (
        <Notice tone="warn" className="mb-6" title="Aperçu de lancement">
          Toutes les fonctionnalités Premium et Famille sont actuellement débloquées à titre de démonstration. Ce réglage est géré par l’administrateur.
        </Notice>
      )}
      {app.zone === 'other' && (
        <Notice className="mb-6">Les tarifs de votre pays ne sont pas encore définis. Les prix ci-dessous sont ceux de la zone FCFA, à titre indicatif.</Notice>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {offers.map((o) => {
          const current = app.tier === o.id;
          const p = price(o);
          return (
            <div key={o.id} className={`flex flex-col rounded-3xl p-7 ${o.id === 'premium' ? 'bg-olive-500 text-white shadow-lift' : 'bg-white shadow-card'}`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold uppercase tracking-wider opacity-80">{o.name}</p>
                {current && <Badge tone={o.id === 'premium' ? 'terra' : 'olive'}>Offre actuelle</Badge>}
              </div>
              <p className="mt-2 text-3xl font-extrabold">{p ?? 'Bientôt'}</p>
              {p === null && <p className="text-sm opacity-80">Tarif Europe en cours de définition</p>}
              <p className={`mt-3 ${o.id === 'premium' ? 'text-white/90' : 'text-ink-500'}`}>{o.tagline}</p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {o.features.map((f) => (
                  <li key={f} className="flex gap-2"><Check className={`mt-0.5 h-5 w-5 shrink-0 ${o.id === 'premium' ? 'text-terra-100' : 'text-olive-500'}`} />{f}</li>
                ))}
              </ul>
              {o.id !== 'free' && !current && (
                isSupabaseConfigured ? (
                  <Button variant={o.id === 'premium' ? 'accent' : 'primary'} className="mt-6 w-full" disabled={busy !== null || p === null} onClick={() => subscribe(o)}>
                    {busy === o.id && <Loader2 className="h-4 w-4 animate-spin" />} {session ? `Passer à ${o.name}` : 'Se connecter pour s’abonner'}
                  </Button>
                ) : (
                  <p className={`mt-6 rounded-2xl p-3 text-sm ${o.id === 'premium' ? 'bg-white/15' : 'bg-cream'}`}>
                    Souscription disponible dès la configuration du paiement en ligne. Aucun paiement n’est simulé.
                  </p>
                )
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm text-ink-500">
        Les abonnements sont activés uniquement après confirmation du paiement par notre serveur. Moyens de paiement : selon le prestataire configuré (mobile money, carte bancaire).
      </p>
    </div>
  );
}
