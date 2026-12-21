import type { ReactNode } from 'react'
import DailyLocationPanel, { type DailyLocationSelection } from '../calculator/DailyLocationPanel.tsx'
import { conventionMessages, conventionSources } from '../conventions/conventionLanguage.ts'
import { eclipseMessages } from '../eclipses/eclipseLanguage.ts'
import { ghatiMessages } from '../ghati/ghatiLanguage.ts'
import type { Appearance } from '../settings/appearance.ts'
import { AppearanceOptions } from '../settings/AppearanceControls.tsx'
import type { Digits } from '../settings/settings.ts'
import { localizeDigits } from '../shared/digits.ts'
import { messages, type Language } from '../shared/language.ts'
import AppPage from '../shared/AppPage.tsx'
import { mobileMessages } from './mobileLanguage.ts'
import { withBackLink } from './mobileRoute.ts'

const paths = {
  home: 'm3 10 9-7 9 7v10H3zm6 10v-6h6v6',
  panchanga: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  calendar: 'M4 5h16v15H4zm0 5h16M8 3v4m8-4v4m-8 7h1m3 0h1m3 0h1m-9 3h1m3 0h1',
  horoscope: 'M3 3h18v18H3zm0 9 9-9 9 9-9 9zM3 3l18 18M21 3 3 21',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-7-2a2 2 0 1 0 .01 4A2 2 0 0 0 12 8Z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  ghati: 'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9m10-18c0 5-5 6-5 9s5 4 5 9',
  convert: 'M7 3 3 7l4 4M3 7h14m0 6 4 4-4 4m4-4H7',
  eclipse: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.5 3.3a6 6 0 0 0 0 11.4',
  planets: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM3 15c-1-2 3-5 8-7s10-3 10-1-3 5-8 7-9 3-10 1Z',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  left: 'm15 6-6 6 6 6',
  sunrise: 'M3 18h18M4 14h2m12 0h2m-8-9v2m-6 1 2 2m10-2-2 2M7 15a5 5 0 0 1 10 0',
  sunset: 'M3 18h18M4 14h2m12 0h2M7 15a5 5 0 0 1 10 0M12 3v5m-2-2 2 2 2-2',
  moonrise: 'M3 16h18M17 11.4A6 6 0 1 1 10.6 4.4a4.7 4.7 0 0 0 6.4 7ZM12 22v-4m-1.8 1.8L12 18l1.8 1.8',
  moonset: 'M3 16h18M17 11.4A6 6 0 1 1 10.6 4.4a4.7 4.7 0 0 0 6.4 7ZM12 18v4m-1.8-1.8L12 22l1.8-1.8',
  github: 'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65s-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2',
  settings: 'M9 4h6l1 3 3 1 2 4-2 4-3 1-1 3H9l-1-3-3-1-2-4 2-4 3-1zm3 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
} as const

export type MobileIconName = keyof typeof paths

export function MobileIcon({ name }: { name: MobileIconName }) {
  return <svg className="mobile-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth={name === 'more' ? 3.5 : 1.65} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}

export function SiteNavigation({ language, active, activeIsPage, mobile = false }:
  { language: Language; active: string; activeIsPage: boolean; mobile?: boolean }) {
  const words = mobileMessages[language]
  const tabs = [
    ['home', '#home', words.home], ['panchanga', '#panchang', words.panchanga], ['eclipse', '#eclipses', eclipseMessages[language].title],
    ['horoscope', '#horoscope', messages[language].horoscope], ['more', '#more', words.more],
  ] as const
  return <nav className={mobile ? 'mobile-nav' : 'site-nav'} aria-label={words.navigation}>
    {tabs.map(([id, href, label]) => <a key={id} href={href}
      aria-current={active === id ? (activeIsPage ? 'page' : 'location') : undefined}>
      {mobile && <span className="mobile-nav-icon"><MobileIcon name={id} /></span>}<span>{label}</span>
    </a>)}
  </nav>
}

export function MobileLink({ href, icon, children }: { href: string; icon: MobileIconName; children: ReactNode }) {
  return <a className="mobile-list-link" href={href}>
    <span className="mobile-list-icon"><MobileIcon name={icon} /></span>
    <span>{children}</span><MobileIcon name="right" />
  </a>
}

export function MoreTools({ language, digits, dailyLocation, repositoryUrl, appearance, onAppearanceChange }:
  { language: Language; digits: Digits; dailyLocation: DailyLocationSelection; repositoryUrl: string; appearance: Appearance; onAppearanceChange: (appearance: Appearance) => void }) {
  const copy = messages[language]
  const words = mobileMessages[language]
  return <AppPage title={words.more} className="more-page">
    <DailyLocationPanel {...dailyLocation} language={language} digits={digits} />
    <a className="panel more-github" href={repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={`${words.sourceCode} — ${copy.githubLink}`}>
      <span className="mobile-list-icon"><MobileIcon name="github" /></span>
      <span><strong>{words.sourceCode}</strong><small>{words.sourceCodeNote}</small></span>
      <MobileIcon name="right" />
    </a>
    <div className="more-groups">
      <section aria-labelledby="more-tools">
        <h2 id="more-tools">{words.tools}</h2>
        <div className="panel mobile-link-list">
          <MobileLink href={withBackLink('#clock', '#more')} icon="clock">{words.clock}</MobileLink>
          <MobileLink href="#planets" icon="planets">{copy.positions}</MobileLink>
          <MobileLink href={withBackLink('#ghati', '#more')} icon="ghati">{ghatiMessages[language].nav}</MobileLink>
        </div>
      </section>
      <section aria-labelledby="more-preferences">
        <h2 id="more-preferences">{words.preferences}</h2>
        <div className="panel mobile-link-list">
          <MobileLink href="#settings" icon="settings">{copy.settings}</MobileLink>
          <MobileLink href="#calculations" icon="horoscope">{copy.calculationConventions}</MobileLink>
        </div>
        <div className="panel mobile-inset more-appearance">
          <AppearanceOptions copy={copy} appearance={appearance} onChange={onAppearanceChange} labelled />
        </div>
      </section>
    </div>
    <section className="panel mobile-inset more-times" aria-labelledby="more-times">
      <h2 id="more-times">{words.timesTitle}</h2>
      <dl>
        {words.times.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{localizeDigits(how, `${language}-IN-u-nu-${digits}`)}</dd></div>)}
      </dl>
      <p className="more-times-source"><a href={conventionSources.validation} target="_blank" rel="noopener noreferrer">
        {conventionMessages[language].sources.validation}<MobileIcon name="right" /></a></p>
    </section>
    <footer className="mobile-note mobile-more-footer">
      <p>{copy.privacyLocalCalculations}</p>
      <div><a href={`${repositoryUrl}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer">{copy.license}</a></div>
    </footer>
  </AppPage>
}
