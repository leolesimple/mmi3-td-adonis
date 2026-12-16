import FollowConfirmation from '#mails/follow_confirmation'
import MovieFollow from '#models/movie_follow'
import logger from '@adonisjs/core/services/logger'
import mail from '@adonisjs/mail/services/main'
import { exponentialBackoff, Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

type SendFollowConfirmationPayload = {
  followId: number
}

export default class SendFollowConfirmationJob extends Job<SendFollowConfirmationPayload> {
  static options: JobOptions = {
    queue: 'mails',
    retry: {
      maxRetries: 5,
      backoff: exponentialBackoff({ baseDelay: '30s', maxDelay: '30m' }),
    },
  }

  async execute() {
    const follow = await MovieFollow.query()
      .where('id', this.payload.followId)
      .preload('user')
      .preload('movie')
      .first()

    // Le suivi a pu être supprimé depuis la mise en file
    if (!follow) {
      return
    }

    // Une erreur SMTP remonte ici : la file retente le job
    await mail.send(new FollowConfirmation(follow.user, follow.movie))
  }

  async failed(error: Error) {
    logger.error(
      `Échec définitif de la confirmation du suivi ${this.payload.followId} : ${error.message}`
    )
  }
}
