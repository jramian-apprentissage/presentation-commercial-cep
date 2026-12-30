# Liens perissables pour les presentations commerciales

Les deux presentations commerciales de CE Premium vivent a une adresse fixe.
Un lien envoye a un CSE vaut donc pour toujours, et rien n'empeche qu'il
atterrisse chez un concurrent. Ce service fabrique, pour chaque client, un
lien qui meurt au bout de trente jours.

## Le parcours du commercial

    le code d'equipe, tape une fois puis retenu par le navigateur
      -> les deux offres, cote a cote
         -> Presenter : il entre lui-meme, tout de suite
         -> Envoyer   : on fabrique le lien du CSE, valable trente jours

DuoPilot demande deux reglages, l'interlocuteur et la participation. Ils
vivaient dans son propre ecran de choix ; cet ecran disparait, et c'est le
tableau de bord qui les pose. Le jeton les porte : l'adresse envoyee au
client ne dit rien de lisible.

## Les trois portes

| Route              | Qui frappe            | Ce qui la protege |
|--------------------|-----------------------|-------------------|
| `POST /api/liens`  | le tableau de bord    | `CODE_EQUIPE`     |
| `GET /api/verifier`| la barriere Vercel    | `CLE_BARRIERE`    |
| `GET /`            | le tableau de bord    | `CODE_EQUIPE`     |

## Ce qui n'est pas enregistre

- **Le jeton en clair.** La base garde son empreinte SHA-256 (pour verifier)
  et, pour les liens envoyes, une copie chiffree en AES-256-GCM (pour pouvoir
  renvoyer un lien perdu depuis le tableau de bord). La cle est dans les
  variables du service, pas en base : une copie de la base seule ne rend
  aucun lien utilisable.
- **L'adresse IP du client.** Une consultation retient la date et le type
  d'appareil (ordinateur, mobile, tablette), rien de plus.

## Les variables

| Nom                  | A quoi elle sert                                  |
|----------------------|---------------------------------------------------|
| `DATABASE_URL`       | la base Postgres du projet                         |
| `CODE_EQUIPE`        | le code tape par les commerciaux                   |
| `CLE_BARRIERE`       | le secret partage avec les barrieres Vercel        |
| `CLE_CHIFFREMENT`    | chiffre le jeton, pour renvoyer un lien perdu      |
| `JOURS_DE_VIE`       | duree d'un lien envoye (30 par defaut)             |
| `HEURES_PRESENTATION`| duree d'un lien de presentation (12 par defaut)    |
| `BASE_CE_PREMIUM`    | l'adresse de la presentation CE Premium            |
| `BASE_DUOPILOT`      | l'adresse de la presentation DuoPilot              |

Le service refuse de demarrer si l'une des quatre premieres manque : mieux
vaut un service eteint qu'une barriere ouverte.
