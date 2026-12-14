import { importUpcomingMovies } from '#services/movie_sync_service'
import logger from '@adonisjs/core/services/logger'
import { exponentialBackoff, Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

export default class ImportUpcomingJob extends Job<{}> {
  static options: JobOptions = {
    queue: 'tmdb',
    retry: {
      maxRetries: 3,
      backoff: exponentialBackoff({ baseDelay: '30s', maxDelay: '10m' }),
    },
  }

  async execute() {
    const { added, updated } = await importUpcomingMovies()
    logger.info(`Prochaines sorties : ${added} ajoutés, ${updated} mis à jour`)
  }

  async failed(error: Error) {
    logger.error(`Échec de l'import des prochaines sorties : ${error.message}`)
  }
}
