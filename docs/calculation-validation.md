# Calculation validation

Run the tests and the evaluation from the repository root.

```sh
npm test
npm run eval:calculations
npm --silent run eval:calculations -- --json
```

The evaluation reports the observed error, tolerance, and worst fixture for each quantity. The JSON output includes expected and actual values for every check. An unlocated transition, a non-finite result, or a difference outside its tolerance fails the command. Tests and evaluations run offline using the checked-in fixtures.

## Ephemeris and time standards

- **Sun, Moon, and planets.** The browser uses Astronomy Engine 2.1.19, which uses VSOP87-based planetary models and Brown's lunar theory. It computes apparent geocentric positions with light-time and aberration corrections. The tropical benchmark uses the true equinox of date. For sidereal reports, the calculator removes nutation in longitude before subtracting the mean Lahiri or B. V. Raman ayanamsa. Planetary direction uses positions one minute on either side of the entered instant. [Astronomy Engine](https://github.com/cosinekitty/astronomy), [JavaScript API](https://github.com/cosinekitty/astronomy/tree/master/source/js), [MIT license](https://github.com/cosinekitty/astronomy/blob/master/LICENSE)
- **Lunar nodes.** Rahu is the mean ascending node calculated from the Terrestrial Time polynomial in equation 5.19. Ketu is exactly 180° opposite. [US Naval Observatory Circular 179](https://aa.usno.navy.mil/downloads/Circular_179.pdf#page=60)
- **Time conversion.** From 1972 onward, Terrestrial Time equals UTC plus the published TAI–UTC offset plus 32.184 seconds. Future dates use the latest published offset, as in Horizons. Before 1972, the calculator approximates the resolved civil instant as UT1 and uses Astronomy Engine's historical ΔT model. Bhava calculations also approximate Earth rotation time using the resolved civil instant. [IERS offset table](https://hpiers.obspm.fr/iers/bul/bulc/Leap_Second.dat), [IERS Bulletin C 72](https://datacenter.iers.org/data/html/bulletinc-072.html), [Horizons time conventions](https://ssd.jpl.nasa.gov/horizons/manual.html#time)

## Astronomical references

| Reference | Checked-in material | What it validates |
| --- | --- | --- |
| [NASA JPL Horizons manual](https://ssd.jpl.nasa.gov/horizons/manual.html) and [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) | [JPL longitude samples](../test/fixtures/validation/jpl-horizons.json) | Apparent geocentric ecliptic-of-date longitudes for the Sun, Moon, Mercury, Venus, Mars, Jupiter, and Saturn. Twelve instants cover the endpoints of the supported date range, the change of century, and a modern eclipse date. |
| [Swiss Ephemeris documentation](https://www.astro.com/swisseph/swisseph.htm) and [programming interface](https://www.astro.com/swisseph/swephprg.htm) | [Swiss Ephemeris samples](../test/fixtures/validation/swiss-ephemeris.json) | Six charts with both Lahiri and Raman. These cover the resolved birth instant, ayanamsa, sidereal planet positions, mean Rahu, direction of motion, Lagna, and Bhava midpoints and starts. |
| India Meteorological Department, Positional Astronomy Centre. [Rashtriya Panchang, Agrahayana, Saka 1948](https://packolkata.imd.gov.in/panchang/en/agrahayana) and [calculation notes](https://packolkata.imd.gov.in/panchang/en/explanation) | [Published Panchanga transitions](../test/fixtures/validation/imd-panchanga.json) | Fourteen Lahiri Tithi, Nakshatra, Yoga, Karana, Moon sign, and Sun sign transitions. The cases include Amavasya to Pratipada, Revati to Ashwini, and times on the civil day after the printed date. |

### Reference settings

- **JPL Horizons.** Send the fixture’s parameters to its API endpoint, with `COMMAND` set to the listed target ID. Supply the sample timestamps as a quoted calendar `TLIST` in UT. Use `ObsEcLon` from the records between `$$SOE` and `$$EOE`. Quantity 31 is apparent and airless at the Earth center with the default settings used here. Compare it with the calculator’s apparent tropical longitudes. The fixture records the source solutions for each body. Request one body at a time under the [JPL API fair use policy](https://ssd-api.jpl.nasa.gov/doc/).
- **Swiss Ephemeris.** The fixture uses Swiss Ephemeris 2.10.03 and the Moshier ephemeris. Convert each recorded UTC instant to a Gregorian Julian day with `julday` and select the recorded sidereal mode with `set_sid_mode`. From 1972 onward, add the recorded TT offset in days for `get_ayanamsa` and `calc`. Earlier samples use `get_ayanamsa_ut` and `calc_ut`. Apply the fixture flags for planetary longitude and speed, with `MEAN_NODE` for Rahu. For houses, pass the original Julian day to `houses_ex` with `O` for Porphyry divisions used as Bhava midpoints and `S` for Sripati boundaries. Take Ascendant from the returned axes and omit the unused first cusp entry. The benchmark uses latitudes below the polar circle. [pysweph 2.10.3.6](https://pypi.org/project/pysweph/2.10.3.6/)
- **IMD.** Each fixture row records the almanac’s printed date, ending time, and ending category. For example, `26:38` on November 22 means November 23 at 02:38 IST. The evaluator applies the recorded +05:30 offset, checks the categories on both sides of the time, and locates the application’s transition to a one-second bracket. IMD publishes these values to the minute. The [Kannada edition](https://packolkata.imd.gov.in/panchang/kn) and [Indian Astronomical Ephemeris listing](https://packolkata.imd.gov.in/iae.php) are additional official references.

## Classical calculation references

These cases check the rules using fixed zodiac longitudes or signs. They exercise placement and period arithmetic without introducing uncertainty from the ephemeris.

| Check | Source and worked material |
| --- | --- |
| Nakshatra, Pada, D9 and selected D10 placements | Jatakaveda’s [published zodiac longitudes and padas](https://jatakaveda.com/library/study/nakshatras-in-a-chart/) and [D9 and D10 worked chart](https://jatakaveda.com/library/study/divisional-charts/#the-example-chart-in-the-navamsa). |
| Divisions D1, D3, D7, D9, D10, D12, D16 and D30 | *Brihat Parashara Hora Shastra*, [chapter 6](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-6), with two hand-worked longitudes. The [Trimsamsa reference](https://srath.com/jyoti%E1%B9%A3a/varga/trimsamsa-d-30-chart/) documents the odd and even D30 assignments. The 84 D7 boundaries and 108 Pada boundaries also have exact regression checks. |
| Unreduced Ashtakavarga | Jatakaveda’s [published seven-planet table and totals](https://jatakaveda.com/library/study/ashtakavarga/#all-seven-tables-and-the-total), which uses *Brihat Jataka* IX.1–7 and cites *Brihat Parashara Hora Shastra*, chapter 66. The tests use its Sun and Saturn rows and all twelve sign totals, ordered from Aries. |
| Vimshottari Dasha and Bhukti | *Brihat Parashara Hora Shastra*, [chapter 46](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46) for the lord sequence and remaining balance and [chapter 51](https://www.astrosumitbajaj.com/wp-content/uploads/2020/04/Brihat-Parasara-Hora-Shastra.pdf#page=91) for the subperiod proportions. The tested dates use the app’s documented 365.25-day year. Venus/Venus takes 1,217.5 app days. Halfway through Swati, nine Rahu years remain and the current Mercury Bhukti has 1.5 years left. |

The [bilingual Parashara edition catalogue](https://ci.nii.ac.jp/ncid/BA89535180), [IGNCA Jyotish manuscript catalogue](https://ignca.gov.in/divisionss/kalanidhi/reference-library/print-material/a-descriptive-catalogue-of-microfilmed-manuscripts/), [1955 Calendar Reform Committee report catalogue](https://opac.niscpr.res.in/bib/23457), and [B. V. Raman’s *A Manual of Hindu Astrology*](https://openlibrary.org/books/OL19708395M/A_manual_of_Hindu_astrology) provide historical and bibliographic context.

## Tolerances and measured results

The tolerances are regression limits for these recorded cases. Angular errors are measured on the shortest arc across 0°.

| Quantity | Regression limit | Largest observed error |
| --- | ---: | ---: |
| JPL Sun, Moon, and five planets | 0.25′ | 0.164′, Saturn |
| Swiss Ephemeris sidereal longitudes, including mean Rahu | 0.5′ | 0.21′, Mercury |
| Swiss Ephemeris Lahiri and Raman ayanamsa | 0.5′ | 0.16′, Raman |
| Swiss Ephemeris Lagna, Bhava starts and midpoints | 2′ each | 0.56′, Bhava midpoint |
| Swiss Ephemeris UTC conversion and motion classification | Exact for sampled positions with reference speed of at least 0.02° per day for motion | All checked cases agreed |
| IMD lunar transitions | 2 minutes | 36 seconds, Shravana ending |
| IMD solar ingress | 2 minutes | 46 seconds early, Sun entering Sagittarius |

All 355 comparisons pass. The largest JPL difference fell from 5.84′ to 0.164′ across the same 84 samples. The IMD solar ingress difference fell from 10 minutes 38 seconds to 46 seconds. Of 288 angular checks, 131 exceeded 0.3′, half of the 0.01° display step. All 131 were Bhava or Ascendant measurements. Adjacent angular divisions and Dasha dates can be sensitive even when a regression check passes.

Four [synthetic reference charts](../test/fixtures/horoscope-reference.json) check houses and the rules applied to fixed longitudes. The independent fixtures sample the supported years and selected events. Accuracy between the sampled dates, near planetary stations, and for polar Bhava conventions still needs broader measurement.
