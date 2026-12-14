import type Movie from '#models/movie'
import tmdb, { toMovieAttributes } from '#services/tmdb_service'
import { DateTime } from 'luxon'

export type MovieChange = {
  column: string
  before: unknown
  after: unknown
}

// Les dates se comparent en texte, sinon deux DateTime identiques semblent différentes
function toComparable(value: unknown) {
  if (value instanceof DateTime) {
    return value.toISODate()
  }
  return value ?? null
}

export async function syncMovie(movie: Movie): Promise<MovieChange[]> {
  const attributes = toMovieAttributes(await tmdb.details(movie.tmdbId))
  const changes: MovieChange[] = []

  for (const column of Object.keys(attributes) as (keyof typeof attributes)[]) {
    const before = toComparable(movie[column])
    const after = toComparable(attributes[column])

    if (before !== after) {
      changes.push({ column, before, after })
    }
  }

  // Pas de changement = pas d'écriture en base
  if (changes.length > 0) {
    movie.merge(attributes)
    await movie.save()
  }

  return changes
}
