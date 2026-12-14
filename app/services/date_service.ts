import { DateTime } from 'luxon'

// Le .env est en UTC : entre minuit et 1h on serait encore la veille à Paris
export function todayInParis() {
  return DateTime.now().setZone('Europe/Paris').toISODate()!
}
