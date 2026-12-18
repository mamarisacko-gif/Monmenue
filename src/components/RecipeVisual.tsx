import { memo } from 'react';
import type { Recipe } from '../lib/types';
import { rng } from '../lib/util';

/**
 * Illustration vectorielle générée à partir des ingrédients de la recette (vue de dessus).
 * Utilisée tant qu'aucune photographie validée n'a été déposée : légère (quelques Ko),
 * elle s'affiche instantanément même sur une connexion lente.
 */

const BG: Record<string, [string, string]> = {
  mali: ['#EADFC6', '#DCCBA6'],
  senegal: ['#DDE6D6', '#C6D4BB'],
  cote_ivoire: ['#F3DECB', '#E8C6A8'],
  afrique_centrale: ['#E1E8D2', '#C9D5B4'],
  maghreb: ['#F1DACB', '#E3BFA6'],
  europe: ['#E8E5DA', '#D6D1C1'],
};

const BASE: Record<string, string> = {
  riz: '#F7F2E6', riz_brise: '#F4EEDD', riz_arborio: '#F2E9D3', attieke: '#F2EAC9', fonio: '#EAD8A3', couscous_mil: '#D9BF8B',
  farine_mil: '#D3BD94', semoule_ble: '#EBD59B', spaghetti: '#EDCB78', pates_courtes: '#EDCB78', flocons_avoine: '#E5D4AF',
  placali: '#EEE6D2', plantain: '#E9B94F', pain: '#D7A15A', pomme_de_terre: '#EACB80', farine_ble: '#DDA157', pate_feuilletee: '#E3B56C',
};
const SAUCE: Record<string, string> = {
  pate_arachide: '#B2602C', arachides: '#A9602F', creme_noix_palme: '#B5431D', huile_palme: '#BC4A1F', tomate_concentree: '#BD3A25',
  tomates_pelees: '#C1412A', fakoye: '#3E5A2A', feuilles_manioc: '#3F5F2B', feuilles_ndole: '#4A6631', epinards: '#46672F',
  gombo: '#6C8838', gombo_sec: '#61793A', lait_caille: '#F8F4EB', lait: '#F6F0E2', oeuf: '#F1CB4B', champignons: '#B09474',
  lentilles: '#B5532F', fleurs_bissap: '#8C1C3A', gingembre: '#E5CC86', poivron: '#D3542E', creme: '#F4EDDC', bouillon_legumes: '#D9AC62',
};
const PROTEIN: Record<string, string> = {
  boeuf: '#7A3A22', boeuf_hache: '#6E3420', agneau: '#83452B', poulet: '#D49556', poisson: '#CDAE86', tilapia: '#B9946A',
  capitaine: '#C9A779', thon: '#A86C47', poisson_fume: '#8A5833', crevettes: '#E7825A', moules: '#2F2A35', lardons: '#C26B5B',
  oeuf: '#F7F1DE', feta: '#FBFAF3', haricots_rouges: '#7B2B24', niebe: '#E9D5B0', pois_chiches: '#E0C07D',
};
const VEG: Record<string, string> = {
  carotte: '#E4802E', chou: '#D1E1B6', aubergine: '#5B3F63', aubergine_africaine: '#DDE4B6', courgette: '#7EA25A', persil: '#4E7934',
  coriandre: '#55803A', fines_herbes: '#4E7934', oignon: '#EFE0E8', oignon_vert: '#6E9A44', piment: '#C6241A', olives: '#6D7A39',
  tomate: '#D3452E', concombre: '#9CBF79', avocat: '#9DB75A', petits_pois: '#8CB154', banane: '#F2D36E', fruits_rouges: '#A2273E',
  manioc: '#F1EBD8', patate_douce: '#E39A4A', navet: '#EEE6F0', potiron: '#E79A3C', haricots_verts: '#5E8C3A', citron: '#EED35A',
  citron_vert: '#9CC04A', citron_confit: '#E2BE4A', poivron: '#D3542E', raisins_secs: '#5D2F2A', menthe: '#5E9B4A', laitue: '#9CC46A',
  celeri: '#B7D08A', poireau: '#BFD59B', ananas: '#F0C64A', gombo: '#6C8838',
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function blob(cx: number, cy: number, r: number, rand: () => number, points = 9, jitter = 0.22): string {
  const pts = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (1 - jitter / 2 + rand() * jitter);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  let d = '';
  for (let i = 0; i < points; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % points];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    d += i === 0 ? `M${((pts[points - 1][0] + x1) / 2).toFixed(1)},${((pts[points - 1][1] + y1) / 2).toFixed(1)} ` : '';
    d += `Q${x1.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)} `;
  }
  return `${d}Z`;
}

const firstOf = (r: Recipe, table: Record<string, string>, skip: string[] = []) =>
  r.ingredients.find((i) => table[i.ingredientId] && !skip.includes(i.ingredientId))?.ingredientId;

function Plate({ recipe }: { recipe: Recipe }) {
  const rand = rng(hash(recipe.id));
  const id = `g${hash(recipe.id).toString(36)}`;
  const ids = recipe.ingredients.map((i) => i.ingredientId);
  const isDrink = recipe.category === 'boisson';
  const isBowl = recipe.category === 'soupe' || ((recipe.category === 'petit_dejeuner' || recipe.category === 'dessert') && ids.some((i) => ['lait', 'lait_caille', 'farine_mil', 'riz_brise', 'flocons_avoine', 'couscous_mil'].includes(i)));
  const baseId = firstOf(recipe, BASE);
  const sauceId = firstOf(recipe, SAUCE, isBowl ? [] : ['lait', 'creme']);
  const proteins = ids.filter((i) => PROTEIN[i]).slice(0, 2);
  const veg = [...new Set(ids.filter((i) => VEG[i] && i !== sauceId))].slice(0, 5);
  const [bg1, bg2] = BG[recipe.cuisine] ?? BG.europe;

  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" role="img" aria-label={`Illustration : ${recipe.name}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bg1} />
          <stop offset="1" stopColor={bg2} />
        </linearGradient>
        <radialGradient id={`${id}pl`} cx="0.45" cy="0.4" r="0.65">
          <stop offset="0" stopColor="#FFFEFB" />
          <stop offset="1" stopColor="#F1EADA" />
        </radialGradient>
        <radialGradient id={`${id}sh`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.7" stopColor="#23261F" stopOpacity="0.22" />
          <stop offset="1" stopColor="#23261F" stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}lin`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="200" height="200" fill={`url(#${id}bg)`} />
      <rect width="200" height="200" fill={`url(#${id}lin)`} />
      <ellipse cx="104" cy="108" rx="84" ry="84" fill={`url(#${id}sh)`} />

      {isDrink ? (
        <g>
          <circle cx="100" cy="100" r="62" fill="#FFFFFF" fillOpacity="0.55" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="3" />
          <circle cx="100" cy="100" r="54" fill={SAUCE[sauceId ?? ''] ?? VEG[ids.find((i) => VEG[i]) ?? ''] ?? '#E5CC86'} />
          <circle cx="100" cy="100" r="54" fill="#fff" fillOpacity="0.12" />
          {[0, 1, 2].map((k) => (
            <rect key={k} x={78 + k * 16 + rand() * 6} y={84 + rand() * 24} width="15" height="15" rx="3" fill="#ffffff" fillOpacity="0.45" transform={`rotate(${rand() * 40} 100 100)`} />
          ))}
          <path d="M70 62 Q100 46 130 62" stroke="#fff" strokeOpacity="0.7" strokeWidth="4" fill="none" strokeLinecap="round" />
          {veg.slice(0, 2).map((v, k) => (
            <circle key={v} cx={128 - k * 50} cy={128 - k * 6} r="9" fill={VEG[v]} stroke="#fff" strokeOpacity="0.5" />
          ))}
        </g>
      ) : (
        <g>
          <circle cx="100" cy="100" r="80" fill={`url(#${id}pl)`} />
          <circle cx="100" cy="100" r={isBowl ? 62 : 68} fill="none" stroke="#E8DFCB" strokeWidth={isBowl ? 6 : 2} />
          {isBowl ? (
            <g>
              <circle cx="100" cy="100" r="58" fill={SAUCE[sauceId ?? ''] ?? BASE[baseId ?? ''] ?? '#E9D9B5'} />
              {baseId && sauceId && <path d={blob(96, 102, 30, rand, 8, 0.3)} fill={BASE[baseId]} opacity="0.9" />}
              {Array.from({ length: 22 }).map((_, k) => (
                <circle key={k} cx={60 + rand() * 80} cy={60 + rand() * 80} r={1 + rand() * 1.6} fill="#fff" fillOpacity="0.35" />
              ))}
            </g>
          ) : (
            <g>
              {baseId && <path d={blob(84, 108, 40, rand, 10, 0.2)} fill={BASE[baseId]} />}
              {baseId && Array.from({ length: 26 }).map((_, k) => (
                <ellipse key={k} cx={58 + rand() * 50} cy={84 + rand() * 48} rx="2.2" ry="1.1" fill="#000" fillOpacity="0.05" transform={`rotate(${rand() * 180})`} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
              ))}
              {sauceId && <path d={blob(118, 92, 36, rand, 9, 0.28)} fill={SAUCE[sauceId]} />}
              {sauceId && <path d={blob(112, 86, 18, rand, 7, 0.4)} fill="#fff" fillOpacity="0.12" />}
            </g>
          )}
          {proteins.map((p, k) => {
            const cx = isBowl ? 90 + k * 22 : 112 + (k ? -26 : 8);
            const cy = isBowl ? 92 + k * 14 : 96 + (k ? 34 : -4);
            const r = p === 'crevettes' || p === 'lardons' || p === 'niebe' || p === 'pois_chiches' || p === 'haricots_rouges' ? 6 : 15;
            const count = r < 10 ? 5 : 1;
            return Array.from({ length: count }).map((_, j) => {
              const ox = count > 1 ? (rand() - 0.5) * 36 : 0;
              const oy = count > 1 ? (rand() - 0.5) * 30 : 0;
              return (
                <g key={`${p}${j}`}>
                  <path d={blob(cx + ox, cy + oy, r, rand, 7, 0.3)} fill={PROTEIN[p]} />
                  {(p.startsWith('poisson') || p === 'tilapia' || p === 'capitaine') && (
                    <path d={`M${cx - 9} ${cy - 3} l18 0 M${cx - 8} ${cy + 3} l16 0`} stroke="#5A3A20" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
                  )}
                  {p === 'oeuf' && <circle cx={cx + ox} cy={cy + oy} r={r * 0.45} fill="#F1B92E" />}
                  <path d={blob(cx + ox - r * 0.25, cy + oy - r * 0.3, r * 0.35, rand, 6, 0.3)} fill="#fff" fillOpacity="0.18" />
                </g>
              );
            });
          })}
          {veg.map((v, k) => {
            const n = v === 'persil' || v === 'coriandre' || v === 'fines_herbes' || v === 'piment' || v === 'petits_pois' || v === 'olives' ? 4 : 2;
            return Array.from({ length: n }).map((_, j) => {
              const a = rand() * Math.PI * 2;
              const d = 22 + rand() * 38;
              const cx = 100 + Math.cos(a) * d;
              const cy = 100 + Math.sin(a) * d;
              const small = n === 4;
              return v === 'oignon' ? (
                <circle key={`${v}${j}`} cx={cx} cy={cy} r="7" fill="none" stroke={VEG[v]} strokeWidth="2.6" />
              ) : (
                <ellipse key={`${v}${k}${j}`} cx={cx} cy={cy} rx={small ? 2.8 : 7} ry={small ? 2 : 5} fill={VEG[v]} transform={`rotate(${rand() * 180} ${cx} ${cy})`} />
              );
            });
          })}
        </g>
      )}
    </svg>
  );
}

export const RecipeVisual = memo(function RecipeVisual({ recipe, className = '' }: { recipe: Recipe; className?: string }) {
  if (recipe.photoUrl) {
    return <img src={recipe.photoUrl} alt={recipe.name} loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div className={`h-full w-full ${className}`}>
      <Plate recipe={recipe} />
    </div>
  );
});
