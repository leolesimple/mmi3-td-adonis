import env from '#start/env'
import ky, { HTTPError, type KyInstance } from 'ky'
import { DateTime } from 'luxon'

/**
 * https://developer.themoviedb.org/reference/movie-popular-list
 */
export interface TmdbMovie {
  id: number
  title: string
  original_title: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  vote_count: number
  popularity: number
  original_language: string
}

export interface TmdbMovieDetails extends TmdbMovie {
  release_dates: {
    results: {
      iso_3166_1: string
      release_dates: { type: number; release_date: string }[]
    }[]
  }
}

// Types TMDB : 2 = sortie en salle limitée, 3 = sortie en salle
const THEATER_TYPES = [2, 3]

// Seul endroit du projet qui transforme un film TMDB en attributs du modèle
export function toMovieAttributes(movie: TmdbMovie) {
  return {
    tmdbId: movie.id,
    title: movie.title,
    originalTitle: movie.original_title,
    overview: movie.overview || null,
    posterPath: movie.poster_path,
    backdropPath: movie.backdrop_path,
    releaseDate: movie.release_date ? DateTime.fromISO(movie.release_date) : null,
    voteAverage: movie.vote_average,
    voteCount: movie.vote_count,
    popularity: movie.popularity,
    originalLanguage: movie.original_language,
  }
}

export function isTmdbNotFound(error: unknown) {
  return error instanceof HTTPError && error.response.status === 404
}

export class TmdbService {
  #client: KyInstance

  constructor() {
    this.#client = ky.create({
      prefix: env.get('TMDB_BASE_URL'),
      headers: {
        Authorization: `Bearer ${env.get('TMDB_READ_ACCESS_TOKEN').release()}`,
        Accept: 'application/json',
      },
    })
  }

  /**
   * Récupère une page de films populaires (20 films par page).
   */
  async popular(page: number = 1): Promise<TmdbMovie[]> {
    const response = await this.#client
      .get('movie/popular', { searchParams: { page, language: 'fr-FR' } })
      .json<{ results: TmdbMovie[] }>()

    return response.results
  }

  /**
   * https://developer.themoviedb.org/reference/movie-upcoming-list
   * Avec region=FR, les dates sont celles des sorties en France.
   */
  async upcoming(page: number = 1) {
    return this.#client
      .get('movie/upcoming', { searchParams: { page, language: 'fr-FR', region: 'FR' } })
      .json<{ results: TmdbMovie[]; total_pages: number }>()
  }

  /**
   * https://developer.themoviedb.org/reference/movie-details
   * La date de sortie renvoyée est celle en salle en France quand elle existe,
   * sinon on garde la date mondiale.
   */
  async details(tmdbId: number): Promise<TmdbMovie> {
    const movie = await this.#client
      .get(`movie/${tmdbId}`, {
        searchParams: { language: 'fr-FR', append_to_response: 'release_dates' },
      })
      .json<TmdbMovieDetails>()

    const france = movie.release_dates.results.find((result) => result.iso_3166_1 === 'FR')
    const [frenchDate] = (france?.release_dates ?? [])
      .filter((release) => THEATER_TYPES.includes(release.type))
      .map((release) => release.release_date.slice(0, 10))
      .sort()

    return { ...movie, release_date: frenchDate ?? movie.release_date }
  }
}

export default new TmdbService()
