import AppPage from '../shared/AppPage.tsx'
import type { Digits } from '../settings/settings.ts'
import type { Language } from '../shared/language.ts'
import DailyLocationPanel, { type DailyLocationSelection } from './DailyLocationPanel.tsx'

export default function LocationPage({ title, language, digits, dailyLocation }:
  { title: string; language: Language; digits: Digits; dailyLocation: DailyLocationSelection }) {
  return <AppPage title={title} id="location" className="page-detail">
    <DailyLocationPanel {...dailyLocation} language={language} digits={digits} expanded />
  </AppPage>
}
