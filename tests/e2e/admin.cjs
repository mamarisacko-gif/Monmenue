const { chromium } = require('playwright');
const BASE = process.env.E2E_BASE ?? 'http://localhost:4173/Monmenue/';
const SHOTS = require('path').join(__dirname, 'screenshots'); require('fs').mkdirSync(SHOTS, { recursive: true });
const assert = (c, m) => { if (!c) throw new Error('ÉCHEC: ' + m); console.log('  ✓', m); };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  try {
    await p.goto(BASE + 'admin');
    await p.getByText('démonstration locale').first().waitFor();
    assert(true, 'accès refusé sans rôle, choix d’un rôle de démo proposé');

    // Éditeur culinaire : recettes oui, santé non
    await p.getByRole('button', { name: 'Éditeur culinaire' }).first().click();
    const tabs = await p.getByRole('navigation', { name: /Rubriques/ }).getByRole('button').allTextContents();
    assert(tabs.some((t) => /Recettes/.test(t)) && !tabs.some((t) => /santé|Paiements|Utilisateurs/.test(t)), 'éditeur culinaire : rubriques limitées (' + tabs.join(', ') + ')');
    await p.getByRole('button', { name: /Recettes/ }).first().click();
    await p.getByRole('button', { name: 'Modifier Mafé' }).click();
    await p.locator('#rc-status').selectOption('validated');
    await p.locator('#rc-desc').fill('Ragoût à la pâte d’arachide — description modifiée par test.');
    await p.getByRole('button', { name: 'Enregistrer la recette' }).click();
    await p.waitForTimeout(400);
    const over = await p.evaluate(() => JSON.parse(localStorage.getItem('monmenu.content.v1')));
    const mafe = over.recipes.find((r) => r.id === 'mafe');
    assert(mafe.editorialStatus === 'validated' && /modifiée par test/.test(mafe.description), 'recette modifiée et enregistrée');
    await p.screenshot({ path: `${SHOTS}/admin-recettes.png` });

    // Assistance client : commandes et messages en lecture, ni catalogue, ni journal, ni tarifs
    await p.getByRole('button', { name: 'Assistance client' }).first().click();
    const sup = await p.getByRole('navigation', { name: /Rubriques/ }).getByRole('button').allTextContents();
    assert(sup.some((t) => /Paiements/.test(t)) && sup.some((t) => /Contact/.test(t)) && !sup.some((t) => /Recettes|Journal|Abonnements|Promotions/.test(t)), 'assistance : rubriques limitées (' + sup.join(', ') + ')');
    await p.getByRole('button', { name: /Paiements/ }).first().click();
    await p.getByText('Lecture seule pour votre rôle.').first().waitFor();
    assert(true, 'assistance : paiements en lecture seule');

    // Super-administrateur : journal des actions visible
    await p.getByRole('button', { name: 'Super-administrateur' }).first().click();
    const sa = await p.getByRole('navigation', { name: /Rubriques/ }).getByRole('button').allTextContents();
    assert(sa.some((t) => /Journal/.test(t)) && sa.some((t) => /Utilisateurs/.test(t)), 'super-administrateur : journal et rôles accessibles');

    // Admin : soumettre un article santé à relecture
    await p.getByRole('button', { name: 'Administrateur', exact: true }).first().click();
    await p.getByRole('button', { name: /Contenus santé/ }).click();
    await p.getByRole('button', { name: /Circuit/ }).first().click();
    await p.getByRole('button', { name: 'Soumettre à relecture' }).click();
    await p.waitForTimeout(300);
    let h = (await p.evaluate(() => JSON.parse(localStorage.getItem('monmenu.content.v1')))).health;
    const art = h.find((a) => a.status === 'in_review');
    assert(art, 'article soumis à relecture');
    // L'admin (auteur) ne peut pas approuver
    assert(await p.getByRole('button', { name: 'Approuver' }).isDisabled(), 'l’auteur ne peut pas approuver son propre contenu');
    await p.keyboard.press('Escape');

    // Relecteur santé : approuve
    await p.getByRole('button', { name: 'Relecteur santé' }).first().click();
    await p.getByRole('button', { name: /Contenus santé/ }).click().catch(() => {});
    await p.getByRole('button', { name: /En révision/ }).click();
    await p.getByRole('button', { name: /Circuit/ }).first().click();
    await p.locator('#wf-comment').fill('Relu : sources vérifiées.');
    await p.getByRole('button', { name: 'Approuver' }).click();
    await p.waitForTimeout(300);
    // Publier
    await p.getByRole('button', { name: 'Publier' }).click();
    await p.waitForTimeout(300);
    h = (await p.evaluate(() => JSON.parse(localStorage.getItem('monmenu.content.v1')))).health;
    const pub = h.find((a) => a.id === art.id);
    assert(pub.status === 'published' && pub.reviewerName && pub.publishedAt, 'article approuvé par le relecteur puis publié');
    await p.screenshot({ path: `${SHOTS}/admin-sante.png` });
    await p.keyboard.press('Escape');

    // Visible côté public avec métadonnées
    await p.goto(BASE + 'app/sante');
    await p.getByText(pub.title).first().waitFor();
    await p.getByText(pub.title).first().click();
    await p.getByText(/Relecteur santé \(démo\)|Relu par/).first().waitFor();
    const txt = await p.locator('main').textContent();
    assert(/Pharmacien/.test(txt) && /ne remplace/.test(txt), 'article public : auteur, qualification, rappel consultation');
    await p.screenshot({ path: `${SHOTS}/sante-article.png` });

    // Tarifs : désactiver la version pilote → 30 jours verrouillé
    await p.goto(BASE + 'admin?onglet=pricing');
    await p.getByRole('button', { name: 'Administrateur', exact: true }).first().click().catch(() => {});
    await p.getByRole('switch', { name: 'Version pilote' }).click();
    await p.waitForTimeout(300);
    await p.goto(BASE + 'app/menus');
    await p.getByRole('button', { name: /30 jours/ }).click();
    await p.getByText(/font partie de Premium/).first().waitFor();
    assert(true, 'aperçu désactivé : la génération 30 jours est réservée au Premium');
    assert(errors.length === 0, 'aucune erreur JavaScript ' + errors.join('|'));
    console.log('ADMIN OK');
  } catch (e) { console.error(e.message); await p.screenshot({ path: `${SHOTS}/admin-fail.png` }); process.exitCode = 1; }
  await b.close();
})();
