/*
|--------------------------------------------------------------------------
| Scheduler
|--------------------------------------------------------------------------
|
| Les planifications sont enregistrées au démarrage du serveur (upsert sur le
| nom du job, donc pas de doublon) et exécutées par le worker.
|
*/

import ImportUpcomingJob from '#jobs/import_upcoming_job'
import SyncAllMoviesJob from '#jobs/sync_all_movies_job'

// Import des prochaines sorties à 2h, avant la synchro
await ImportUpcomingJob.schedule({}).cron('0 2 * * *').timezone('Europe/Paris').run()

// Synchronisation complète toutes les nuits à 3h
await SyncAllMoviesJob.schedule({}).cron('0 3 * * *').timezone('Europe/Paris').run()
