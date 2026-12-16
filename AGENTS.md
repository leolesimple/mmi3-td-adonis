# AGENTS.md

TP « Synchroniser le catalogue avec TMDB et alerter les utilisateurs » (BUT MMI 3).
Application « Ciné-club » : AdonisJS 7, Lucid + SQLite (`tmp/db.sqlite3`), Inertia + React 19, TMDB via `ky`, `@adonisjs/queue`.

Sujet : https://github.com/batosai/mmi3/blob/main/step-05/tp-synchro-tmdb.md

## Organisation

| Dossier | Contenu |
|---|---|
| `app/services` | Logique métier : `tmdb_service`, `movie_sync_service`, `date_service` |
| `app/jobs` | Jobs de la file (`*_job.ts`) |
| `commands` | Commandes `ace` |
| `start/scheduler.ts` | Toutes les planifications |
| `app/transformers` | Données envoyées à Inertia |
| `inertia/pages`, `inertia/components` | Front React |
| `docs/ia` | Exports des conversations avec l'IA |

Imports par alias (`#services/…`, `#jobs/…`). `database/schema.ts` et `.adonisjs/` sont générés : ne pas les modifier à la main.

## Commandes

Gestionnaire de paquets : **npm** (`package-lock.json`).

```sh
npm run dev                          # serveur HTTP, enregistre aussi les planifications
node ace queue:work --queue=tmdb,mails     # worker (ajouter mails à partir de l'étape 8)
node ace migration:run
node ace db:seed
node ace movies:sync 42 [--queue]    # ou --all
node ace movies:upcoming [--queue]
node ace queue:scheduler:list
npm run typecheck
npm run lint
npm test                             # aucun test écrit pour l'instant
```

`npm run typecheck` échoue déjà sur `providers/api_provider.ts` et `reviews_controller.ts` (antérieur au TP) : ne pas corriger sans demande, signaler seulement les nouvelles erreurs.

Ne pas lancer le serveur, le worker ou MailDev sans demander.

## Contraintes du TP

- Tout travail en arrière-plan passe par `@adonisjs/queue` (driver `database`). Refusés : `cron` système, `node-cron`, `setInterval`, traitement pendant une requête HTTP.
- Files : `tmdb` pour les jobs TMDB, `mails` pour les emails.
- Planifications en `Europe/Paris` : import des sorties à 2h, synchro à 3h, alertes à 8h.
- Emails avec `@adonisjs/mail` (SMTP, MailDev en local : SMTP 1025, interface 1080). La réponse HTTP n'attend jamais l'envoi.
- Une alerte n'est jamais envoyée deux fois, et n'est marquée envoyée qu'en cas de succès. Les alertes en retard partent au passage suivant.
- L'unicité d'un suivi (utilisateur, film) est garantie par la base, avec suppression en cascade.
- La règle « le film n'est pas encore sorti » est écrite à un seul endroit.

## Règles du code

- La conversion TMDB → modèle passe uniquement par `toMovieAttributes`.
- « Aujourd'hui » = `todayInParis()`, jamais `DateTime.now()` seul (`TZ=UTC` dans l'environnement).
- La date de sortie d'un film est la date en salle en France (`release_dates`, types 2 et 3). Le champ `release_date` du détail TMDB est la date mondiale et diffère souvent : ne pas l'utiliser directement.
- Les dates se comparent au format `AAAA-MM-JJ`, et se formatent côté navigateur avec `timeZone: 'UTC'`.
- Pas d'écriture en base si rien n'a changé.
- Job : `queue` et tentatives dans `static options`, méthode `failed` qui écrit dans les logs. Un 404 TMDB n'est pas retenté.
- Commande `ace` : `exitCode = 1` sur toute erreur, message explicite s'il n'y a rien à faire.
- Identifiants en anglais, commentaires et messages affichés en français.

## Git

- Conventional Commits en français, verbe à la 3e personne : `feat(movies): ajoute …`.
- Une branche `type/sujet`, jamais de commit direct sur `main`.
- Les changements d'`AGENTS.md` ont leurs propres commits.
- Aucune mention de l'IA (ni trailer `Co-Authored-By`) dans les commits.

## Interdits

- Lire, modifier ou commiter `.env` (les variables sont listées dans `.env.example`).
- Commiter un secret ou `.claude/settings.local.json`.
- Modifier une migration déjà jouée : en créer une nouvelle.
- Rédiger le `README.md` ou la partie « Ce que j'en pense » de `docs/ia/` : l'étudiant les écrit.

## Méthode

Donner un plan avant de coder, puis expliquer chaque fichier créé ou modifié, avec un lien vers la documentation officielle : l'étudiant doit pouvoir tout justifier à l'oral.
