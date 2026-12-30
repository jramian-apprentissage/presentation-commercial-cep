/* Le tableau de bord, servi d'un bloc.

   Une page, pas de construction, pas de dependance : le service doit
   pouvoir etre repris dans six mois sans reinstaller une chaine d'outils.

   Le parcours, decide le 30/12/2026 :

       le code d'equipe, tape une fois puis retenu par le navigateur
         -> les deux offres, cote a cote
            -> Presenter  : le commercial entre lui-meme, tout de suite
            -> Envoyer    : on fabrique le lien du CSE, valable trente jours

   DuoPilot demande deux reglages, l'interlocuteur et la participation.
   Ils vivaient dans son propre ecran de choix ; cet ecran disparait, et
   c'est d'ici qu'ils sont poses, dans les deux cas.

   Le code n'est pas un compte : personne ne s'inscrit, personne ne se
   deconnecte. Il ouvre la fabrique et le tableau, rien d'autre.
*/
export function pageTableauDeBord({ presentations, interlocuteurs, participations, participationBase, jours }) {
  const donnees = JSON.stringify({ presentations, interlocuteurs, participations, participationBase, jours })
    .replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<title>Présentations commerciales</title>
<style>
  :root{
    --navy:#071a3d; --navy-soft:#0b2a5b; --rose:#ff0b4f; --rose-pale:#fff1f5;
    --gold:#d89c24; --grey:#536078; --muted:#98a1b4; --line:#eceff2;
    --line-3:#e3e7ef; --paper:#f6f7fa; --vert:#0c7c59; --vert-pale:#e6f4ee;
    --font:"Manrope","Segoe UI",system-ui,sans-serif;
  }
  *,*::before,*::after{ box-sizing:border-box; }
  body{ margin:0; background:var(--paper); color:var(--navy);
        font-family:var(--font); font-size:15px; line-height:1.45;
        -webkit-font-smoothing:antialiased; }
  .page{ max-width:980px; margin:0 auto; padding:38px 22px 80px; }
  h1{ margin:0 0 6px; font-size:28px; font-weight:800; letter-spacing:-.024em; }
  .sous{ margin:0 0 30px; color:var(--grey); font-size:14.5px; }

  .carte{ background:#fff; border:1px solid var(--line-3); border-radius:15px;
          padding:22px 24px; margin-bottom:22px; }
  .carte h2{ margin:0 0 16px; font-size:11.5px; font-weight:800;
             letter-spacing:.12em; text-transform:uppercase; color:var(--navy); }

  /* ── Les deux offres ── */
  .offres{ display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:26px; }
  .offre{ background:#fff; border:1px solid var(--line-3); border-radius:15px;
          padding:24px; display:flex; flex-direction:column; }
  .offre h3{ margin:0; font-size:21px; font-weight:800; letter-spacing:-.02em; }
  .offre p{ margin:7px 0 0; font-size:13.5px; color:var(--grey); flex:1; }
  .actions{ display:flex; gap:10px; margin-top:20px; }

  button{ font-family:var(--font); cursor:pointer; border:0; }
  .b-rose{ height:42px; padding:0 20px; border-radius:21px; background:var(--rose);
           color:#fff; font-size:14px; font-weight:700; white-space:nowrap; }
  .b-rose:hover{ background:#e00945; }
  .b-nu{ height:42px; padding:0 20px; border-radius:21px; background:#fff;
         border:1px solid var(--line-3); font-size:14px; font-weight:700;
         color:var(--navy); white-space:nowrap; }
  .b-nu:hover{ border-color:var(--navy); }
  .b-fin{ height:30px; padding:0 12px; border-radius:15px; background:#fff;
          border:1px solid var(--line-3); font-size:12.5px; font-weight:700;
          color:var(--navy); }
  .b-fin:hover{ border-color:var(--navy); }
  .b-fin.danger:hover{ border-color:var(--rose); color:var(--rose); }
  td.boutons{ white-space:nowrap; text-align:right; }
  td.boutons .b-fin + .b-fin{ margin-left:6px; }

  label{ display:block; margin:0 0 5px; font-size:12.5px; font-weight:700; }
  input,select{ width:100%; height:42px; padding:0 12px; font-family:var(--font);
    font-size:15px; color:var(--navy); background:#fff;
    border:1px solid var(--line-3); border-radius:9px; }
  input:focus,select:focus{ outline:0; border-color:var(--navy);
    box-shadow:0 0 0 3px rgba(7,26,60,.07); }
  .champs{ display:grid; gap:14px; }
  .champs--duo{ grid-template-columns:1fr 1fr; }

  .retour{ background:none; color:var(--grey); font-size:13px; font-weight:700;
           padding:0; margin-bottom:14px; }
  .retour:hover{ color:var(--rose); }

  table{ width:100%; border-collapse:collapse; font-size:13.5px; }
  th{ text-align:left; padding:0 10px 10px; font-size:11px; font-weight:800;
      letter-spacing:.08em; text-transform:uppercase; color:var(--muted);
      border-bottom:1px solid var(--line-3); }
  td{ padding:12px 10px; border-bottom:1px solid var(--line); vertical-align:top; }
  tr:last-child td{ border-bottom:0; }
  .client{ font-weight:700; }
  .petit{ font-size:12px; color:var(--muted); }

  .etat{ display:inline-block; padding:3px 9px; border-radius:11px;
         font-size:11px; font-weight:800; white-space:nowrap; }
  .etat--actif{ background:var(--vert-pale); color:var(--vert); }
  .etat--perime{ background:var(--paper); color:var(--muted); }
  .etat--coupe{ background:var(--rose-pale); color:var(--rose); }

  .resultat{ margin-top:18px; padding:16px 18px; border-radius:12px;
             background:var(--vert-pale); border:1px solid #bfe3d3; }
  .resultat[hidden]{ display:none; }
  .lien{ display:flex; gap:10px; align-items:center; margin-top:10px; }
  .lien input{ font-size:13px; background:#fff; }

  .erreur{ margin-top:12px; color:var(--rose); font-size:13px; font-weight:700; }
  .erreur:empty{ display:none; }
  .vide{ padding:26px 0; text-align:center; color:var(--grey); }

  #verrou{ position:fixed; inset:0; display:grid; place-items:center;
           background:var(--paper); z-index:10; padding:22px; }
  /* « display:grid » ci-dessus l'emporte sur le « display:none » que le
     navigateur attache a l'attribut hidden : sans cette ligne, le voile
     d'acces reste affiche par-dessus un tableau de bord pourtant ouvert. */
  #verrou[hidden]{ display:none; }
  #verrou .carte{ width:min(390px,100%); margin:0; }

  @media (max-width:720px){
    .offres,.champs--duo{ grid-template-columns:1fr; }
    .actions{ flex-direction:column; }
    .actions button{ width:100%; }
    table,thead,tbody,tr,td,th{ display:block; }
    thead{ display:none; }
    tr{ border-bottom:1px solid var(--line-3); padding:10px 0; }
    td{ border:0; padding:3px 0; }
  }
</style>
</head>
<body>

<div id="verrou">
  <div class="carte">
    <h2>Accès</h2>
    <label for="code">Code d'équipe</label>
    <input id="code" type="password" autocomplete="current-password" placeholder="••••••••">
    <p class="erreur" id="err-code"></p>
    <button class="b-rose" id="entrer" style="margin-top:16px; width:100%">Entrer</button>
  </div>
</div>

<div class="page" hidden id="corps">
  <h1>Présentations commerciales</h1>
  <p class="sous">Présenter vous-même, ou envoyer un lien qui s'éteint au bout de ${jours} jours.</p>

  <div id="accueil">
    <div class="offres" id="offres"></div>
  </div>

  <div id="panneau" hidden>
    <button class="retour" id="revenir">← Revenir aux offres</button>
    <div class="carte">
      <h2 id="panneau-titre"></h2>
      <div class="champs" id="champs"></div>
      <div class="actions" style="margin-top:18px">
        <button class="b-rose" id="valider"></button>
      </div>
      <p class="erreur" id="err-fab"></p>
      <div class="resultat" hidden id="resultat">
        <b id="res-txt"></b>
        <div class="lien">
          <input id="res-url" readonly>
          <button class="b-rose" id="copier">Copier</button>
        </div>
      </div>
    </div>
  </div>

  <div class="carte">
    <h2>Les liens envoyés</h2>
    <table>
      <thead><tr>
        <th>CSE</th><th>Offre</th><th>Par</th>
        <th>Expire</th><th>Ouvertures</th><th>État</th><th></th>
      </tr></thead>
      <tbody id="liste"></tbody>
    </table>
    <p class="vide" id="vide" hidden>Aucun lien envoyé pour l'instant.</p>
  </div>
</div>

<script>
(() => {
  'use strict';
  const D = ${donnees};
  const $ = (s) => document.querySelector(s);
  const RANGEMENT = 'liens-code';
  const DERNIER = 'liens-dernier-commercial';
  let code = '';
  let choix = null;   // { cle, mode: 'presenter' | 'envoyer' }

  const dates = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
  const datesH = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  const jour = (d) => d ? dates.format(new Date(d)) : '-';
  const jourHeure = (d) => d ? datesH.format(new Date(d)) : '-';

  const el = (balise, classe, texte) => {
    const n = document.createElement(balise);
    if (classe) n.className = classe;
    if (texte != null) n.textContent = texte;
    return n;
  };

  async function appel(chemin, options) {
    const r = await fetch(chemin, {
      ...options,
      headers: { 'content-type': 'application/json', 'x-code': code, ...(options || {}).headers },
    });
    if (r.status === 401) throw new Error('code');
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erreur || 'erreur');
    return d;
  }

  /* ── Le verrou ─────────────────────────────────────────────── */
  async function tenter(saisi) {
    code = saisi;
    try {
      await appel('/api/liste');
      try { localStorage.setItem(RANGEMENT, code); } catch (e) {}
      $('#verrou').hidden = true;
      $('#corps').hidden = false;
      poserLesOffres();
      charger();
      return true;
    } catch (e) { code = ''; return false; }
  }

  $('#entrer').addEventListener('click', async () => {
    $('#err-code').textContent = '';
    if (!await tenter($('#code').value.trim())) {
      $('#err-code').textContent = 'Ce code ne passe pas.';
    }
  });
  $('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#entrer').click(); });

  /* ── Les deux offres ───────────────────────────────────────── */
  function poserLesOffres() {
    const hote = $('#offres');
    hote.textContent = '';
    Object.entries(D.presentations).forEach(([cle, p]) => {
      const c = el('div', 'offre');
      c.appendChild(el('h3', null, p.nom));
      c.appendChild(el('p', null, p.detail));
      const a = el('div', 'actions');
      const bp = el('button', 'b-nu', 'Présenter');
      bp.addEventListener('click', () => ouvrir(cle, 'presenter'));
      const be = el('button', 'b-rose', 'Envoyer');
      be.addEventListener('click', () => ouvrir(cle, 'envoyer'));
      a.appendChild(bp); a.appendChild(be);
      c.appendChild(a);
      hote.appendChild(c);
    });
  }

  $('#revenir').addEventListener('click', () => {
    $('#panneau').hidden = true;
    $('#accueil').hidden = false;
    choix = null;
  });

  /* ── Le panneau : les champs dependent de l'offre et du mode ── */
  function ouvrir(cle, mode) {
    choix = { cle, mode };
    const p = D.presentations[cle];
    $('#accueil').hidden = true;
    $('#panneau').hidden = false;
    $('#resultat').hidden = true;
    $('#err-fab').textContent = '';
    $('#panneau-titre').textContent =
      (mode === 'presenter' ? 'Présenter ' : 'Envoyer ') + p.nom;
    $('#valider').textContent =
      mode === 'presenter' ? 'Ouvrir la présentation' : 'Fabriquer le lien';

    const champs = $('#champs');
    champs.textContent = '';
    champs.className = 'champs' + (p.reglages ? ' champs--duo' : '');

    let dernier = '';
    try { dernier = localStorage.getItem(DERNIER) || ''; } catch (e) {}

    if (p.reglages) {
      // DuoPilot : l'interlocuteur et la participation, comme sur son
      // ancien ecran de choix.
      const qui = el('div');
      qui.appendChild(Object.assign(el('label'), { htmlFor: 'f-qui', textContent: 'Interlocuteur' }));
      const s = el('select'); s.id = 'f-qui';
      D.interlocuteurs.forEach((i) => {
        const o = el('option', null, i.nom); o.value = i.cle;
        if (i.cle === dernier) o.selected = true;
        s.appendChild(o);
      });
      qui.appendChild(s); champs.appendChild(qui);

      const part = el('div');
      part.appendChild(Object.assign(el('label'), { htmlFor: 'f-part', textContent: 'Participation du salarié' }));
      const sp = el('select'); sp.id = 'f-part';
      D.participations.forEach((n) => {
        const o = el('option', null, n + ' %'); o.value = String(n);
        if (n === D.participationBase) o.selected = true;
        sp.appendChild(o);
      });
      part.appendChild(sp); champs.appendChild(part);
    } else if (mode === 'envoyer') {
      const qui = el('div');
      qui.appendChild(Object.assign(el('label'), { htmlFor: 'f-nom', textContent: 'Votre nom' }));
      const i = el('input'); i.id = 'f-nom'; i.placeholder = 'Julien Prévost';
      i.autocomplete = 'off'; i.value = dernier;
      qui.appendChild(i); champs.appendChild(qui);
    }

    if (mode === 'envoyer') {
      const cse = el('div');
      if (p.reglages) cse.style.gridColumn = '1 / -1';
      cse.appendChild(Object.assign(el('label'), { htmlFor: 'f-cse', textContent: 'Nom du CSE' }));
      const i = el('input'); i.id = 'f-cse'; i.placeholder = 'CSE Transports Veynat';
      i.autocomplete = 'off';
      cse.appendChild(i); champs.appendChild(cse);
    }

    if (!p.reglages && mode === 'presenter') {
      champs.appendChild(el('p', 'sous', "Rien à régler : la présentation s'ouvre telle quelle."));
    }
  }

  /* ── Valider ───────────────────────────────────────────────── */
  $('#valider').addEventListener('click', async () => {
    if (!choix) return;
    $('#err-fab').textContent = '';
    $('#resultat').hidden = true;

    const p = D.presentations[choix.cle];
    const corps = { presentation: choix.cle, usage: choix.mode === 'presenter' ? 'presentation' : 'envoi' };

    if (p.reglages) {
      corps.interlocuteur = $('#f-qui').value;
      corps.participation = Number($('#f-part').value);
      corps.commercial = (D.interlocuteurs.find((i) => i.cle === corps.interlocuteur) || {}).nom;
      try { localStorage.setItem(DERNIER, corps.interlocuteur); } catch (e) {}
    } else if (choix.mode === 'envoyer') {
      corps.commercial = $('#f-nom').value.trim();
      try { localStorage.setItem(DERNIER, corps.commercial); } catch (e) {}
    }

    if (choix.mode === 'envoyer') {
      corps.client = $('#f-cse').value.trim();
      if (!corps.client) { $('#err-fab').textContent = 'Le nom du CSE est à remplir.'; return; }
    }

    // La fenetre s'ouvre AVANT l'appel : ouverte apres une reponse, le
    // navigateur la prend pour une fenetre surgissante et la bloque.
    const fenetre = choix.mode === 'presenter' ? window.open('', '_blank') : null;

    try {
      const d = await appel('/api/liens', { method: 'POST', body: JSON.stringify(corps) });
      if (choix.mode === 'presenter') {
        if (fenetre) fenetre.location = d.url; else window.location = d.url;
        return;
      }
      $('#res-txt').textContent =
        'Lien pour ' + corps.client + ', valable jusqu\\u2019au ' + jour(d.expire_le) + '.';
      $('#res-url').value = d.url;
      $('#resultat').hidden = false;
      $('#f-cse').value = '';
      charger();
    } catch (e) {
      if (fenetre) fenetre.close();
      $('#err-fab').textContent = e.message === 'code'
        ? 'Le code n\\u2019est plus accepté, rechargez la page.'
        : 'Échec : ' + e.message;
    }
  });

  $('#copier').addEventListener('click', async () => {
    const champ = $('#res-url');
    champ.select();
    try { await navigator.clipboard.writeText(champ.value); }
    catch (e) { document.execCommand('copy'); }
    const b = $('#copier'); const avant = b.textContent;
    b.textContent = 'Copié';
    setTimeout(() => { b.textContent = avant; }, 1400);
  });

  /* ── La liste des liens envoyes ────────────────────────────── */
  function etat(l) {
    if (l.coupe_le) return ['coupe', 'Coupé'];
    if (new Date(l.expire_le) < new Date()) return ['perime', 'Périmé'];
    return ['actif', 'Actif'];
  }

  async function charger() {
    const { liens } = await appel('/api/liste');
    const corps = $('#liste');
    corps.textContent = '';
    $('#vide').hidden = liens.length > 0;

    liens.forEach((l) => {
      const [cle, mot] = etat(l);
      const tr = el('tr');
      const cases = [];
      for (let i = 0; i < 7; i++) { const td = el('td'); cases.push(td); tr.appendChild(td); }
      cases[0].className = 'client';
      cases[0].textContent = l.client || '-';
      cases[1].textContent = (D.presentations[l.presentation] || {}).nom || l.presentation;
      cases[2].textContent = l.commercial || '-';
      cases[3].appendChild(el('span', null, jour(l.expire_le)));
      cases[3].appendChild(el('br'));
      cases[3].appendChild(el('span', 'petit', 'créé le ' + jour(l.cree_le)));
      if (l.ouvertures) {
        cases[4].appendChild(el('span', null, String(l.ouvertures)));
        cases[4].appendChild(el('br'));
        cases[4].appendChild(el('span', 'petit', 'dernière ' + jourHeure(l.derniere_ouverture)));
      } else {
        cases[4].appendChild(el('span', 'petit', 'jamais ouvert'));
      }
      cases[5].appendChild(el('span', 'etat etat--' + cle, mot));
      cases[6].className = 'boutons';

      // Le lien d'un CSE qui l'a perdu, pour le lui renvoyer. Le service ne
      // le rend que tant qu'il marche.
      if (l.url) {
        const bc = el('button', 'b-fin', 'Copier le lien');
        bc.title = l.url;
        bc.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(l.url); }
          catch (e) {
            const t = el('textarea'); t.value = l.url; document.body.appendChild(t);
            t.select(); document.execCommand('copy'); t.remove();
          }
          bc.textContent = 'Copié';
          setTimeout(() => { bc.textContent = 'Copier le lien'; }, 1400);
        });
        cases[6].appendChild(bc);
      }

      if (!l.coupe_le && new Date(l.expire_le) >= new Date()) {
        const b = el('button', 'b-fin danger', 'Couper');
        b.addEventListener('click', async () => {
          if (!confirm('Couper le lien de ' + l.client + ' ? Il cessera de marcher.')) return;
          await appel('/api/liens/' + l.id + '/couper', { method: 'POST' });
          charger();
        });
        cases[6].appendChild(b);
      }
      corps.appendChild(tr);
    });
  }

  /* Le code deja retenu : on entre sans rien demander. */
  let retenu = '';
  try { retenu = localStorage.getItem(RANGEMENT) || ''; } catch (e) {}
  if (retenu) tenter(retenu);
})();
</script>
</body>
</html>`;
}
