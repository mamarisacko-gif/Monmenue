import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, Copy, Loader2, Lock, ShieldCheck, Smartphone, CreditCard, HandCoins } from 'lucide-react';
import { useApp, useAuth, useContent, useToast } from '../state/AppProvider';
import { callFunction, isSupabaseConfigured, supabase } from '../lib/supabase';
import { orderRef } from '../lib/commerce';
import { Badge, Button, Field, Input, Notice, Sheet, btn } from './ui';

export interface CheckoutProduct {
  kind: 'guide' | 'subscription';
  productId: string;
  /** Nom affiché : « Premium », « 30 jours de menus africains »… */
  name: string;
  /** Prix affiché (déjà formaté). Le montant réellement facturé est relu par le serveur. */
  priceLabel: string;
}

interface Method { id: string; label: string; testMode: boolean }

const METHOD_ICON: Record<string, typeof CreditCard> = { cinetpay: Smartphone, stripe: CreditCard, manual: HandCoins };
const METHOD_HELP: Record<string, string> = {
  cinetpay: 'Orange Money, Moov, Wave, MTN selon votre pays, ou carte bancaire. Vous êtes redirigé vers la page sécurisée de CinetPay.',
  stripe: 'Carte bancaire. Vous êtes redirigé vers la page sécurisée de Stripe.',
  manual: 'Vous envoyez le montant vous-même, puis notre équipe vérifie la réception et active votre achat.',
};

/**
 * Feuille de paiement : choix du moyen réellement disponible, code promotionnel, puis redirection vers
 * le prestataire. Aucun montant n'est calculé ici, aucun succès n'est simulé.
 */
export function CheckoutSheet({ product, onClose }: { product: CheckoutProduct | null; onClose: () => void }) {
  const { session } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const app = useApp();
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const [promo, setPromo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [manualOrder, setManualOrder] = useState<string | null>(null);

  useEffect(() => {
    if (!product || !session || !isSupabaseConfigured) return;
    setMethods(null); setLoadError(null); setError(null); setManualOrder(null); setPromo('');
    callFunction<{ methods: Method[] }>('payment-options', {}).then((res) => {
      if (res.error) { setLoadError(res.error); return; }
      const list = res.data?.methods ?? [];
      setMethods(list);
      setMethod(list[0]?.id ?? null);
    });
  }, [product, session]);

  if (!product) return null;

  const pay = async () => {
    if (!method) return;
    setBusy(true); setError(null);
    const res = await callFunction<{ orderId: string; redirectUrl?: string; manual?: boolean; paid?: boolean }>('create-checkout', {
      kind: product.kind, productId: product.productId, method, promoCode: promo.trim() || undefined,
    });
    setBusy(false);
    if (res.error || !res.data) { setError({ message: res.error ?? 'Le paiement n’a pas pu démarrer. Réessayez dans un instant.', code: res.code }); return; }
    if (res.data.redirectUrl) { window.location.href = res.data.redirectUrl; return; }
    if (res.data.paid) {
      await app.refreshTier();
      toast('Code appliqué : votre achat est activé.', 'success');
      onClose();
      nav(`/app/achats/${res.data.orderId}`);
      return;
    }
    if (res.data.manual) setManualOrder(res.data.orderId);
  };

  return (
    <Sheet open onClose={onClose} title={manualOrder ? 'Paiement manuel' : `Payer : ${product.name}`}>
      {!session ? (
        <div className="space-y-4">
          <p className="text-ink-700">Connectez-vous pour acheter : votre achat sera rattaché à votre compte et disponible sur tous vos appareils.</p>
          <Link to={`/connexion?retour=${encodeURIComponent(location.pathname)}`} className={btn('primary', 'lg', 'w-full')}>Me connecter</Link>
          <Link to="/inscription" className={btn('secondary', 'lg', 'w-full')}>Créer mon compte</Link>
        </div>
      ) : manualOrder ? (
        <ManualPaymentStep orderId={manualOrder} priceLabel={product.priceLabel} onDone={() => { onClose(); nav('/app/achats'); }} />
      ) : loadError ? (
        <Notice tone="warn" title="Moyens de paiement indisponibles">{loadError} Aucun débit n’a été effectué.</Notice>
      ) : methods === null ? (
        <p className="flex items-center gap-2 text-ink-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Recherche des moyens de paiement disponibles…</p>
      ) : methods.length === 0 ? (
        <div className="space-y-4">
          <Notice title="Le paiement n’est pas encore ouvert">
            Le paiement en ligne n’est pas encore disponible pour votre pays. Aucun débit n’a été effectué.
            Écrivez-nous si vous souhaitez être prévenu de l’ouverture.
          </Notice>
          <Link to="/contact" className={btn('secondary', 'md', 'w-full')}>Nous écrire</Link>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-baseline justify-between gap-3 rounded-panel bg-sand p-4">
            <span className="font-semibold">{product.name}</span>
            <span className="tnum text-xl font-extrabold">{product.priceLabel}</span>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink-700">Moyen de paiement</legend>
            <div className="space-y-2">
              {methods.map((m) => {
                const Icon = METHOD_ICON[m.id] ?? CreditCard;
                const selected = method === m.id;
                return (
                  <label key={m.id} className={`press flex cursor-pointer gap-3 rounded-panel p-4 ring-1 transition-colors ${selected ? 'bg-olive-50 ring-2 ring-olive-500' : 'bg-white ring-ink/10'}`}>
                    <input type="radio" name="pay-method" value={m.id} checked={selected} onChange={() => setMethod(m.id)} className="sr-only" />
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-olive-700" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {m.label}
                        {m.testMode && <Badge tone="warn">Mode test : aucun argent réel</Badge>}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-500">{METHOD_HELP[m.id]}</span>
                    </span>
                    {selected && <Check className="h-5 w-5 shrink-0 text-olive-600" aria-hidden />}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <Field label="Code promotionnel (facultatif)" htmlFor="pay-promo">
            <Input id="pay-promo" value={promo} autoCapitalize="characters" autoComplete="off" maxLength={30}
              onChange={(e) => setPromo(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} />
          </Field>
          {error && (
            <Notice tone="warn">
              {error.message}
              {error.code === 'ALREADY_OWNED' && <> <Link to="/app/achats" className="font-semibold underline">Voir mes achats</Link></>}
            </Notice>
          )}
          <Button size="lg" variant="accent" className="w-full" onClick={pay} disabled={busy || !method}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
            {method === 'manual' ? 'Obtenir les consignes de paiement' : `Payer ${product.priceLabel}`}
          </Button>
          <p className="flex items-start gap-2 text-xs text-ink-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Le montant est recalculé par notre serveur. Votre achat n’est activé qu’après confirmation du paiement ; vos coordonnées bancaires ne passent jamais par MonMenu.
          </p>
        </div>
      )}
    </Sheet>
  );
}

/** Consignes du paiement manuel, puis saisie de la référence de transaction reçue par SMS. */
export function ManualPaymentStep({ orderId, priceLabel, onDone }: { orderId: string; priceLabel: string; onDone?: () => void }) {
  const { settings } = useContent();
  const toast = useToast();
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const code = orderRef(orderId);

  const submit = async () => {
    if (!supabase) return;
    setBusy(true); setError(null);
    const { error: e } = await supabase.rpc('set_order_customer_reference', { p_order: orderId, p_reference: ref });
    setBusy(false);
    if (e) { setError(e.message); return; }
    toast('Référence envoyée. Notre équipe vérifie le paiement.', 'success');
    onDone?.();
  };

  return (
    <div className="space-y-5">
      <ol className="space-y-4">
        <li>
          <p className="font-semibold">1. Envoyez {priceLabel}</p>
          <p className="mt-1 whitespace-pre-line rounded-panel bg-sand p-4 text-ink-700">{settings.manualPayment?.instructions || 'Consignes non renseignées : contactez-nous.'}</p>
        </li>
        <li>
          <p className="font-semibold">2. Indiquez cette référence dans le motif du transfert</p>
          <div className="mt-1 flex items-center gap-2">
            <code className="tnum rounded-lg bg-white px-3 py-2 text-lg font-bold tracking-wide ring-1 ring-ink/10">{code}</code>
            <Button variant="ghost" size="sm" onClick={() => { void navigator.clipboard?.writeText(code); toast('Référence copiée.'); }}>
              <Copy className="h-4 w-4" aria-hidden /> Copier
            </Button>
          </div>
        </li>
        <li>
          <p className="font-semibold">3. Recopiez la référence de la transaction reçue par SMS</p>
          <Field label="Référence de votre transaction" hint="Elle permet à notre équipe de retrouver votre paiement." htmlFor="pay-ref">
            <Input id="pay-ref" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={80} autoComplete="off" autoCapitalize="characters" />
          </Field>
        </li>
      </ol>
      {error && <Notice tone="warn">{error}</Notice>}
      <Button size="lg" className="w-full" onClick={submit} disabled={busy || ref.trim().length < 4}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Envoyer la référence
      </Button>
      <p className="text-sm text-ink-500">
        Votre achat est activé dès que notre équipe a vérifié la réception du paiement. Vous suivez son état dans « Mes achats ».
      </p>
    </div>
  );
}
