# Ciné-club

## Lancer le projet

```sh
npm install
node ace migration:run
node ace db:seed
npm run dev                          # serveur HTTP
node ace queue:work --queue=tmdb,mails   # worker, dans un second terminal
npx maildev                          # emails de test : SMTP 1025, http://localhost:1080
node ace movies:sync 42              # ou --queue, ou --all
node ace movies:upcoming             # ou --queue
```

## Ma démarche

### Étape 1 : installer la file

- Ce que j'ai compris du besoin :
    - Le catalogue doit se mettre à jour automatiquement avec les données de TMDB. On ne peut pas envoyer toutes les requêtes d'un coup, donc on les met dans une file d'attente, traitée en arrière-plan. La mise à jour se lance avec la planification de `@adonisjs/queue` (pas avec un cron système, refusé par le sujet).
- Comment je l'ai résolu (fichiers et rôle de chacun) :

| Fichier | État | Rôle |
|---|---|---|
| `package.json` | modifié | dépendance `@adonisjs/queue` et alias `#jobs/*` |
| `package-lock.json` | modifié | versions installées |
| `adonisrc.ts` | modifié | provider, commandes `queue:*` et preload du scheduler |
| `start/env.ts` | modifié | validation de `QUEUE_DRIVER` |
| `.env.example` | modifié | ajoute `QUEUE_DRIVER=database` |
| `config/database.ts` | modifié | mode WAL, tables de la file exclues du schéma |
| `config/queue.ts` | créé | driver, concurrence, dossier des jobs |
| `database/migrations/1797253576427_create_queue_tables.ts` | créé | tables `queue_jobs` et `queue_schedules` |
| `start/scheduler.ts` | créé | planifications, vide pour l'instant |

- Ce que l'IA m'a proposé, ce que j'ai gardé, refusé ou corrigé, et pourquoi :
    - J'ai gardé le mode WAL, car le serveur, le worker et les commandes écrivent dans le même fichier SQLite, et l'exclusion des tables de la file du schéma généré.
    - Ma base gardait la trace d'une ancienne migration de la file : la nouvelle a repris son nom.
- Comment j'ai vérifié :
    - `node ace migration:status` : les trois migrations sont `completed`.
    - `database/schema.ts` ne contient aucune table de la file.
    - `npm run typecheck` : seulement les deux erreurs qui existaient avant le TP.

### Étape 2 : mettre à jour un film depuis TMDB

- Besoin : mettre à jour un film à partir de son détail TMDB, et n'écrire en base que si quelque chose a changé.
- Solution :
    - `app/services/movie_sync_service.ts` : compare les colonnes, sauvegarde seulement s'il y a un changement et renvoie la liste avant / après.
    - `app/services/tmdb_service.ts` : appel du détail et `toMovieAttributes`, seule conversion TMDB vers le modèle.
    - `database/seeders/movie_seeder.ts` : utilise la même conversion.
- IA : le détail TMDB donne la date mondiale. On prend la date de sortie en salle en France (`release_dates`, types 2 et 3).
- Vérification : `node ace movies:sync 1` répond que le film est déjà à jour.

### Étape 3 : les jobs de synchronisation

- Besoin : un job pour un film, un job qui met en file tout le catalogue.
- Solution :
    - `app/jobs/sync_movie_job.ts` : file `tmdb`, 4 nouvelles tentatives avec un délai croissant, pas de nouvelle tentative sur un 404, rien si le film a été supprimé.
    - `app/jobs/sync_all_movies_job.ts` : met en file un `SyncMovieJob` par film.
- Vérification : `npm run typecheck` (seulement les erreurs d'origine).

### Étape 4 : planifier la synchronisation

- Solution : `start/scheduler.ts` planifie `SyncAllMoviesJob` à 3h, fuseau `Europe/Paris`. L'enregistrement se fait par le nom du job, un redémarrage ne crée pas de doublon.
- Vérification : déclenchement réel pas encore vérifié.

### Étape 5 : la commande `movies:sync`

- Solution : `commands/movies_sync.ts` (`<id>`, `--queue`, `--all`), tableau des changements, textes longs tronqués, code de sortie 1 en cas d'erreur.
- Vérification : sans argument, message d'erreur et code de sortie 1. Avec l'identifiant 1, « déjà à jour ».

### Étape 6 : importer les prochaines sorties

- Besoin : ajouter les films qui sortent bientôt en France, sans créer de doublons.
- Solution :
    - `app/services/movie_sync_service.ts` : lit 5 pages au maximum, garde les sorties d'aujourd'hui ou plus tard, ajoute ou met à jour par `tmdbId`.
    - `app/services/tmdb_service.ts` : appel `upcoming` avec `region=FR`.
    - `app/services/date_service.ts` : « aujourd'hui » à l'heure de Paris, car le `.env` est en UTC.
    - `app/jobs/import_upcoming_job.ts`, `commands/movies_upcoming.ts` (`--queue`), planification à 2h dans `start/scheduler.ts`, avant la synchro.
    - `database/seeders/movie_seeder.ts` : réutilise le même import.
- Vérification : `node ace movies:upcoming` lancé deux fois : 1 film ajouté la première fois, 0 la seconde.

### Étape 7 : « Prochainement au cinéma »

- Besoin : un rail avec les 6 prochains films, du plus proche au plus lointain, avec leur date de sortie. La bannière ne doit montrer que des films déjà sortis.
- Solution :
    - `app/models/movie.ts` : scopes `upcoming` et `released`, pour écrire la règle « pas encore sorti » à un seul endroit, et getter `isUpcoming` pour l'étape 8.
    - `app/controllers/home_controller.ts` : requête des films à venir ; la bannière et « Dernières sorties » utilisent `released`.
    - `app/transformers/movie_transformer.ts` : la date de sortie est envoyée aux rails.
    - `inertia/components/movie_card.tsx` : « Sortie le … » à la place de l'année et de la note.
    - `inertia/components/movie_rail.tsx`, `inertia/pages/home.tsx` : nouveau rail sans lien « Tout voir », masqué s'il est vide.
- Avec l'IA : j'ai écrit le modèle et le contrôleur à partir de son plan et de ses relectures (elle m'a donné le code des scopes et la ligne `featured`), et je lui ai délégué l'affichage. Elle a repéré que ma requête « Dernières sorties » demandait `> aujourd'hui` et `<= aujourd'hui` à la fois, donc ne renvoyait rien.
- Vérification : `npm run typecheck` (seulement les erreurs d'origine).

### Étape 8 : suivre un film à venir

- Besoin : un utilisateur connecté peut suivre un film pas encore sorti et reçoit un email de confirmation, sans que la page attende l'envoi.
- Solution :
    - `config/mail.ts`, `start/env.ts`, `.env.example` : `@adonisjs/mail` en SMTP, avec MailDev en local.
    - `database/migrations/1797414320267_create_movie_follows_table.ts` : table `movie_follows`, unicité (utilisateur, film), suppression en cascade, `notified_at` pour l'étape 9.
    - `app/models/movie_follow.ts`, `user.ts`, `movie.ts` : relations.
    - `app/controllers/follows_controller.ts`, `start/routes.ts` : suivre et ne plus suivre, réservé aux connectés ; un film déjà sorti est refusé côté serveur.
    - `app/controllers/movies_controller.ts`, `inertia/pages/movies/show.tsx` : bouton « M'avertir à la sortie » ou « Ne plus suivre », seulement pour un film à venir.
    - `app/mails/follow_confirmation.ts`, `app/jobs/send_follow_confirmation_job.ts` : le contrôleur met un job en file `mails`, le worker envoie l'email et retente en cas d'échec.
- Avec l'IA : elle m'a guidé pour la configuration du mail et un peu tout au long de l'étape 8 pour me débloquer au besoin.
- Vérification : `npm run typecheck` (seulement les erreurs d'origine). Avec le serveur, le worker et MailDev lancés, j'ai suivi un film à venir et reçu l'email de confirmation sur http://localhost:1080.

## Mon agent IA

J'utilise Claude Code. `AGENTS.md` lui donne la stack, les commandes, les contraintes du TP, les conventions et les interdits.

Je n'ai pas créé de skill : aucune tâche ne s'est assez répétée pour le justifier. La création d'un job (file `tmdb`, tentatives, logs) pourrait en devenir une, avec la description « Créer un job `@adonisjs/queue` selon les conventions du projet ».

## Mes réponses aux questions « À savoir expliquer »

### Étape 1 : les process, la file face au cron

- **Les process** : le serveur web répond aux requêtes et enregistre les planifications en base. Le worker lit la base et exécute les jobs.
- **File ou cron système** : la file garde les jobs en base, retente seulement celui qui a échoué, et la planification est versionnée avec le code.

### Étape 3 : un job par film

Si TMDB échoue sur un film, seul ce film est retenté. Avec un seul job qui boucle, tout le catalogue serait à refaire.

## Schéma du parcours d'une alerte

Pas encore fait (étape 9).

## Ce qui m'a posé problème

À la configuration, j'ai validé le driver `redis`, proposé par défaut, alors que le sujet impose la base de données. J'ai annulé les fichiers générés et relancé `node ace configure @adonisjs/queue` avec `database`.

## Ce que je n'ai pas compris ou pas terminé

Les étapes 9 et suivantes ne sont pas encore dans ce dépôt.
