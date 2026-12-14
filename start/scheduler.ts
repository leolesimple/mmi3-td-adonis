/*
|--------------------------------------------------------------------------
| Scheduler
|--------------------------------------------------------------------------
|
| Les planifications sont enregistrées au démarrage du serveur (upsert sur le
| nom du job, donc pas de doublon) et exécutées par le worker.
|
*/

import SyncAllMoviesJob from '#jobs/sync_all_movies_job'

// Synchronisation complète toutes les nuits à 3h
await SyncAllMoviesJob.schedule({}).cron('0 3 * * *').timezone('Europe/Paris').run()
