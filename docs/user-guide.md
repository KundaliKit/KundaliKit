# Using Kundali Kit

## Install for offline use

Open Kundali Kit while connected and select the download icon in the header.

- On Android, wait for **Ready to use offline**. Choose **Install App** in Kundali Kit or use **Install App** or **Add to Home Screen** in the browser menu.
- On iPhone, use Safari’s **Share → Add to Home Screen** with **Open as Web App** enabled. Open Kundali Kit from the home screen while connected. In the header, check **Offline Access** for **Ready to use offline**. The home screen app has its own saved preferences and places on iPhone.

After setup, horoscopes, Panchanga, the calendar, Ghati & Vighati, and Sky Explorer work offline. While Kundali Kit is open and connected, it checks for a new version at most once every 24 hours. When a new version is ready, choose **Refresh** when you’re ready to leave your current report. Clearing the app’s site data requires another online setup.

## Generate a report

Choose **Horoscope** or **Panchanga** and enter a date, local time, and place. **Generate for Now** uses the current minute at your default saved place. Birth details stay in memory for the current page. Settings retain the default language, digits, date format, ayanamsa, and saved places in browser storage.

The web app defaults to a 12-hour clock with AM and PM. Choose **Settings → Time Format → 24-hour** to use 24-hour time for input, reports, and the calendar.

Choose **Ghati & Vighati** from the top-right dropdown to see the current local clock time and the elapsed Ghati and Vighati for your default saved place. The converter accepts a local date and time or a sunrise date and a Ghati and Vighati reading. Both directions use geometric sunrise. One Ghati is 24 minutes, and one Vighati is 24 seconds. Clock-to-Ghati conversion rounds to the nearest Vighati.

A horoscope includes D1, D3, D7, D9, D10, D12, D16, and D30, Bhava Chalit, planetary and Bhava positions, Ashtakavarga, and Vimshottari Dasha with Bhukti dates. Choose a South or North Indian Kundali layout in Settings. **Print** starts with Birth Details. Rasi Kundali (D1) and Navamsa Kundali (D9) share page one when space allows or move together to page two. Family details appear in Birth Details when provided. Planetary positions follow the two charts. The Bhava positions table sits with the Bhava Chalit Kundali, and the divisional placements table precedes the divisional Kundalis. Ashtakavarga and Vimshottari Dasha follow the charts. Birth Details shows the calendar weekday of the birth date, which changes at midnight, and adds the Vedic weekday when the two differ. It gives the Shaka and Kali years, the Sun's nakshatra, and the Tithi, Nakshatra, Yoga, and Karana at sunrise with their change times in clock time and ghati. Visha and Amrita Ghati show when each window starts, and say so if the birth falls inside one. Parama ghati is the full duration of the birth nakshatra, and eshya is the part left after birth. Eshya is measured in time, while the percentage remaining and the Dasha balance use the Moon's longitude, so the proportions differ slightly. For births before dawn, Hora, Kaala, Mandi, and Janma Ghatis are reckoned from the preceding sunrise.

Birth Details shows the Tithi, Nakshatra, Yoga and Karana at geometric sunrise alongside their values at birth. Each shows the time the birth phase began if there was a change after sunrise, or the next change otherwise. Ghati and vighati readings are truncated, as on a clock, so they match the Ghati calculator and the Vedic Clock. The opening Dasha balance includes its end time and the 365.25-day Dasha year. The Navamsa chart shows the Lagna five minutes earlier and later when either differs from the Lagna at the entered time.

Panchanga shows the civil weekday, lunar day (tithi), nakshatra and pada, yoga, Moon sign, paksha, and karana at the entered time. Rise and set times, including geometric sunrise, use the selected local date. Ghati and Vighati count from the preceding geometric sunrise to the entered time. Before dawn, the report shows the date and time of the sunrise used for that count. The [calculation conventions](calculation-validation.md#calculation-conventions) describe how these values are calculated.

The horoscope’s **Dasha** tab shows a Bhukti table for each Dasha, with start and end times in the birth time zone. **Dasha System** appears when the chart qualifies for Ashtottari. The PDF keeps the Ashtakavarga points table and charts together on a dedicated page and includes Bhukti dates for each available system.

## Panchanga Calendar

Choose **Calendar** from the report selector to browse Gregorian months from 1800 to 2199. The calendar starts with the calculator’s location. Under **Calendar Location**, choose a saved place or enter coordinates, and optionally override its time zone.

Each date lists its lunar days and their pakshas, starting with the lunar day already in progress at midnight. The Moon gains 12° in longitude relative to the Sun during each lunar day. Two changes can produce three lunar day intervals on the same civil date. The time ranges use the location's time zone and your chosen time format. The calendar highlights the lunar day at sunrise, or at the start of the civil date when sunrise is absent. [Rashtriya Panchang calculation notes](https://packolkata.imd.gov.in/panchang/en/explanation)

The Moon image shows the calculated illuminated fraction at sunrise, or at the start of the civil date when sunrise is absent. The image uses a fixed orientation. Its lit side distinguishes waxing from waning. [NASA Scientific Visualization Studio lunar imagery](https://svs.gsfc.nasa.gov/5587/)

Each date also shows its local sunrise, sunset, moonrise, and moonset times. A dash marks an event that does not occur that day. If the same event occurs twice, both times appear.

## Ayanamsas

The default is **N. C. Lahiri**. **True Lahiri / Chitrapaksha**, which places geometric Spica at 0° Libra, and **B. V. Raman** are also available. A default ayanamsa you have already saved, and the base of each custom preset, stay as they are.

In **Settings → Custom Ayanamsas**, name a preset, choose a base, and add or subtract a correction in degrees, arcminutes, and arcseconds. Saved presets appear in both the default and report ayanamsa selectors.

## Places and text entry

Select a saved place or enter a name manually. Paste the coordinates as a latitude and longitude pair. In Settings, you can add places, choose a default, and download the list as JSON. Editing a selected place name clears its coordinates.

The coordinates suggest a time zone, and the date determines its UTC offset. Override the suggestion with an IANA zone or a recorded UTC offset when the place is near a zone boundary, the historical zone differs, or a clock change makes the local time ambiguous.

**Indian births before 1906:** override the time zone. The automatic zone for India is `Asia/Kolkata`, whose history gives every Indian place Kolkata's local time (+05:53) before 1870 and Madras time (+05:21) from 1870 to 1905. Elsewhere in India the clocks usually followed another time. For local mean time, take 4 minutes for each degree of east longitude and enter it as the offset: Mumbai, at 72.88° E, is `+04:52`, about an hour behind the automatic value before 1870. Use the recorded time standard instead if you know it.

**Calcutta and Bombay time after 1906:** `Asia/Kolkata` gives +05:30 from 1906, but Calcutta time (+05:53) is recorded as staying in local use until 1948 and Bombay time (+04:51) until 1955. For a birth recorded in either local time, enter `+05:53` or `+04:51` as the offset.

**Other places before 1970:** some IANA zones are links to another zone and take that zone's history before 1970, so the automatic offset can be wrong for older dates. For example, `Atlantic/Reykjavik` gives +00:00 in 1950, when Iceland used -01:00; `Europe/Amsterdam` gives +00:00 in 1930, when the Netherlands used about +00:20; and `Africa/Dar_es_Salaam` gives +03:00 in 1950, when Tanganyika used +02:45. Check the recorded time standard for older births and enter it as the offset, such as `-01:00`, `+00:20` or `+02:45`. The offset must be written as `+HH:MM` or `-HH:MM`.

The interface and reports use Unicode, with Noto Sans Kannada and Noto Sans Devanagari from Google Fonts. Use your device’s keyboard to enter names and places in the desired script.

## Sky Explorer

Generate a horoscope or Panchanga and open **Sky Explorer**. Select a body on the map or in the dropdown. The readout compares its placement at the selected time with its placement at the report time, using the report’s location and ayanamsa. The explorer is screen-only.

- **3D solar system** shows the Sun, Moon, and planets through Saturn. Drag or use the arrow keys to rotate. Zoom in and use **Follow** to keep a body centred. **True distances** switches from compressed orbits and an enlarged Earth–Moon separation to proportional distances. The spheres are enlarged in both modes. The dashed line connects Earth to the selected body.
- **Zodiac** maps sidereal longitudes to twelve signs and 27 nakshatras. The highlighted arc marks the selected nakshatra. The dashed birth marker helps track movement. Rahu, Ketu, and the Ascendant are available here.
- **Local sky** shows the geometric horizon at the birthplace with north at the top and east on the left. It projects J2000 star positions for the chosen instant. Stellar proper motion, atmospheric refraction, and daylight visibility are omitted.

Select the displayed time to jump to a local date. Drag the timeline, step in either direction, or play forward and backward. A one-day step advances 24 elapsed hours. **Birth** returns to the original instant and **Now** shows the current instant in the birth time zone.

The explorer uses Astronomy Engine for planetary vectors and horizon coordinates. The star map uses a subset of XHIP and constellation lines from D3-Celestial. Planet textures are licensed under CC BY 4.0. [Astronomy Engine](https://github.com/cosinekitty/astronomy/tree/master/source/js), [D3-Celestial data](https://github.com/ofrohn/d3-celestial#data), [Solar System Scope textures](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
