import { useState } from 'react';
import { Check } from 'lucide-react';
import { useApp, useAuth, useContent } from '../state/AppProvider';
import { isSupabaseConfigured } from '../lib/supabase';
import { CheckoutSheet, type CheckoutProduct } from '../components/Checkout';
import { SubscriptionCard } from './Purchases';
import { formatMoney } from '../lib/money';
import { Badge, Button, Notice, PageHeader } from '../components/ui';
import type { PlanOffer } from '../lib/types';
import { useSeo } from '../lib/seo';

export default function Offers() {
  useSeo({ title: 'Offres', description: 'Ce que comprennent les offres Gratuite, Premium et Famille de MonMenu, en FCFA et en euros.' });
  const { offers } = useContent();
  const app = useApp();
  const { session } = useAuth();
  const [checkout, setCheckout] = useState<CheckoutProduct | null>(null);

  const price = (o: PlanOffer) => {
    if (o.id === 'free') return app.zone === 'europe' ? '0 €' : '0 FCFA';
    if (app.zone === 'europe') return o.priceEur === null || o.priceEur <= 0 ? null : formatMoney(o.priceEur, 'EUR');
    if (o.priceFcfa <= 0) return null;
    // Le franc CFA d'Afrique de l'Ouest (XOF) et celui d'Afrique centrale (XAF) ont la même valeur : même tarif.
    return formatMoney(o.priceFcfa, app.currency === 'XAF' ? 'XAF' : 'XOF');
  };

  return (
    <div>
      <PageHeader title="Offres" subtitle="30 jours à la fois, sans prélèvement automatique ni engagement : vous payez quand vous voulez continuer." />
      {app.previewUnlock && (
        <Notice tone="warn" className="mb-6" title="Version pilote">
          Pendant la phase de test, toutes les fonctions Premium et Famille sont ouvertes à tous. Les achats restent possibles
          et vos 30 jours ne commencent qu’à la confirmation du paiement.
        </Notice>
      )}
      {session && app.subscription && <div className="mb-6"><SubscriptionCard /></div>}
      {app.zone === 'other' && (
        <Notice className="mb-6">Les tarifs de votre pays ne sont pas encore définis. Les prix ci-dessous sont ceux de la zone FCFA, à titre indicatif.</Notice>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        {offers.map((o) => {
          const current = app.tier === o.id;
          const p = price(o);
          return (
            <div key={o.id} className={`flex flex-col rounded-photo p-6 sm:p-7 ${o.id === 'premium' ? 'bg-olive-800 text-cream' : o.id === 'free' ? 'bg-white' : 'bg-sand'}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{o.name}</h2>
                {current && <Badge tone={o.id === 'premium' ? 'terra' : 'olive'}>Offre actuelle</Badge>}
              </div>
              <p className="tnum mt-3 text-4xl font-extrabold tracking-tight">{p ?? 'Bientôt'}</p>
              <p className={`text-sm ${o.id === 'premium' ? 'text-cream/80' : 'text-ink-500'}`}>{p === null ? 'Tarif Europe en cours de définition' : o.id === 'free' ? 'pour toujours' : 'par mois'}</p>
              <p className={`mt-4 ${o.id === 'premium' ? 'text-cream/90' : 'text-ink-700'}`}>{o.tagline}</p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {o.features.map((f) => (
                  <li key={f} className="flex gap-2"><Check className={`mt-0.5 h-5 w-5 shrink-0 ${o.id === 'premium' ? 'text-terra-300' : 'text-olive-500'}`} aria-hidden />{f}</li>
                ))}
              </ul>
              {o.id !== 'free' && (
                isSupabaseConfigured ? (
                  <Button size="lg" variant={o.id === 'premium' ? 'accent' : 'primary'} className="mt-6 w-full" disabled={p === null}
                    onClick={() => p && setCheckout({ kind: 'subscription', productId: o.id, name: `${o.name}, 30 jours`, priceLabel: p })}>
                    {!session ? 'Me connecter pour m’abonner' : current ? 'Ajouter 30 jours' : `Passer à ${o.name}`}
                  </Button>
                ) : (
                  <p className={`mt-6 rounded-panel p-3 text-sm ${o.id === 'premium' ? 'bg-white/10' : 'bg-cream'}`}>
                    L’abonnement en ligne ouvrira dès que le paiement (mobile money, carte) sera connecté. Aucun paiement n’est simulé.
                  </p>
                )
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-6 max-w-prose text-sm text-ink-500">
        Un abonnement n’est activé qu’après confirmation du paiement par le serveur de MonMenu. Si vous payez avant la fin de votre période,
        les 30 jours s’ajoutent à la suite. Les moyens de paiement proposés dépendent de votre pays.
      </p>
      <CheckoutSheet product={checkout} onClose={() => setCheckout(null)} />
    </div>
  );
}
