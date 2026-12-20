import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Trash2 } from 'lucide-react';
import { useApp, useContent } from '../state/AppProvider';
import { Button, ButtonLink, Card, EmptyState, Notice, PageHeader } from '../components/ui';
import { todayISO } from '../lib/util';
import type { NotificationTopic } from '../lib/types';
import { useSeo } from '../lib/seo';

const LOG_KEY = 'monmenu.notifLog.v1';

/**
 * Notifications DANS L'APPLICATION uniquement (aucun envoi externe).
 * Ne produit rien sans consentement explicite + canal « Dans l'application » activé + sujet activé.
 * Chaque sujet est émis au plus une fois par jour.
 */
export function useInAppNotifications() {
  const app = useApp();
  const { recipes } = useContent();
  const n = app.notifications;
  useEffect(() => {
    if (!n.consentGivenAt || !n.channels.in_app) return;
    const today = todayISO();
    let log: Partial<Record<NotificationTopic, string>> = {};
    try { log = JSON.parse(localStorage.getItem(LOG_KEY) ?? '{}'); } catch { /* journal illisible : on repart de zéro */ }
    const emit = (topic: NotificationTopic, title: string, body: string, link: string) => {
      if (!n.topics[topic] || log[topic] === today) return;
      log[topic] = today;
      app.pushInbox({ title, body, link });
    };
    const day = app.dailyPlan?.days.find((d) => d.date === today);
    if (day) {
      const names = Object.values(day.meals).map((i) => recipes.find((r) => r.id === i.recipeId)?.name).filter(Boolean);
      if (names.length) emit('daily_menu', 'Votre menu du jour est prêt', names.join(', '), '/app');
    }
    const lastPlanDay = app.currentPlan?.days.at(-1)?.date;
    if (!lastPlanDay || lastPlanDay < today) {
      emit('weekly_plan', 'Préparez votre semaine', 'Générez votre menu de la semaine en quelques secondes.', '/app/menus');
    }
    const remaining = app.shoppingList?.items.filter((i) => !i.checked).length ?? 0;
    if (remaining > 0) emit('shopping', 'Liste de courses', `${remaining} article${remaining > 1 ? 's' : ''} restent à acheter.`, '/app/courses');
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.consentGivenAt, n.channels.in_app, n.topics, app.dailyPlan?.id, app.currentPlan?.id, recipes.length]);
}

export default function Notifications() {
  useSeo({ title: 'Notifications', description: 'Vos rappels MonMenu.', noindex: true });
  const app = useApp();
  const items = app.inbox;
  const consent = Boolean(app.notifications.consentGivenAt && app.notifications.channels.in_app);
  const markAll = () => app.update((s) => ({ inbox: s.inbox.map((i) => ({ ...i, read: true })) }));
  const open = (id: string) => app.update((s) => ({ inbox: s.inbox.map((i) => (i.id === id ? { ...i, read: true } : i)) }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Notifications"
        actions={items.length > 0 && (
          <>
            <Button variant="secondary" size="sm" onClick={markAll}><Check className="h-4 w-4" /> Tout marquer comme lu</Button>
            <Button variant="ghost" size="sm" onClick={() => app.update({ inbox: [] })}><Trash2 className="h-4 w-4" /> Vider</Button>
          </>
        )}
      />
      {!consent && (
        <Notice title="Notifications désactivées">
          Vous ne recevez aucune notification. Pour en recevoir dans l’application, donnez votre consentement et choisissez vos sujets.{' '}
          <Link to="/app/compte#notifications" className="font-semibold underline">Gérer mes notifications</Link>
        </Notice>
      )}
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="Aucune notification" action={<ButtonLink to="/app/compte#notifications" variant="secondary">Paramètres</ButtonLink>}>
          Les rappels que vous avez choisis apparaîtront ici.
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.id}>
              <Card className={`p-4 ${i.read ? 'opacity-70' : ''}`}>
                <Link to={i.link ?? '/app'} onClick={() => open(i.id)} className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${i.read ? 'bg-ink/10' : 'bg-terra-500'}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{i.title}</span>
                    <span className="block text-sm text-ink-500">{i.body}</span>
                    <span className="mt-1 block text-xs text-ink-300">{new Date(i.createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </span>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
