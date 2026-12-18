import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Diet, HouseholdPreferences } from '../lib/types';
import { COUNTRIES, COUNTRY_MAP, CUISINES, DIET_LABEL, TIME_OPTIONS } from '../data/reference';
import { INGREDIENTS } from '../data/ingredients';
import { Chip, Field, Input, Select } from './ui';
import { formatMinutes, normalize } from '../lib/util';
import { currencySymbol } from '../lib/money';

type Section = 'location' | 'household' | 'cuisines' | 'budget' | 'time' | 'avoid' | 'diets';

export function PreferencesFields({
  value,
  onChange,
  sections,
}: {
  value: HouseholdPreferences;
  onChange: (p: Partial<HouseholdPreferences>) => void;
  sections: Section[];
}) {
  const currency = COUNTRY_MAP[value.country]?.currency;
  return (
    <div className="space-y-7">
      {sections.includes('location') && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Pays de résidence" htmlFor="pref-country">
            <Select id="pref-country" value={value.country} onChange={(e) => onChange({ country: e.target.value })}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field
            label="Langue"
            htmlFor="pref-lang"
            hint={value.language === 'en' ? 'L’interface anglaise est en préparation : l’application reste affichée en français pour le moment.' : undefined}
          >
            <Select id="pref-lang" value={value.language} onChange={(e) => onChange({ language: e.target.value as 'fr' | 'en' })}>
              <option value="fr">Français</option>
              <option value="en">English (en préparation)</option>
            </Select>
          </Field>
        </div>
      )}

      {sections.includes('household') && (
        <Field label="Nombre de personnes dans le foyer">
          <div className="flex items-center gap-4">
            <div className="flex items-center rounded-full bg-white ring-1 ring-ink/10">
              <button type="button" className="h-12 w-12 text-xl font-bold" aria-label="Retirer une personne" onClick={() => onChange({ householdSize: Math.max(1, value.householdSize - 1) })}>−</button>
              <span className="w-12 text-center text-lg font-extrabold" aria-live="polite">{value.householdSize}</span>
              <button type="button" className="h-12 w-12 text-xl font-bold" aria-label="Ajouter une personne" onClick={() => onChange({ householdSize: Math.min(30, value.householdSize + 1) })}>+</button>
            </div>
            <span className="text-sm text-ink-500">Les quantités des recettes et des courses s’adaptent automatiquement.</span>
          </div>
        </Field>
      )}

      {sections.includes('cuisines') && (
        <Field label="Cuisines préférées" hint="Choisissez-en plusieurs pour mélanger les cuisines. Aucune sélection = toutes les cuisines.">
          <div className="flex flex-wrap gap-2">
            {CUISINES.map((c) => (
              <Chip
                key={c.id}
                active={value.cuisines.includes(c.id)}
                onClick={() => onChange({ cuisines: value.cuisines.includes(c.id) ? value.cuisines.filter((x) => x !== c.id) : [...value.cuisines, c.id] })}
              >
                {c.label}
              </Chip>
            ))}
          </div>
        </Field>
      )}

      {sections.includes('budget') && (
        <Field
          label="Budget alimentaire par semaine (facultatif)"
          htmlFor="pref-budget"
          hint={
            currency
              ? 'Le coût n’est calculé qu’à partir des prix que vous saisissez dans « Mes prix ». Sans prix, MonMenu privilégie simplement les recettes économiques.'
              : 'La gestion du budget est disponible en FCFA et en euros. Votre pays utilise une autre devise : cette option sera proposée ultérieurement.'
          }
        >
          <div className="flex items-center gap-3">
            <Input
              id="pref-budget"
              type="number"
              inputMode="numeric"
              min={0}
              disabled={!currency}
              placeholder="Non renseigné"
              value={value.weeklyBudget ?? ''}
              onChange={(e) => onChange({ weeklyBudget: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) || null })}
              className="max-w-[220px]"
            />
            <span className="font-semibold text-ink-500">{currency ? currencySymbol(currency) : ''}</span>
          </div>
        </Field>
      )}

      {sections.includes('time') && (
        <Field label="Temps disponible pour cuisiner (par repas)">
          <div className="flex flex-wrap gap-2">
            {TIME_OPTIONS.map((t) => (
              <Chip key={t} active={value.maxMinutes === t} onClick={() => onChange({ maxMinutes: t })}>
                {t >= 180 ? 'Sans limite' : `≤ ${formatMinutes(t)}`}
              </Chip>
            ))}
          </div>
        </Field>
      )}

      {sections.includes('diets') && (
        <Field label="Préférences alimentaires">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(DIET_LABEL) as Diet[]).map((d) => (
              <Chip key={d} active={value.diets.includes(d)} onClick={() => onChange({ diets: value.diets.includes(d) ? value.diets.filter((x) => x !== d) : [...value.diets, d] })}>
                {DIET_LABEL[d]}
              </Chip>
            ))}
          </div>
        </Field>
      )}

      {sections.includes('avoid') && <AvoidPicker value={value.avoidIngredients} onChange={(avoidIngredients) => onChange({ avoidIngredients })} />}
    </div>
  );
}

export function AvoidPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    const n = normalize(q);
    if (!n) return [];
    return INGREDIENTS.filter((i) => !i.staple && !value.includes(i.id) && normalize(i.name).includes(n)).slice(0, 8);
  }, [q, value]);
  const byId = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i.name]));
  return (
    <Field label="Ingrédients à éviter" hint="Les recettes qui en contiennent ne seront pas proposées (ou l’ingrédient sera retiré s’il est facultatif).">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-ink-300" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : arachide, porc, crevettes…" className="pl-10" aria-label="Rechercher un ingrédient à éviter" />
        {matches.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-ink/10" role="listbox">
            {matches.map((m) => (
              <li key={m.id}>
                <button type="button" className="w-full px-4 py-2.5 text-left text-sm hover:bg-cream-100" onClick={() => { onChange([...value, m.id]); setQ(''); }}>
                  {m.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {value.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {value.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-terra-50 py-1 pl-3 pr-1 text-sm font-medium text-terra-700 ring-1 ring-terra-100">
              {byId[id] ?? id}
              <button type="button" onClick={() => onChange(value.filter((x) => x !== id))} className="rounded-full p-1 hover:bg-terra-100" aria-label={`Ne plus éviter ${byId[id] ?? id}`}>
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </Field>
  );
}
