import Movie from '#models/movie'
import { syncMovie } from '#services/movie_sync_service'
import { isTmdbNotFound } from '#services/tmdb_service'
import logger from '@adonisjs/core/services/logger'
import { exponentialBackoff, Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

type SyncMoviePayload = {
  movieId: number
}

export default class SyncMovieJob extends Job<SyncMoviePayload> {
  static options: JobOptions = {
    queue: 'tmdb',
    retry: {
      maxRetries: 4,
      backoff: exponentialBackoff({ baseDelay: '10s', maxDelay: '10m' }),
    },
  }

  async execute() {
    const movie = await Movie.find(this.payload.movieId)

    // Le film a pu être supprimé depuis la mise en file
    if (!movie) {
      return
    }

    try {
      const changes = await syncMovie(movie)
      logger.info(`Film ${movie.id} synchronisé : ${changes.length} changement(s)`)
    } catch (error) {
      // Un 404 ne s'arrangera pas en réessayant
      if (isTmdbNotFound(error)) {
        logger.warn(`Film ${movie.id} introuvable sur TMDB (tmdbId ${movie.tmdbId})`)
        return
      }
      throw error
    }
  }

  async failed(error: Error) {
    logger.error(`Échec définitif pour le film ${this.payload.movieId} : ${error.message}`)
  }
}
