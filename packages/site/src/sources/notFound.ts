import { data } from 'react-router'

/**
 * Answer that the page does not exist — React Router's own way: a loader throws its `data()`, which the route's error
 * boundary reads as a 404.
 * @throws React Router's 404 answer, always
 */
export function notFound(): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router reads a thrown `data()`, not an Error
  throw data(null, { status: 404 })
}
