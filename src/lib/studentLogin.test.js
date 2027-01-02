import { describe, expect, it } from 'vitest'
import { buildStudentLoginUrl } from './studentLogin.js'

const contact = 'https://school.example/contact/'
const learning = 'https://school.example/learning/?reading=practice&guest=1&code=not-a-token#refresh_token=not-a-token'

describe('shared student sign-in links', () => {
  it('sends both methods to the same contact-book login and retains the activity', () => {
    const password = new URL(buildStudentLoginUrl(contact, learning, 'password'))
    const google = new URL(buildStudentLoginUrl(contact, learning, 'school-google'))
    for (const url of [password, google]) {
      expect(url.origin + url.pathname).toBe(contact)
      expect(url.searchParams.get('returnTo')).toBe('https://school.example/learning/?reading=practice')
    }
    expect(password.searchParams.has('studentLogin')).toBe(false)
    expect(google.searchParams.get('studentLogin')).toBe('school-google')
  })
})
