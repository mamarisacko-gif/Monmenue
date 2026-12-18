import type { MealPlan, Recipe } from './types';
import { SLOTS, SLOT_LABEL } from '../data/reference';
import { formatDay } from './util';

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Partage natif (Android, iPhone) ou copie dans le presse-papiers. */
export async function shareText(title: string, text: string): Promise<ShareResult> {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ title, text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function planToText(plan: MealPlan, recipes: Map<string, Recipe>): string {
  const lines = [`${plan.name} — MonMenu`, `Pour ${plan.householdSize} personne(s)`, ''];
  for (const d of plan.days) {
    lines.push(formatDay(d.date));
    for (const s of SLOTS) {
      const id = d.meals[s].recipeId;
      if (id) lines.push(`  • ${SLOT_LABEL[s]} : ${recipes.get(id)?.name ?? id}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}
