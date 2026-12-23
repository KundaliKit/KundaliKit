# Monthly outlook (proof of concept)

The **Outlook** tab of a horoscope report shows 12 months at a time. It is on screen only and is left out of print and PDF. This page lists every rule and number behind it, so an astrologer can check and correct them.

## Three layers

| Layer | Question it answers | Weight |
| --- | --- | --- |
| Birth chart | What is possible? | 0.20 |
| Vimshottari period | Which chapter is running? | 0.45 |
| Transits (Gochara) | What stirs it this month? | 0.35 |

## When a month is read

Every month is read at local noon on its **1st**, in the birthplace time zone: the transit signs, retrograde state, Vedha and the running Dasha, Bhukti and Pratyantar. A planet or period that changes later (up to noon on the next 1st) is listed under "Changes this month" and counts from the next month; a change before noon on the 1st is already in that month's reading. In the month of birth the periods are read from the birth instant, while the transits are still those of the 1st. The planet tracks show the same readings, one column per month. The Moon's Vedha is left out, because the Moon changes sign about every two days.

## Rashi Motion

Open **Outlook → Rashi Motion** to see all nine grahas, including the Moon. The current month opens live. Other months open at local noon on the first day. Select a planet, drag the timeline or play through the selected calendar month. The clock uses the birthplace time zone and displays the UTC offset, including during repeated hours. Playback stops at the end of the month. Press Play again to restart.

Each frame uses the horoscope's ayanamsa at the displayed instant. The angle from Earth shows the sidereal longitude. Planet sizes and distances are illustrative, and nearby markers move apart along their rays. Signs run counterclockwise. **Birth Lagna** fixes house 1 at the birth ascendant sign on the left. **Rising Lagna** aligns the current ascendant at the birthplace with the left pointer. Its whole sign is house 1. The adjoining Kundali uses the selected reference, and the Moon count always starts at the natal Moon sign.

Playback leaves the monthly scores, Wheel and Kundali snapshots unchanged.

## Scores

Each of seven life areas is scored from −1 to +1. **Overall** is the average of the seven. Bands: ±0.05 for supportive or careful, ±0.15 for very supportive or extra care.

| Area | Houses from Lagna (relevance) | Significators |
| --- | --- | --- |
| Career | 10 (1), 6 (0.5), 11 (0.4) | Saturn, Sun |
| Money | 2 (1), 11 (1), 9 (0.3) | Jupiter |
| Relationships | 7 (1), 5 (0.3), 2 (0.3) | Venus |
| Wellbeing | 1 (1), 6 (0.7), 8 (0.7) | Sun, Moon |
| Home | 4 (1), 2 (0.4) | Moon, Mars |
| Learning | 5 (1), 4 (0.5), 9 (0.4) | Mercury, Jupiter |
| Travel and faith | 9 (1), 12 (0.7), 3 (0.3) | Jupiter, Ketu |

## Rules and their sources

Verify source references against your own edition.

- **Transit houses from the Moon, with Vedha:** Phaladeepika, chapter 26. Sun–Saturn and Moon–Mercury do not obstruct each other. Rahu and Ketu use the Sun's houses and have no Vedha.
- **Which lordships help or harm, natural friendships, aspects:** Brihat Parashara Hora Shastra, including Yogakaraka and Kendradhipati.
- **Ashtakavarga:** the app's existing Parashara tables.
- **Sade Sati, Ardhashtama Shani, Chandrashtama:** later tradition.
- **Double transit (✦):** K. N. Rao's modern technique. It is shown but does not change a score.

## How a period lord is judged for an area

Each of the area's houses gets one value, averaged by the relevance above:

| The lord, at birth | Value |
| --- | --- |
| Rules the house | +0.5 (wellbeing, 6th or 8th: −0.3, or 0 for the Lagna lord, and for the Sun or Moon with the 8th) |
| Sits in it | +0.5; a malefic −0.2; wellbeing, 6th or 8th: −0.3 |
| Aspects it | +0.3; a malefic −0.2 |
| Is 6th, 8th or 12th from it | −0.35 |
| Otherwise | 0 |

Half of the lord's functional quality for this Lagna is added, and for a significator of the area, 0.3 of its strength of placement and dignity. Rahu and Ketu take the houses their sign lord rules.

How much a lord or a transit counts for an area: 0.15 for any, plus the relevance of the area house it occupies or rules (0.6 of it for an aspect), plus 0.4 if it is a significator, at most 1.15.

The birth chart layer rates each area house by the condition of its lord, averaged with the sign's Sarvashtakavarga total as (total − 28) ÷ 10.

## Numbers chosen by the app

None of these come from a text. They are in [gochara.ts](../src/astro/gochara.ts) and [outlook.ts](../src/astro/outlook.ts).

- Placement, dignity and combustion points.
- Transit values: favourable +0.7; unfavourable −0.4; heavier for Saturn in 1, 2, 4, 8, 12 and Mars in 8; 0 when obstructed. Each Ashtakavarga point above or below 4 adds or removes 0.1.
- Planet weights: Saturn and Jupiter 3; Rahu, Ketu and Mars 1.5; Sun, Venus and Mercury 1.
- Period weights: Dasha 0.45, Bhukti 0.35, Pratyantar 0.2.
- A period lord in the 6th, 8th or 12th from the lord above loses 0.25; in the 1st, 3rd, 4th, 5th, 9th, 10th or 11th it gains 0.15.

## Questions for the reviewing astrologer

1. Should the Dasha layer outweigh transits this much?
2. Should Rahu and Ketu follow the Sun's houses (3, 6, 10, 11) or Saturn's (3, 6, 11)?
3. Are the area houses and significators right for your school?
4. Which missing factor matters most: divisional charts (D9, D10), Shadbala, Yogas, reverse Vedha, or Tara Bala?
5. Pick a few past months you know well. Does the outlook agree with what happened?
6. Should Kendradhipati also apply, more weakly, to Mercury and the Moon? (It is applied to Jupiter and Venus.)
7. Should a weak 6th or 8th lord be read as protective (Viparita)? (It is not.)
8. Over many birth charts, about half the months come out favourable, 30% mixed and 20% careful; the Dasha layer leans positive and transits lean negative. Does that match your experience?

## Command line

```sh
npm run --silent cli -- outlook --date 2000-01-01 --time 13:30 --lat 12.97 --lon 77.59 --from 2027-01 --months 12
```
