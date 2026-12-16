import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { Role } from '#enums/roles'
import MovieFollow from '#models/movie_follow'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  @hasMany(() => MovieFollow)
  declare follows: HasMany<typeof MovieFollow>

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }

  get fullName(): string {
    return [this.firstName, this.lastName].filter(Boolean).join(' ')
  }

  get isAdmin(): boolean {
    return this.role === Role.ADMIN
  }
}
