# Ciné-club

## Lancer le projet

```sh
npm install
node ace migration:run
node ace db:seed
npm run dev                          # serveur HTTP
node ace queue:work --queue=tmdb     # worker, dans un second terminal
```

## Ma démarche

*README rédigé avec l'aide de l'IA, faute de temps.*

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

## Mon agent IA

J'utilise Claude Code. `AGENTS.md` lui donne la stack, les commandes, les contraintes du TP, les conventions et les interdits.

Je n'ai pas créé de skill : une seule étape est faite, aucune tâche ne s'est encore répétée. La création d'un job (file `tmdb`, tentatives, logs) pourrait en devenir une, avec la description « Créer un job `@adonisjs/queue` selon les conventions du projet ».

## Mes réponses aux questions « À savoir expliquer »

### Étape 1 : les process, la file face au cron

- **Les process** : le serveur web répond aux requêtes et enregistre les planifications en base. Le worker lit la base et exécute les jobs.
- **File ou cron système** : la file garde les jobs en base, retente seulement celui qui a échoué, et la planification est versionnée avec le code.

## Schéma du parcours d'une alerte

Pas encore fait (étapes 8 et 9).

## Ce qui m'a posé problème

À la configuration, j'ai validé le driver `redis`, proposé par défaut, alors que le sujet impose la base de données. J'ai annulé les fichiers générés et relancé `node ace configure @adonisjs/queue` avec `database`.

## Ce que je n'ai pas compris ou pas terminé

Les étapes 2 et suivantes ne sont pas encore dans ce dépôt.
