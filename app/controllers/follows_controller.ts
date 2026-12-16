import SendFollowConfirmationJob from '#jobs/send_follow_confirmation_job'
import Movie from '#models/movie'
import MovieFollow from '#models/movie_follow'
import type { HttpContext } from '@adonisjs/core/http'

export default class FollowsController {
  async store({ auth, params, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const movie = await Movie.findOrFail(params.id)

    // Vérifié côté serveur : la requête peut arriver sans passer par le bouton
    if (!movie.isUpcoming) {
      session.flash('error', 'Ce film est déjà sorti, tu ne peux plus le suivre.')
      return response.redirect().back()
    }

    const follow = await MovieFollow.firstOrCreate({ userId: user.id, movieId: movie.id })

    // Un seul email de confirmation : seulement si le suivi vient d'être créé.
    // La requête ne fait que mettre le job en file, l'envoi est fait par le worker.
    if (follow.$isLocal) {
      await SendFollowConfirmationJob.dispatch({ followId: follow.id })
    }

    session.flash('success', 'Tu recevras un email le jour de la sortie.')
    return response.redirect().back()
  }

  async destroy({ auth, params, response, session }: HttpContext) {
    const user = auth.getUserOrFail()

    // Filtré sur l'utilisateur connecté : on ne supprime que son propre suivi
    await MovieFollow.query().where('userId', user.id).where('movieId', params.id).delete()

    session.flash('success', 'Tu ne suis plus ce film.')
    return response.redirect().back()
  }
}
