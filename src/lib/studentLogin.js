export const contactBookUrl = import.meta.env?.VITE_CONTACT_BOOK_URL?.trim()
  || 'https://shaujiun.github.io/SLJH114-06OCB/'
export const schoolGoogleEnabled = import.meta.env?.VITE_SCHOOL_GOOGLE_ENABLED === 'true'

export function buildStudentLoginUrl(contactUrl, currentUrl, mode) {
  const contact = new URL(contactUrl)
  const current = new URL(currentUrl)
  for (const key of [
    'guest', 'access_token', 'refresh_token', 'token', 'token_hash', 'code', 'error', 'state', 'returnTo', 'studentLogin', 'schoolGoogleAttempt',
  ]) current.searchParams.delete(key)
  current.hash = ''
  contact.searchParams.set('returnTo', current.href)
  if (mode === 'school-google') contact.searchParams.set('studentLogin', 'school-google')
  return contact.href
}

export function studentLoginHref(mode) {
  if (!schoolGoogleEnabled || typeof window === 'undefined') return contactBookUrl
  return buildStudentLoginUrl(contactBookUrl, window.location.href, mode)
}
