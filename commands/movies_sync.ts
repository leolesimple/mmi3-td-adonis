import SyncAllMoviesJob from '#jobs/sync_all_movies_job'
import SyncMovieJob from '#jobs/sync_movie_job'
import Movie from '#models/movie'
import { syncMovie } from '#services/movie_sync_service'
import { isTmdbNotFound } from '#services/tmdb_service'
import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

const MAX_CELL_LENGTH = 50

function formatCell(value: unknown) {
  const text = value === null ? '-' : String(value)
  return text.length > MAX_CELL_LENGTH ? `${text.slice(0, MAX_CELL_LENGTH)}…` : text
}

export default class MoviesSync extends BaseCommand {
  static commandName = 'movies:sync'
  static description = 'Met à jour un film (ou tous) depuis TMDB'

  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Identifiant local du film', required: false })
  declare id?: string

  @flags.boolean({ description: 'Met le job en file au lieu de l’exécuter tout de suite' })
  declare queue: boolean

  @flags.boolean({ description: 'Met à jour tout le catalogue' })
  declare all: boolean

  async run() {
    if (this.all) {
      await SyncAllMoviesJob.dispatch({})
      this.logger.success('Mise à jour complète mise en file')
      return
    }

    if (!this.id) {
      this.logger.error('Donnez un identifiant de film ou utilisez --all')
      this.exitCode = 1
      return
    }

    const movie = await Movie.find(this.id)
    if (!movie) {
      this.logger.error(`Aucun film avec l’identifiant ${this.id}`)
      this.exitCode = 1
      return
    }

    if (this.queue) {
      await SyncMovieJob.dispatch({ movieId: movie.id })
      this.logger.success(`« ${movie.title} » mis en file`)
      return
    }

    try {
      const changes = await syncMovie(movie)

      if (changes.length === 0) {
        this.logger.info(`« ${movie.title} » est déjà à jour`)
        return
      }

      const table = this.ui.table().head(['Colonne', 'Avant', 'Après'])
      for (const change of changes) {
        table.row([change.column, formatCell(change.before), formatCell(change.after)])
      }
      table.render()
    } catch (error) {
      this.logger.error(
        isTmdbNotFound(error)
          ? `« ${movie.title} » n’existe plus sur TMDB`
          : `Erreur TMDB : ${(error as Error).message}`
      )
      this.exitCode = 1
    }
  }
}
