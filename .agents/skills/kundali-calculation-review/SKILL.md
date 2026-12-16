---
name: kundali-calculation-review
description: Reviews Kundali Kit changes involving astronomical calculations, Vedic horoscopes, Panchanga, chart placements, and the web, print, or CLI inputs and outputs that represent them. Use for changes to ephemerides, time conversion, ayanamsa, solar events, Ghati and Vighati, grahas, upagrahas, Vargas, Bhavas, Ashtakavarga, or Dasha.
---

# Review Kundali Kit calculations

Read the requested diff, including new files, and follow the affected input through the calculation to its web, print, and CLI outputs. Start with the repository's [calculation conventions and references](../../../docs/calculation-validation.md). Apply the checks that can affect the changed path.

## Time and astronomical events

- Trace civil date, local clock, named time zone or explicit offset, UTC instant, and the time scale used by the ephemeris. Check midnight, historical offsets, short and long civil days, and both DST cases. A repeated clock time has two possible instants. A skipped clock time has no matching instant.
- Identify the solar event used by each feature. Civil-date rise and set times use apparent horizon crossings. Birth timing and Ghati and Vighati use the geometric solar center, with the preceding sunrise for pre-dawn times. Check no-event days, polar intervals, and dates with multiple crossings.
- Check units, rounding, and carry across boundaries. One Ghati is 24 minutes and one Vighati is 24 seconds. For a bidirectional converter, test zero, immediately before the next sunrise, and the round trip through the displayed date and time.
- Match ephemeris references to the intended origin, frame, equinox, and light-time or nutation conventions. Trace the ayanamsa and any custom correction at the instant where each calculation uses it. Check wraparound and motion near 0°.

## Jyotisha conventions

- Distinguish Panchanga at the selected instant from Panchanga at sunrise. Check the weekday, tithi, paksha, nakshatra and pada, yoga, and karana at transitions. Check whether a local calendar day omits or contains multiple transitions.
- Verify each affected Varga rule at the boundaries, particularly D9 and the unequal D30 divisions. Check sign assignment, the meaning of any printed degree, and Bhava placement separately. Confirm that South and North Indian layouts preserve the same placements.
- Check that an upagraha's name identifies its rule and its computed longitude determines its placement. For the ghati-based rule, test day and night births, the preceding weekday before dawn, and unavailable solar bounds. Check that upagrahas enter the intended charts and tables while the Ashtakavarga inputs follow their documented rules.
- Trace Vimshottari Dasha from the full-precision Moon longitude and the adopted year length. Verify the opening balance, Bhukti order, and adjacent periods meeting at the same instant.

## Evidence and findings

- Use the checked-in JPL, Swiss Ephemeris, IMD, and USNO fixtures for the quantities they cover. Verify classical rule changes against the named text and a worked example. Align a comparison chart's birth inputs and conventions before using it as a reference.
- Use `npm test`, `npm run build`, and `npm run eval:calculations` as relevant. Use `npm.cmd` on Windows if needed. Add a focused repro when the existing suite passes without reaching the changed boundary. Check local numerals, time labels, and print output for affected presentation paths.
- Rank confirmed findings by impact. Give a file and line, the input or condition, the expected and observed behavior, and the governing convention or reference. State what was tested and which material cases remain unverified.
