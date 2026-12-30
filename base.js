/* La base : deux tables, et rien de plus.

   Le schema se pose au demarrage. Le service est petit, il n'y a pas de
   quoi sortir un outil de migrations : une fonction qui cree ce qui
   manque suffit, et elle se relit d'un coup d'oeil.

   Un point qui compte plus qu'il n'en a l'air : **le jeton n'est jamais
   enregistre**. Seule son empreinte l'est. Si la base fuitait un jour,
   personne n'en ressortirait de liens qui marchent, alors que c'est
   exactement ce qu'on cherche a eviter.
*/
import pg from 'pg';

const { Pool } = pg;

export const bassin = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Railway sert son Postgres derriere un certificat qui n'est pas dans le
  // magasin de Node : sans cela, la connexion echoue sur le certificat.
  ssl: process.env.DATABASE_URL?.includes('railway')
    ? { rejectUnauthorized: false }
    : undefined,
});

export async function poserLeSchema() {
  await bassin.query(`
    create extension if not exists "pgcrypto";

    create table if not exists liens (
      id               uuid primary key default gen_random_uuid(),
      presentation     text        not null,
      client           text,
      commercial       text,
      -- « envoi » : le lien part chez un CSE, il vit trente jours.
      -- « presentation » : le commercial entre lui-meme, quelques heures.
      usage            text        not null default 'envoi',
      -- Ce que la presentation doit savoir : pour DuoPilot, l'interlocuteur
      -- et la participation. Range ici plutot que dans l'adresse, pour que
      -- le lien du client ne dise rien de lisible.
      parametres       jsonb       not null default '{}'::jsonb,
      empreinte_jeton  text        not null unique,
      cree_le          timestamptz not null default now(),
      expire_le        timestamptz not null,
      coupe_le         timestamptz
    );

    alter table liens add column if not exists usage text not null default 'envoi';
    alter table liens add column if not exists parametres jsonb not null default '{}'::jsonb;
    alter table liens alter column client drop not null;

    -- Le jeton chiffre, pour pouvoir renvoyer un lien a un CSE qui l'a
    -- perdu. Chiffre avec CLE_CHIFFREMENT, rangee dans les variables du
    -- service et jamais en base : une copie de la base seule ne rend aucun
    -- lien utilisable. Vide pour les liens de presentation, jamais relus.
    alter table liens add column if not exists jeton_chiffre text;

    create table if not exists consultations (
      id        bigserial   primary key,
      lien_id   uuid        not null references liens(id) on delete cascade,
      vu_le     timestamptz not null default now(),
      appareil  text
    );

    create index if not exists consultations_par_lien
      on consultations (lien_id, vu_le desc);

    create index if not exists liens_par_date
      on liens (cree_le desc);
  `);
}

/* Les liens, avec ce qu'il faut pour les afficher : le nombre
   d'ouvertures et la derniere. Une seule requete plutot qu'une par ligne,
   sinon la page ralentit des la centieme. */
export async function listerLiens(presentation) {
  const { rows } = await bassin.query(
    `select l.*,
            count(c.id)::int as ouvertures,
            max(c.vu_le)     as derniere_ouverture
       from liens l
       left join consultations c on c.lien_id = l.id
      where l.usage = 'envoi'
        and ($1::text is null or l.presentation = $1)
      group by l.id
      order by l.cree_le desc
      limit 500`,
    [presentation || null],
  );
  return rows;
}

export async function creerLien({ presentation, client, commercial, usage, parametres, empreinte, jetonChiffre, heures }) {
  const { rows } = await bassin.query(
    `insert into liens (presentation, client, commercial, usage, parametres, empreinte_jeton, jeton_chiffre, expire_le)
     values ($1, $2, $3, $4, $5, $6, $7, now() + ($8 || ' hours')::interval)
     returning *`,
    [presentation, client || null, commercial || null, usage,
     JSON.stringify(parametres || {}), empreinte, jetonChiffre || null, String(heures)],
  );
  return rows[0];
}

export async function lienParEmpreinte(empreinte) {
  const { rows } = await bassin.query(
    'select * from liens where empreinte_jeton = $1',
    [empreinte],
  );
  return rows[0] || null;
}

export async function couperLien(id) {
  const { rows } = await bassin.query(
    'update liens set coupe_le = now() where id = $1 and coupe_le is null returning *',
    [id],
  );
  return rows[0] || null;
}

export async function noterConsultation(lienId, appareil) {
  await bassin.query(
    'insert into consultations (lien_id, appareil) values ($1, $2)',
    [lienId, appareil],
  );
}

export async function consultationsDuLien(id) {
  const { rows } = await bassin.query(
    `select vu_le, appareil from consultations
      where lien_id = $1 order by vu_le desc limit 200`,
    [id],
  );
  return rows;
}
