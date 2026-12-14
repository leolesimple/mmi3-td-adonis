import SyncMovieJob from '#jobs/sync_movie_job'
import Movie from '#models/movie'
import logger from '@adonisjs/core/services/logger'
import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

export default class SyncAllMoviesJob extends Job<{}> {
  static options: JobOptions = {
    queue: 'tmdb',
    maxRetries: 3,
  }

  // Un job par film : si TMDB échoue sur l'un d'eux, seul celui-là est retenté
  async execute() {
    const movies = await Movie.query().select('id')

    await SyncMovieJob.dispatchMany(movies.map((movie) => ({ movieId: movie.id })))

    logger.info(`${movies.length} films mis en file`)
  }

  async failed(error: Error) {
    logger.error(`Échec de la mise à jour complète : ${error.message}`)
  }
}
