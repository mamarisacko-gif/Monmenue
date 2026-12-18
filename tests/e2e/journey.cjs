const { chromium, devices } = require('playwright');
const BASE = process.env.E2E_BASE ?? 'http://localhost:4173/';
const SHOTS = require('path').join(__dirname, 'screenshots'); require('fs').mkdirSync(SHOTS, { recursive: true });
const assert = (c, m) => { if (!c) throw new Error('ÉCHEC: ' + m); console.log('  ✓', m); };
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('monmenu.state.v1') || '{}'));

async function run(name, opts) {
  console.log('==', name);
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...opts, locale: 'fr-FR' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.setDefaultTimeout(8000);

  // 1. Landing → onboarding
  await p.goto(BASE);
  await p.getByRole('link', { name: /Composer mon menu/ }).first().click();
  await p.getByRole('heading', { level: 1 }).waitFor();
  assert(p.url().includes('#/demarrer'), 'le bouton principal ouvre l’onboarding');
  // Étape 1 : pays = Sénégal
  await p.locator('#pref-country').selectOption('SN');
  for (let i = 0; i < 6; i++) {
    const btn = p.getByRole('button', { name: /Continuer|Voir mon menu du jour/ });
    const label = await btn.textContent();
    if (/Voir mon menu/.test(label)) { await btn.click(); break; }
    await btn.click();
  }
  await p.waitForURL(/#\/app$/);
  let s = await state(p);
  assert(s.prefs.onboarded && s.prefs.country === 'SN', 'préférences enregistrées (Sénégal, onboarded)');
  assert(s.dailyPlan && s.dailyPlan.days.length === 1, 'menu du jour généré');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${SHOTS}/j-${name}-dashboard.png` });

  // 2. Remplacer un repas du jour
  const before = s.dailyPlan.days[0].meals.lunch.recipeId;
  await p.getByRole('button', { name: 'Proposer un autre plat pour le déjeuner' }).first().click();
  await p.waitForTimeout(300);
  s = await state(p);
  assert(s.dailyPlan.days[0].meals.lunch.recipeId !== before, 'remplacement du déjeuner');

  // 3. Menus : générer 7 jours, verrouiller, régénérer
  await p.goto(BASE + '#/app/menus');
  await p.getByRole('button', { name: /^7 jours/ }).click().catch(() => {});
  await p.getByRole('button', { name: /Composer le menu/ }).click();
  await p.waitForTimeout(400);
  s = await state(p);
  assert(s.currentPlan && s.currentPlan.days.length === 7, 'menu de 7 jours généré');
  const ids = s.currentPlan.days.flatMap((d) => ['breakfast', 'lunch', 'dinner'].map((k) => d.meals[k].recipeId)).filter(Boolean);
  assert(ids.length >= 18, `repas remplis : ${ids.length}/21`);
  const lockedDinner = s.currentPlan.days[0].meals.dinner.recipeId;
  await p.getByRole('button', { name: 'Garder le dîner lors d’un nouveau menu' }).first().click();
  await p.getByRole('button', { name: /Changer les autres plats/ }).click();
  await p.waitForTimeout(400);
  s = await state(p);
  assert(s.currentPlan.days[0].meals.dinner.recipeId === lockedDinner && s.currentPlan.days[0].meals.dinner.locked, 'repas verrouillé conservé après régénération');
  await p.screenshot({ path: `${SHOTS}/j-${name}-menus.png`, fullPage: false });

  // 4. Liste de courses
  await p.getByRole('button', { name: /Faire la liste de courses/ }).first().click();
  await p.waitForURL(/courses/);
  await p.waitForTimeout(300);
  s = await state(p);
  const items = s.shoppingList.items;
  assert(items.length > 10, `liste générée (${items.length} articles)`);
  const keys = items.filter((i) => i.key).map((i) => i.key);
  assert(new Set(keys).size === keys.length, 'aucun doublon d’ingrédient fusionnable');
  assert(!items.some((i) => i.ingredientId === 'eau'), 'l’eau n’est pas ajoutée aux courses');
  const first = items[0];
  await p.getByRole('checkbox', { name: new RegExp(first.label.replace(/[()]/g, '.')) }).first().click().catch(async () => {
    await p.getByLabel(new RegExp(`^${first.label.replace(/[()]/g, '.')} à acheter`)).first().click();
  });
  await p.waitForTimeout(200);
  s = await state(p);
  assert(s.shoppingList.items.find((i) => i.id === first.id).checked, 'article coché');
  await p.screenshot({ path: `${SHOTS}/j-${name}-courses.png` });

  // 5. Favori + persistance après rechargement
  await p.goto(BASE + '#/app/recettes/thieboudienne');
  await p.getByRole('button', { name: 'Ajouter aux favoris' }).first().click();
  await p.reload();
  await p.waitForTimeout(500);
  s = await state(p);
  assert(s.favorites.includes('thieboudienne'), 'favori conservé après rechargement');
  assert(s.shoppingList.items.find((i) => i.id === first.id).checked && s.currentPlan.days.length === 7, 'menu et liste conservés après rechargement');
  await p.goto(BASE + '#/app/favoris');
  assert(await p.getByText('Thiéboudienne').first().waitFor().then(() => true, () => false), 'page favoris affiche la recette');

  // 6. Boutique : pas de paiement simulé
  await p.goto(BASE + '#/app/boutique');
  await p.getByRole('link').filter({ hasText: /30 jours de menus africains/ }).first().click();
  assert(await p.getByText('Paiement non configuré', { exact: true }).first().waitFor().then(() => true, () => false), 'paiement non simulé en mode local');
  assert(!(await p.getByRole('button', { name: /Télécharger/ }).count()), 'aucun téléchargement sans paiement');

  // 7. Santé : aucun contenu non validé publié
  await p.goto(BASE + '#/app/sante'); await p.getByRole('heading', { level: 1 }).waitFor();
  const body = await p.locator('main').textContent();
  assert(!/Les cinq clés/.test(body), 'les brouillons santé ne sont pas visibles publiquement');

  // 8. Impression
  await p.goto(BASE + '#/imprimer/menu'); await p.locator('table').waitFor();
  assert((await p.locator('table tbody tr').count()) === 7, 'vue imprimable : 7 jours');

  // 9. Compte : export JSON
  await p.goto(BASE + '#/app/compte'); await p.getByRole('heading', { level: 1 }).waitFor();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Exporter mes données/ }).click()]);
  assert(/monmenu-mes-donnees/.test(dl.suggestedFilename()), 'export des données téléchargé');

  assert(errors.length === 0, 'aucune erreur JavaScript' + (errors.length ? ' : ' + errors.join(' | ') : ''));
  await b.close();
}

(async () => {
  try {
    await run('mobile', devices['iPhone 13']);
    await run('desktop', { viewport: { width: 1366, height: 860 } });
    console.log('PARCOURS OK');
  } catch (e) { console.error(e.message); process.exit(1); }
})();
