const { chromium, devices } = require('playwright');
const BASE = process.env.E2E_BASE ?? 'http://localhost:4173/Monmenue/';
const SHOTS = require('path').join(__dirname, 'screenshots'); require('fs').mkdirSync(SHOTS, { recursive: true });
const routes = ['', 'demarrer', 'app', 'app/menus', 'app/recettes', 'app/recettes/thieboudienne', 'app/favoris', 'app/frigo', 'app/courses', 'app/sante', 'app/boutique', 'app/boutique/' , 'app/offres', 'app/achats', 'app/boutique/menus-africains-30j', 'app/compte', 'app/notifications', 'app/plus', 'connexion', 'inscription', 'mot-de-passe', 'legal/conditions', 'legal/confidentialite', 'legal/sante', 'imprimer/menu', 'admin', 'nimporte', 'contact'];
(async () => {
  const b = await chromium.launch();
  for (const [name, opts] of [['mobile', devices['Pixel 7']], ['desktop', { viewport: { width: 1366, height: 860 } }]]) {
    const ctx = await b.newContext({ ...opts, locale: 'fr-FR' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`[pageerror] ${page.url()} ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${page.url()} ${m.text()}`); });
    // préférences déjà configurées pour éviter la redirection
    await page.goto(BASE);
    await page.evaluate(() => localStorage.setItem('monmenu.state.v1', JSON.stringify({ prefs: { country: 'ML', language: 'fr', householdSize: 4, cuisines: [], weeklyBudget: null, maxMinutes: 90, avoidIngredients: [], diets: [], onboarded: true } })));
    for (const r of routes) {
      await page.goto(BASE + r);
      await page.waitForTimeout(600);
      const h1 = (await page.locator('h1').count()) ? await page.locator('h1').first().textContent() : null;
      console.log(name, '/' + r, '→', (h1 || '(pas de h1)').trim().slice(0, 60));
      await page.screenshot({ path: `${SHOTS}/${name}-${r.replace(/\//g, '_') || 'home'}.png`, fullPage: false });
    }
    console.log(name, 'ERREURS:', errors.length ? '\n' + errors.join('\n') : 'aucune');
    await ctx.close();
  }
  await b.close();
})();
