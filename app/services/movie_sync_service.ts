import Movie from '#models/movie'
import { todayInParis } from '#services/date_service'
import tmdb, { toMovieAttributes, type TmdbMovie } from '#services/tmdb_service'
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

const MAX_UPCOMING_PAGES = 5

// N'écrit en base que si au moins une colonne a changé
async function applyChanges(movie: Movie, tmdbMovie: TmdbMovie): Promise<MovieChange[]> {
  const attributes = toMovieAttributes(tmdbMovie)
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

export async function syncMovie(movie: Movie) {
  return applyChanges(movie, await tmdb.details(movie.tmdbId))
}

export async function importUpcomingMovies() {
  // Même problème que pour les populaires : un film peut être sur deux pages
  const movies = new Map<number, TmdbMovie>()
  const today = todayInParis()

  for (let page = 1; page <= MAX_UPCOMING_PAGES; page++) {
    const { results, total_pages: totalPages } = await tmdb.upcoming(page)

    for (const movie of results) {
      // Les dates sont au format AAAA-MM-JJ, on peut les comparer en texte
      if (movie.release_date >= today) {
        movies.set(movie.id, movie)
      }
    }

    if (page >= totalPages) break
  }

  let added = 0
  let updated = 0

  for (const tmdbMovie of movies.values()) {
    const movie = await Movie.findBy('tmdbId', tmdbMovie.id)

    if (!movie) {
      await Movie.create(toMovieAttributes(tmdbMovie))
      added++
    } else {
      const changes = await applyChanges(movie, tmdbMovie)
      if (changes.length > 0) updated++
    }
  }

  return { added, updated }
}
