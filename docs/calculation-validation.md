# Calculation validation

Run the tests and the evaluation from the repository root.

```sh
npm test
npm run eval:calculations
npm --silent run eval:calculations -- --json
```

The evaluation reports the observed error, tolerance, and worst fixture for each quantity. The JSON output includes expected and actual values for every check. An unlocated transition, a non-finite result, or a difference outside its tolerance fails the command. Tests and evaluations run offline using the checked-in fixtures.

## Calculation conventions

The app accepts signed decimal coordinates and resolves the local date and time to UTC using the selected zone. Supported years are 1800–2199. Planetary longitudes wrap around 0°, and direction of motion is calculated across that boundary. A planet’s Bhava is assigned using the house boundaries, with the axes kept in order at polar latitudes.

Vimshottari periods use a 365.25-day year, elapsed time from the birth instant, and the full-precision sidereal Moon longitude. Each end is the next period’s start. Transition times are displayed in the birth time zone. The schedule completes the first major period that passes 100 years after birth. Small differences in longitude or birth time can change a placement or Dasha date near a boundary.

Panchanga values describe the entered moment, and its weekday uses the local civil date. A horoscope also shows the civil weekday and its lord. Birth Hora, Kaala, Mandi, and the CLI's `vedicWeekday` and `weekdayLord` fields use the sunrise-based convention described below.

## Ephemeris and time standards

- **Sun, Moon, and planets.** Sidereal reports use geometric geocentric positions. The calculator takes the Moon's geocentric vector and subtracts Earth's heliocentric vector from the heliocentric vectors of the Sun and planets at the same instant. It converts those vectors to ecliptic longitudes and subtracts nutation and the mean-equinox ayanamsa. Planetary direction uses positions one minute on either side of the entered instant. The JPL tropical benchmark uses apparent geocentric longitudes of date with light-time and aberration corrections. [Astronomy Engine JavaScript API](https://github.com/cosinekitty/astronomy/tree/master/source/js)
- **N. C. Lahiri.** The default mean ayanamsa in degrees is `22.460148 + 1.396042 t + 0.000308 t²`, where `t` is Julian centuries from 1899 December 31 at 12:00 UT.
- **Visha and Amrita Ghati.** Each window starts at a fixed number of sixtieths into its nakshatra and lasts four sixtieths of that nakshatra's duration, so it is longer or shorter than 96 minutes as the Moon moves. Mula has two Visha starts, 20 and 56. A birth report lists the windows starting between its geometric sunrise and the next, and any window containing the birth. The Visha values follow [Drik Panchang's Nakshatra Thyajyam table](https://www.drikpanchang.com/tutorials/panchang-utilities/nakshatra-thyajyam.html), which gives Mula only the start at 56; the start at 20 also appears on Drik's daily pages. The [Drik Panchang daily times](../test/fixtures/validation/drik-nakshatra-windows.json) for Bengaluru agree within 90 seconds for all 27 Amrita values and for the Visha values of every nakshatra except Mrigashira, which rests on the table alone. This shows that the report matches Drik Panchang, not that these are the only traditional values: other published tables differ for some nakshatras.
- **True Lahiri / Chitrapaksha.** The calculator propagates Spica’s J2000 position using its catalogued proper motion and evaluates its geometric geocentric longitude of date with parallax. The ayanamsa is the star’s mean-equinox longitude minus 180°, placing geometric Spica at the midpoint of Chitra (0° Libra). A custom preset adds its signed correction to the base ayanamsa evaluated at the same instant. [SIMBAD Spica astrometry](https://simbad.harvard.edu/simbad/sim-id?Ident=Spica), [Swiss Ephemeris True Chitrapaksha definition](https://www.astro.com/swisseph-download/doc/swisseph.pdf#page=38)
- **Lunar nodes.** Rahu is the mean ascending node calculated from the Terrestrial Time polynomial in equation 5.19. Ketu is exactly 180° opposite. [US Naval Observatory Circular 179](https://aa.usno.navy.mil/downloads/Circular_179.pdf#page=60)
- **Time conversion.** From 1972 onward, Terrestrial Time equals UTC plus the published TAI–UTC offset plus 32.184 seconds. Future dates use the latest published offset, as in Horizons. Before 1972, the calculator approximates the resolved civil instant as UT1 and uses Astronomy Engine's historical ΔT model. Bhava calculations also approximate Earth rotation time using the resolved civil instant. [IERS offset table](https://hpiers.obspm.fr/iers/bul/bulc/Leap_Second.dat), [IERS Bulletin C 72](https://datacenter.iers.org/data/html/bulletinc-072.html), [Horizons time conventions](https://ssd.jpl.nasa.gov/horizons/manual.html#time)
- **Bhava axes.** The calculator removes the equation of the equinoxes from Greenwich apparent sidereal time and adds the observer’s longitude. With that local mean sidereal time and the mean obliquity of date, it finds the intersections of the ecliptic with the horizon and meridian. It subtracts the selected mean ayanamsa and divides the four arcs into thirds for Bhava midpoints. Starts are halfway between consecutive midpoints.
- **Horizon events.** The calculator searches from the start of the selected local civil date up to the start of the next local civil date. It uses the resolved time zone, including named-zone clock changes and fixed offsets. Events are topocentric upper-limb crossings for a level horizon at sea level with standard refraction. Local terrain, observer elevation, and weather can change observed times. [U.S. Naval Observatory rise and set definitions](https://aa.usno.navy.mil/faq/RST_defs), [Astronomy Engine SearchRiseSet](https://github.com/cosinekitty/astronomy/tree/master/source/js#searchrisesetbody-observer-direction-datestart-limitdays-metersaboveground--astrotime--null)
- **Tithi calendar.** Each tithi begins when the geometric geocentric Moon–Sun longitude difference reaches a multiple of 12°. The ayanamsa cancels in the difference. The calendar brackets every crossing, including the wrap through 0° at new moon, then assigns it to a date in the selected time zone. Day labels use local upper-limb sunrise, or the start of the civil date when there is no sunrise. The phase graphic uses the illuminated fraction computed from the Sun–Moon–Earth angle. [IMD calculation notes](https://packolkata.imd.gov.in/panchang/en/explanation), [NASA Moon phases](https://science.nasa.gov/moon/moon-phases/)

## Astronomical references

| Reference | Checked-in material | What it validates |
| --- | --- | --- |
| [NASA JPL Horizons manual](https://ssd.jpl.nasa.gov/horizons/manual.html) and [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) | [JPL longitude samples](../test/fixtures/validation/jpl-horizons.json) | Apparent geocentric ecliptic-of-date longitudes for the Sun, Moon, Mercury, Venus, Mars, Jupiter, and Saturn. Twelve instants cover the endpoints of the supported date range, the change of century, and a modern eclipse date. |
| [Swiss Ephemeris documentation](https://www.astro.com/swisseph/swisseph.htm) and [programming interface](https://www.astro.com/swisseph/swephprg.htm) | [Swiss Ephemeris samples](../test/fixtures/validation/swiss-ephemeris.json) | Six Kundalis across True Lahiri and Raman validate birth UTC, ayanamsa, sidereal positions and motion, mean obliquity and local sidereal time, Lagna, and Bhavas. Eight True Lahiri transitions validate nakshatra, yoga, Moon sign, and solar ingress. |
| India Meteorological Department, Positional Astronomy Centre. [Rashtriya Panchang, Agrahayana, Saka 1948](https://packolkata.imd.gov.in/panchang/en/agrahayana) and [calculation notes](https://packolkata.imd.gov.in/panchang/en/explanation) | [Published Panchanga transitions and horizon events](../test/fixtures/validation/imd-panchanga.json) | Six tithi and karana transitions and twelve horizon events from three dates at the IMD central station. Tithi and karana depend on the Moon–Sun longitude difference, which cancels the ayanamsa. |
| [U.S. Naval Observatory daily Sun and Moon data](https://aa.usno.navy.mil/data/RS_OneDay) and [API](https://aa.usno.navy.mil/data/api) | [USNO rise and set samples](../test/fixtures/validation/usno-rise-set.json) | Nine local dates cover both hemispheres, 23- and 25-hour dates, a midnight clock change, polar daylight, and days with zero or two events of the same type. |

### Reference settings

- **JPL Horizons.** Send the fixture’s parameters to its API endpoint, with `COMMAND` set to the listed target ID. Supply the sample timestamps as a quoted calendar `TLIST` in UT. Use `ObsEcLon` from the records between `$$SOE` and `$$EOE`. Quantity 31 is apparent and airless at the Earth center with the default settings used here. Compare it with the calculator’s apparent tropical longitudes. The fixture records the source solutions for each body. Request one body at a time under the [JPL API fair use policy](https://ssd-api.jpl.nasa.gov/doc/).
- **Swiss Ephemeris.** The fixture uses Swiss Ephemeris 2.10.03 and the Moshier ephemeris. Convert each recorded UTC instant to a Gregorian Julian day with `julday` and select the recorded sidereal mode with `set_sid_mode`. Compute TT by adding the recorded offset in days from 1972 onward, or Swiss Ephemeris `deltat` for earlier samples. Apply the fixture’s Raman flags to `calc` for the Raman Kundalis, with `MEAN_NODE` for Rahu. Pass the original Julian day to `calc_ut` with `ECL_NUT` and `FLG_NONUT` and take the mean obliquity from result index 1. Pass that angle and zero nutation to `sidtime0`, then add east longitude divided by 15 and wrap to 24 hours. For houses, pass the original Julian day to `houses_ex` with `O` for the Porphyry divisions used as Bhava midpoints and `S` for Sripati boundaries. Take Ascendant from the returned axes and omit the unused first cusp entry. The benchmark uses latitudes below the polar circle. [pysweph 2.10.3.6](https://pypi.org/project/pysweph/2.10.3.6/)
- **IMD.** The transition fixture records the almanac’s printed date, ending time, and ending category. For example, `26:38` on November 22 means November 23 at 02:38 IST. The evaluator applies the recorded +05:30 offset, checks the categories on both sides, and locates the app’s transition to a one-second bracket. The rise and set rows use the central station at 23°11′ N, 82°30′ E. IMD uses 31′ of horizontal refraction in its solar table. Astronomy Engine and USNO use the standard 34′. [IMD calculation notes](https://packolkata.imd.gov.in/panchang/en/explanation), [USNO rise and set definitions](https://aa.usno.navy.mil/faq/RST_defs)
- **True Lahiri benchmark.** Set Swiss Ephemeris mode `SIDM_TRUE_CITRA` (27) and call `get_ayanamsa_ex` at TT with `FLG_MOSEPH | FLG_NONUT | FLG_TRUEPOS`. For geometric mean-equinox planetary longitudes and speeds, use the Raman planet flags without `FLG_SIDEREAL` and subtract the geometric offset and its rate, sampled at TT ±0.01 day. For houses, use the Raman house flags without `FLG_SIDEREAL` and subtract the offset from the cusps and Ascendant. For the eight sidereal transitions, bracket the corresponding almanac event within two hours on each side. Use the Swiss True Lahiri Sun and Moon longitudes to find the first second in the new interval. Nakshatra uses the Moon’s longitude and yoga uses the Sun–Moon longitude sum modulo 360°, both in 13°20′ intervals. Sign changes use 30° intervals. The almanac’s own sidereal origin is defined at a reference epoch, so its published times serve to locate these events. [Swiss Ephemeris programming interface](https://www.astro.com/swisseph/swephprg.htm), [IMD calculation notes](https://packolkata.imd.gov.in/panchang/en/explanation)
- **USNO.** Pass each fixture’s `date`, `coords` as latitude and longitude, and `tz` in hours to the `rstt/oneday` endpoint. Its published offset is the one in effect at the listed events. Compare those events with the app’s search over the complete local date in the fixture’s named or fixed zone. Compare both event count and time, including a fixture with two Moon sets on one civil date.

### Tithi calendar regression cases

The December 2026 calendar tests compare six sunrise tithis and seven transitions against the Rashtriya Panchang central station with a two-minute tolerance. The labels agree and the times differ by at most 63 seconds. The cases include two transitions on one local civil date and published hours above 24. Four geometric new and full moon boundaries agree with Swiss Ephemeris within two seconds, with a five-second tolerance. Three hourly Moon illumination samples from NASA SVS are checked within 0.03 percentage points. Civil-date regressions cover a skipped date in Samoa, 23- and 25-hour days, and a tithi change during a repeated evening after a rollback across midnight in St. John’s. [IMD Agrahayana 1948](https://packolkata.imd.gov.in/panchang/en/agrahayana), [Swiss Ephemeris programming interface](https://www.astro.com/swisseph/swephprg.htm), [NASA SVS hourly Moon data for 2026](https://svs.gsfc.nasa.gov/vis/a000000/a005500/a005587/mooninfo_2026.json)

### Birth details regression cases

The pre-dawn regression case uses 1983-03-31 at 01:28 UTC+05:30 at 74°50′23″ N and 14°36′44″ E. The March 30 sunrise and sunset agree with the reference within three seconds. The app derives Wednesday as the Vedic weekday, Moon in Aries for Hora, Mercury in Taurus for Mahakala Hora, and Sun and Mercury for the two Kaala rulers. The reference ayanamsa of 23°36′26.94″ agrees with geometric True Chitra from Swiss Ephemeris. The four phase percentages agree with the reference within 0.2 percentage points.

- **Birth timing.** This report uses the geometric solar center at a level horizon. The day starts at sunrise and its 24 Horas span consecutive sunrises. The 5-minute signs divide each Hora into twelve equal parts, starting from its ruler’s day or night sign. Kaala divides daylight and darkness into eight intervals each. Mahakala Hora uses 06:00 local mean time and Mahakala Kaala uses 06:00 on the civil clock. One ghati is 24 minutes. [P. V. R. Narasimha Rao’s timing lesson](https://www.parasara.net/learn/kala-hora-abhijit-muhurta-l63)
- **Mandi.** Divide the geometric sunrise-to-sunset interval or the sunset-to-next-sunrise interval into eight equal portions. The first seven follow weekday order from the day's lord in daylight and from the fifth lord at night. A birth before sunrise uses the preceding Vedic weekday. The sidereal Ascendant at the midpoint of Saturn's portion gives Mandi's longitude and divisional placements. Mandi is available when the required solar crossings exist. [Sanjay Rath, *Introduction to Vedic Astrology*](https://www.panchanga.lv/wp-content/uploads/2020/06/Introduction-to-Vedic-Astrology-Sanjay-Rath.pdf#page=93)
- **Lunar month and year.** The Amanta months start at new moon. The Sun’s sidereal sign at the conjunction gives the month, with Pisces giving Chaitra. A repeated sign identifies the Adhika month and the following Nija month. The 60-name lunar year begins with Chaitra. Regression cases include Nija Phalguna in Dundubhi and the IMD’s two Jyeshtha months in Parabhava. [IMD regional calendars](https://packolkata.imd.gov.in/panchang/en/regional-calendars), [IMD year names](https://packolkata.imd.gov.in/panchang/en/eras)

### Daily Panchang facts

- **Kali and Shaka years.** The Shalivahana Shaka year is the Gregorian year of the Chaitra new moon minus 78. The Kali year is that year plus 3101. Both are completed-year counts that advance with the lunar year at Ugadi, so Kali minus Shaka is always 3179. The IMD eras page lists Saka 1948 and Kali 5127 for December 2026. Some forwarded messages print one more for each. [IMD eras](https://packolkata.imd.gov.in/panchang/en/eras)
- **Ayana and Ritu.** Ayana follows the sidereal Sun: Makara through Mithuna is Uttarayana and Karka through Dhanus is Dakshinayana, so it changes at the Sankrantis. Ritu follows the lunar month in pairs, from Vasanta (Chaitra and Vaishakha) to Shishira (Magha and Phalguna). Tests check the Ugadi year changes for 2025, 2027 and 2028, the January and July 2026 Sankrantis, and the December 2026 and February 2027 month boundaries.
- **Daily periods.** Rahu Kala, Yamaganda and Gulika Kala are one eighth of the apparent sunrise-to-sunset day, chosen by weekday from the classical tables. Abhijit is the eighth of fifteen day muhurtas. Brahma Muhurta is the second-last fifteenth of the preceding night. The Bengaluru, Friday 18 December 2026 case agrees with [Drik Panchang](https://www.drikpanchang.com/panchang/day-panchang.html?date=18/12/2026&geoname-id=1277333) within a minute, and a weekday test checks all seven tables. The Vedic Clock lists the same periods and muhurtas from the apparent horizon, so Rahu Kala, Yamaganda, Gulika and Abhijit match the card to the second; only its dial, Ghati and Horas count from geometric sunrise.

## Which sunrise each feature uses

Two horizons are in use. **Apparent** is the upper edge of the Sun or Moon meeting the horizon, with standard refraction (Astronomy Engine `SearchRiseSet`), as in printed almanacs. **Geometric** is the centre of the Sun crossing a level horizon (`SearchAltitude` at 0°), which the reference birth report uses. The geometric sunrise is about 3–4 minutes later than the apparent one at Indian latitudes, and the geometric sunset about as much earlier.

| Feature | Horizon | Code |
| --- | --- | --- |
| Sunrise, sunset, moonrise and moonset shown on the card, calendar, birth facts and CLI | Apparent | `src/astro/rise-set.ts` |
| Rahu Kala, Yamaganda, Gulika Kala, Abhijit and Brahma Muhurta on the Panchanga card, day timeline and report | Apparent | `dailyPeriodsFor` in `src/astro/panchanga-moment.ts` |
| Vedic Clock muhurtas, Rahu Kala, Yamaganda and Gulika | Apparent | `apparent` in `src/astro/day-segments.ts` |
| Vedic Clock dial, 24 Horas and the clock’s sunrise and sunset readings | Geometric | `src/astro/day-segments.ts` |
| Ghati and Vighati, Janma Ghati and the Ghati converter | Geometric | `src/astro/geometric-sunrise.ts` |
| Vedic weekday used for a birth, birth Hora and birth Kaala (eight portions of the geometric day or night) | Geometric | `calculateBirthTiming` in `src/astro/birth-panchanga.ts` |
| Mandi (midpoint of Saturn’s portion, which sets its ascendant and house) | Geometric | `src/astro/upagraha.ts` |
| Birth Tithi, Nakshatra, Yoga, and Karana “at sunrise” and their change times | Geometric | `calculateBirthPhaseTiming` in `src/astro/tithi.ts` and `calculateBirthSiderealTiming` in `src/astro/nakshatra-timing.ts` |
| Month calendar: the Tithi, Moon phase and illumination assigned to each day | Apparent sunrise, or noon of a day without one | `src/astro/panchanga-calendar.ts` |
| Panchanga card facts (Tithi, Nakshatra, Yoga, Karana, Kali and Shaka years, Ayana, Ritu) | No sunrise: the shown moment, which is now for today and local noon for other dates | `calculatePanchangaMoment` |
| Planetary positions, ascendant, houses and divisional charts | No sunrise: the birth instant, resolved from the local date, time and time zone | `generateHoroscope` in `src/astro/horoscope.ts` |
| Mahakala Hora and Mahakala Kaala | Clocks, not sunrise: 06:00 local mean solar time and 06:00 civil time | `calculateBirthTiming` |
| Eclipse visibility (Moon above the horizon) | Refracted altitude above 0° | `src/astro/eclipses.ts` |

Known differences between the two: Mandi sits at the midpoint of Saturn’s portion, which is the same eighth as Gulika Kala, but Mandi counts from geometric sunrise and the displayed Gulika Kala from apparent sunrise, so the two midpoints are about 3 minutes apart. A birth between the apparent and geometric sunrise belongs to the previous Vedic weekday, while an almanac that starts the day at apparent sunrise would give it to the new one.

## Classical calculation references

These cases check the rules using fixed zodiac longitudes or signs. They exercise placement and period arithmetic without introducing uncertainty from the ephemeris.

| Check | Source and worked material |
| --- | --- |
| Nakshatra, Pada, D9 and selected D10 placements | Jatakaveda’s [published zodiac longitudes and padas](https://jatakaveda.com/library/study/nakshatras-in-a-chart/) and [worked D9 and D10 example](https://jatakaveda.com/library/study/divisional-charts/#the-example-chart-in-the-navamsa). |
| Divisions D1, D3, D7, D9, D10, D12, D16 and D30 | *Brihat Parashara Hora Shastra*, [chapter 6](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-6), with two hand-worked longitudes. The [Trimsamsa reference](https://srath.com/jyoti%E1%B9%A3a/varga/trimsamsa-d-30-chart/) documents the odd and even D30 assignments. The 84 D7 boundaries and 108 Pada boundaries also have exact regression checks. |
| Unreduced Ashtakavarga | *Brihat Parashara Hora Shastra*, [chapter 66](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-66), with [the contributor tables compared by text](https://sanatans.in/tools/ashtakavarga). Tests use the placements and shared Sun and Saturn rows of the [published worked example](https://jatakaveda.com/library/study/ashtakavarga/#all-seven-tables-and-the-total), with Parashara's Moon and Venus contributions in the sign totals. |
| Vimshottari Dasha and Bhukti | *Brihat Parashara Hora Shastra*, [chapter 46](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46) for the lord sequence and remaining balance and [chapter 51](https://www.astrosumitbajaj.com/wp-content/uploads/2020/04/Brihat-Parasara-Hora-Shastra.pdf#page=91) for the subperiod proportions. The tested dates use the app’s documented 365.25-day year. Venus/Venus takes 1,217.5 app days. Halfway through Swati, nine Rahu years remain and the current Mercury Bhukti has 1.5 years left. |

The [bilingual Parashara edition catalogue](https://ci.nii.ac.jp/ncid/BA89535180), [IGNCA Jyotish manuscript catalogue](https://ignca.gov.in/divisionss/kalanidhi/reference-library/print-material/a-descriptive-catalogue-of-microfilmed-manuscripts/), [1955 Calendar Reform Committee report catalogue](https://opac.niscpr.res.in/bib/23457), and [B. V. Raman’s *A Manual of Hindu Astrology*](https://openlibrary.org/books/OL19708395M/A_manual_of_Hindu_astrology) provide historical and bibliographic context.

## Tolerances and measured results

The tolerances are regression limits for these recorded cases. Angular errors are measured on the shortest arc across 0°.

| Quantity | Regression limit | Largest observed error |
| --- | ---: | ---: |
| JPL Sun, Moon, and five planets | 0.25′ | 0.164′, Saturn |
| Swiss Ephemeris sidereal longitudes, including mean Rahu | 0.5′ | 0.21′, Mercury |
| Swiss Ephemeris Raman ayanamsa | 0.5′ | 0.16′ |
| Swiss Ephemeris True Lahiri ayanamsa | 0.05″ in dedicated checks | 0.007″ |
| Swiss Ephemeris Moon longitude in True Lahiri | 0.25′ | 0.09′ |
| Swiss Ephemeris Lagna, Bhava starts and midpoints | 0.25′ each | 0.16′, Lagna and adjacent Bhava divisions |
| Swiss Ephemeris mean obliquity and local mean sidereal time | 0.02′ each, with sidereal time expressed as an angle | 0.012′, local mean sidereal time |
| Swiss Ephemeris UTC conversion and motion classification | Exact for sampled positions with reference speed of at least 0.02° per day for motion | All checked cases agreed |
| IMD tithi and karana transitions | 2 minutes | 57 seconds, Kaulava ending |
| Swiss Ephemeris True Lahiri transitions | 2 minutes | 6 seconds, Sun entering Sagittarius |
| IMD rise and set times | 2 minutes | 49 seconds, moonset |
| USNO rise and set times | 1 minute, with exact counts | 30 seconds, sunset |

All 428 comparisons pass. The largest JPL difference is 0.164′ across 84 samples. The updated Bhava calculation reduced the largest house or Ascendant difference from 0.56′ to 0.16′. All 312 angular checks are within 0.3′, half of the 0.01° display step. Adjacent angular divisions and Dasha dates can be sensitive even when a regression check passes.

Four [synthetic reference Kundalis](../test/fixtures/horoscope-reference.json) check Kundali assembly and the rules applied to fixed longitudes. The independent fixtures sample the supported years and selected events. Accuracy between the sampled dates, near planetary stations, and for polar Bhava conventions still needs broader measurement.
