import env from '#start/env'
import { MovieSchema } from '#database/schema'
import { todayInParis } from '#services/date_service'
import MovieFollow from '#models/movie_follow'
import { hasMany, scope } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'

export default class Movie extends MovieSchema {
  @hasMany(() => MovieFollow)
  declare follows: HasMany<typeof MovieFollow>

  static upcoming = scope((query) => {
    query.where('releaseDate', '>', todayInParis())
  })

  static released = scope((query) => {
    query.where('releaseDate', '<=', todayInParis())
  })

  get posterUrl(): string | null {
    return this.posterPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w500${this.posterPath}` : null
  }

  get backdropUrl(): string | null {
    return this.backdropPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w1280${this.backdropPath}` : null
  }

  get releaseYear(): number | null {
    return this.releaseDate ? this.releaseDate.year : null
  }

  get isUpcoming(): boolean {
    const releaseDate = this.releaseDate?.toISODate()
    return !!releaseDate && releaseDate > todayInParis()
  }
}
