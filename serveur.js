/* Liens perissables pour les presentations commerciales.
   ════════════════════════════════════════════════════════════════════

   Le probleme : les deux presentations commerciales sont en ligne a une
   adresse fixe. Un lien envoye a un CSE vaut pour toujours, et rien
   n'empeche qu'il atterrisse chez un concurrent.

   Ce service fabrique, pour chaque client, un lien qui meurt au bout de
   trente jours, garde la trace des ouvertures, et permet de couper un
   lien avant terme.

   Trois portes, et elles ne se ressemblent pas :

     /api/liens        le commercial fabrique un lien. Protege par le
                       CODE_EQUIPE, tape une fois puis retenu par son
                       navigateur.
     /api/verifier     la barriere des presentations demande si un jeton
                       est bon. Protege par CLE_BARRIERE, un secret que
                       seuls les deux sites Vercel connaissent.
     /                 le tableau de bord, derriere le meme CODE_EQUIPE.

   Le jeton n'est jamais enregistre, seulement son empreinte : voir
   base.js.
*/
import crypto from 'node:crypto';
import express from 'express';
import {
  poserLeSchema, listerLiens, creerLien, lienParEmpreinte,
  couperLien, noterConsultation, consultationsDuLien,
} from './base.js';
import { pageTableauDeBord } from './tableau.js';

const app = express();
app.use(express.json({ limit: '32kb' }));
app.set('trust proxy', true);

const CODE_EQUIPE = process.env.CODE_EQUIPE || '';
const CLE_BARRIERE = process.env.CLE_BARRIERE || '';
// 32 octets en hexadecimal. Sert a relire le lien d'un CSE pour le lui
// renvoyer ; sans elle, on ne retrouverait pas le jeton, dont la base ne
// garde que l'empreinte et une copie chiffree.
const CLE_CHIFFREMENT = /^[0-9a-f]{64}$/i.test(process.env.CLE_CHIFFREMENT || '')
  ? Buffer.from(process.env.CLE_CHIFFREMENT, 'hex') : null;
const JOURS = Number(process.env.JOURS_DE_VIE || 30);
// Un lien de presentation sert au commercial lui-meme, le temps d'un
// rendez-vous : il n'a aucune raison de survivre a la journee.
const HEURES_PRESENTATION = Number(process.env.HEURES_PRESENTATION || 12);

/* Les presentations connues. Une adresse en dur plutot qu'un champ libre :
   le lien fabrique ici doit pointer vers un site a nous, et pas vers ce
   qu'un formulaire aurait bien voulu accepter. */
export const PRESENTATIONS = {
  'ce-premium': {
    nom: 'Premium Online',
    detail: "Le catalogue CE Premium : boutiques, comparatif, Club Privilège.",
    base: process.env.BASE_CE_PREMIUM || 'https://offre.cepremium.fr',
    reglages: false,
  },
  duopilot: {
    nom: 'DuoPilot',
    detail: "L'offre DuoPilot, à régler selon l'interlocuteur et la participation.",
    base: process.env.BASE_DUOPILOT || 'https://prezduopilot.cepremium.fr',
    reglages: true,
  },
};

/* Les reglages de DuoPilot, repris de js/commerciaux.js de la presentation.
   Ils vivaient dans son ecran de choix, qui disparait : c'est desormais le
   tableau de bord qui les pose, et le jeton qui les porte. */
export const INTERLOCUTEURS = [
  { cle: 'prevost', nom: 'Julien Prévost' },
  { cle: 'bittonandes', nom: 'Juliann Bitton Andes' },
  { cle: 'christian', nom: 'Tony Christian' },
];
export const PARTICIPATIONS = [30, 40, 50, 60];
export const PARTICIPATION_BASE = 40;

/* L'adresse reelle vers laquelle la barriere renvoie une fois le jeton
   accepte. Elle est calculee ici, et nulle part ailleurs : c'est le seul
   endroit qui sait ce qu'un jeton veut dire. */
export function destinationDe(lien) {
  if (lien.presentation !== 'duopilot') return '/';
  const p = lien.parametres || {};
  const qui = INTERLOCUTEURS.some((i) => i.cle === p.interlocuteur) ? p.interlocuteur : null;
  const part = PARTICIPATIONS.includes(Number(p.participation))
    ? Number(p.participation) : PARTICIPATION_BASE;
  return qui ? `/${qui}/P${part}` : '/';
}

/* ── Les deux controles d'acces ───────────────────────────────────── */

/* Comparaison a duree constante : une comparaison ordinaire s'arrete au
   premier caractere different, ce qui laisse deviner le secret lettre par
   lettre en mesurant le temps de reponse. */
function memeSecret(donne, attendu) {
  if (!attendu) return false;
  const a = Buffer.from(String(donne || ''));
  const b = Buffer.from(attendu);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function exigeCodeEquipe(req, res, suite) {
  const donne = req.get('x-code') || req.query.code || '';
  if (!memeSecret(donne, CODE_EQUIPE)) {
    return res.status(401).json({ erreur: 'code' });
  }
  suite();
}

function exigeCleBarriere(req, res, suite) {
  if (!memeSecret(req.get('x-cle'), CLE_BARRIERE)) {
    return res.status(401).json({ erreur: 'cle' });
  }
  suite();
}

/* La fabrique d'un lien est appelee depuis les pages Vercel : il faut donc
   autoriser ces deux origines, et elles seules. */
const ORIGINES = new Set([
  ...Object.values(PRESENTATIONS).map((p) => p.base),
  process.env.ORIGINE_RECETTE || 'https://ce-premium-2027.vercel.app',
  process.env.ORIGINE_RECETTE_DUO || 'https://duopilot-2027.vercel.app',
]);

app.use((req, res, next) => {
  const origine = req.get('origin');
  if (origine && ORIGINES.has(origine)) {
    res.set('Access-Control-Allow-Origin', origine);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'content-type, x-code, x-cle');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

/* ── Le jeton ─────────────────────────────────────────────────────── */

const empreinte = (jeton) => crypto.createHash('sha256').update(jeton).digest('hex');

/* AES-256-GCM : chiffre et authentifie. Une valeur alteree en base ne se
   dechiffre pas, au lieu de rendre un jeton faux. Forme rangee :
   « iv.etiquette.donnees », en base64url. */
function chiffrer(texte) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', CLE_CHIFFREMENT, iv);
  const donnees = Buffer.concat([c.update(texte, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), donnees].map((b) => b.toString('base64url')).join('.');
}

function dechiffrer(range) {
  try {
    const [iv, etiquette, donnees] = String(range).split('.').map((b) => Buffer.from(b, 'base64url'));
    const d = crypto.createDecipheriv('aes-256-gcm', CLE_CHIFFREMENT, iv);
    d.setAuthTag(etiquette);
    return Buffer.concat([d.update(donnees), d.final()]).toString('utf8');
  } catch (e) {
    return null;
  }
}

function nouveauJeton() {
  // 24 octets : assez long pour qu'aucun tirage au hasard n'aboutisse, assez
  // court pour tenir dans une adresse qu'on copie dans un courriel.
  return crypto.randomBytes(24).toString('base64url');
}

/* L'appareil, et rien d'autre. Pas d'adresse IP conservee : decision du
   30/12/2026, on veut savoir que le client a ouvert, pas le suivre. */
function appareilDe(agent) {
  const a = String(agent || '').toLowerCase();
  if (/ipad|tablet/.test(a)) return 'tablette';
  if (/mobi|android|iphone/.test(a)) return 'mobile';
  return 'ordinateur';
}

/* ── Fabriquer un lien ────────────────────────────────────────────── */

app.post('/api/liens', (req, res) => exigeCodeEquipe(req, res, async () => {
  const { presentation, client, commercial, usage, interlocuteur, participation } = req.body || {};
  const p = PRESENTATIONS[presentation];
  if (!p) return res.status(400).json({ erreur: 'présentation inconnue' });

  const pourEnvoi = usage !== 'presentation';
  const nom = String(client || '').trim().slice(0, 120);
  if (pourEnvoi && !nom) return res.status(400).json({ erreur: 'le nom du CSE est à remplir' });

  // DuoPilot ne se montre pas sans savoir qui parle : sans interlocuteur,
  // la presentation retomberait sur son ecran de choix, qui n'existe plus.
  if (p.reglages && !INTERLOCUTEURS.some((i) => i.cle === interlocuteur)) {
    return res.status(400).json({ erreur: "l'interlocuteur est à choisir" });
  }

  const parametres = p.reglages
    ? {
        interlocuteur,
        participation: PARTICIPATIONS.includes(Number(participation))
          ? Number(participation) : PARTICIPATION_BASE,
      }
    : {};

  const jeton = nouveauJeton();
  const lien = await creerLien({
    presentation,
    client: pourEnvoi ? nom : null,
    commercial: String(commercial || '').trim().slice(0, 80) || null,
    usage: pourEnvoi ? 'envoi' : 'presentation',
    parametres,
    empreinte: empreinte(jeton),
    jetonChiffre: pourEnvoi ? chiffrer(jeton) : null,
    heures: pourEnvoi ? JOURS * 24 : HEURES_PRESENTATION,
  });

  res.json({
    id: lien.id,
    url: `${p.base}/c/${jeton}`,
    expire_le: lien.expire_le,
    usage: lien.usage,
    jours: JOURS,
  });
}));

/* ── Verifier un jeton, pour la barriere ──────────────────────────── */

app.get('/api/verifier', (req, res) => exigeCleBarriere(req, res, async () => {
  const jeton = String(req.query.jeton || '');
  const presentation = String(req.query.presentation || '');
  if (!jeton) return res.status(400).json({ ok: false, motif: 'absent' });

  const lien = await lienParEmpreinte(empreinte(jeton));
  if (!lien) return res.json({ ok: false, motif: 'inconnu' });
  if (lien.presentation !== presentation) return res.json({ ok: false, motif: 'inconnu' });
  if (lien.coupe_le) return res.json({ ok: false, motif: 'coupe' });
  if (new Date(lien.expire_le) < new Date()) return res.json({ ok: false, motif: 'perime' });

  await noterConsultation(lien.id, appareilDe(req.get('user-agent')));
  res.json({
    ok: true,
    client: lien.client,
    usage: lien.usage,
    destination: destinationDe(lien),
    expire_le: lien.expire_le,
  });
}));

/* ── Le tableau de bord ───────────────────────────────────────────── */

app.get('/api/liste', (req, res) => exigeCodeEquipe(req, res, async () => {
  const maintenant = new Date();
  const liens = (await listerLiens(req.query.presentation)).map((l) => {
    const { empreinte_jeton, jeton_chiffre, ...visible } = l;
    // Le lien n'est rendu que s'il marche encore : un lien coupe ou perime
    // ne sert a rien a renvoyer, et moins il circule, mieux c'est.
    const vivant = !l.coupe_le && new Date(l.expire_le) >= maintenant;
    const jeton = vivant && jeton_chiffre ? dechiffrer(jeton_chiffre) : null;
    const p = PRESENTATIONS[l.presentation];
    return { ...visible, url: jeton && p ? `${p.base}/c/${jeton}` : null };
  });
  res.json({ liens });
}));

app.get('/api/liens/:id/consultations', (req, res) => exigeCodeEquipe(req, res, async () => {
  res.json({ consultations: await consultationsDuLien(req.params.id) });
}));

app.post('/api/liens/:id/couper', (req, res) => exigeCodeEquipe(req, res, async () => {
  const lien = await couperLien(req.params.id);
  if (!lien) return res.status(404).json({ erreur: 'deja coupe ou introuvable' });
  res.json({ coupe_le: lien.coupe_le });
}));

app.get('/', (_req, res) => {
  res.set('content-type', 'text/html; charset=utf-8');
  res.set('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet');
  res.send(pageTableauDeBord({
    presentations: PRESENTATIONS,
    interlocuteurs: INTERLOCUTEURS,
    participations: PARTICIPATIONS,
    participationBase: PARTICIPATION_BASE,
    jours: JOURS,
  }));
});

app.get('/sante', (_req, res) => res.json({ ok: true }));

/* ── Demarrage ────────────────────────────────────────────────────── */

// Railway injecte le port dans PORT, et son domaine doit viser celui-la.
// Un domaine pointe sur 3000 alors que le service ecoute ailleurs repond
// 502 avec des journaux parfaitement normaux : le piege a deja coute une
// soiree sur un autre service.
const port = process.env.PORT || 8080;

const manquants = [
  !process.env.DATABASE_URL && 'DATABASE_URL',
  !CODE_EQUIPE && 'CODE_EQUIPE',
  !CLE_BARRIERE && 'CLE_BARRIERE',
  !CLE_CHIFFREMENT && 'CLE_CHIFFREMENT (64 caracteres hexadecimaux)',
].filter(Boolean);

if (manquants.length) {
  console.error('Variables manquantes : ' + manquants.join(', '));
  process.exit(1);
}

poserLeSchema()
  .then(() => app.listen(port, () => console.log('a l ecoute sur ' + port)))
  .catch((e) => {
    console.error('la base refuse :', e.message);
    process.exit(1);
  });
