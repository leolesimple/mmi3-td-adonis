import { appUrl } from '#config/app'
import type Movie from '#models/movie'
import type User from '#models/user'
import { BaseMail } from '@adonisjs/mail'

export default class FollowConfirmation extends BaseMail {
  constructor(
    private user: User,
    private movie: Movie
  ) {
    super()
  }

  prepare() {
    const releaseDate = this.movie.releaseDate?.setLocale('fr').toFormat('d MMMM yyyy')

    this.message
      .to(this.user.email)
      .subject(`Tu suis « ${this.movie.title} »`)
      .text(
        [
          `Tu suis maintenant « ${this.movie.title} ».`,
          `Sa sortie est prévue le ${releaseDate} : tu recevras un email ce jour-là.`,
          `${appUrl}/movies/${this.movie.id}`,
        ].join('\n\n')
      )
  }
}
