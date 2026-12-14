import ImportUpcomingJob from '#jobs/import_upcoming_job'
import { importUpcomingMovies } from '#services/movie_sync_service'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class MoviesUpcoming extends BaseCommand {
  static commandName = 'movies:upcoming'
  static description = 'Importe les prochaines sorties en France'

  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: 'Confie l’import au worker' })
  declare queue: boolean

  async run() {
    if (this.queue) {
      await ImportUpcomingJob.dispatch({})
      this.logger.success('Import mis en file')
      return
    }

    try {
      const { added, updated } = await importUpcomingMovies()
      this.logger.success(`${added} film(s) ajouté(s), ${updated} mis à jour`)
    } catch (error) {
      this.logger.error(`Erreur TMDB : ${(error as Error).message}`)
      this.exitCode = 1
    }
  }
}
