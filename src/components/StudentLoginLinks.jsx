import { schoolGoogleEnabled, studentLoginHref } from '../lib/studentLogin.js'

export default function StudentLoginLinks({ label = '前往學生登入', className, children }) {
  return <>
    <a className={className} href={studentLoginHref('password')}>{children}{label}</a>
    {schoolGoogleEnabled && <a className={className} href={studentLoginHref('school-google')}>使用石榴 G 登入</a>}
  </>
}
