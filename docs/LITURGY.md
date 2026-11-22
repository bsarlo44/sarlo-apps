# Liturgical data provenance

`src/liturgy/us-2026.json` contains factual date/celebration labels for all 365 days of **2026** in the Roman Rite calendar for U.S. dioceses. It does not contain Scripture text or reading citations. The app links to the general official daily-reading page, https://bible.usccb.org/daily-bible-reading; date-specific URL patterns have not been assumed.

Source: USCCB Secretariat of Divine Worship, _Liturgical Calendar for the Dioceses of the United States of America 2026_, https://www.usccb.org/resources/2026cal.pdf. Source retrieved 2026-11-14. The PDF lists February 2026 emendation (October 9, 2026) and February 2025 emendation (September 5, 2026). File metadata includes the source URL, jurisdiction, calendar year, version, source-text SHA-256, verification date and method.

Validation checks all 365 unique dates, nonempty titles, printed-rank values and known movable/jurisdiction-sensitive fixtures. Factual labels and printed ranks were extracted and reviewed; footnote markers were removed. Rank is null when no rank is explicitly printed rather than inferred from capitalization. Bracketed observances are preserved separately; during Lent they may be commemorations under the rubrics, not automatically obligatory memorials. May 14 and May 17 preserve the Thursday/Sunday Ascension alternatives. August 15’s 2026 U.S. obligation exception is explicit. Holy days always carry a diocesan qualification. Holy Thursday’s season label notes the evening transition.

**Independent liturgical editorial review is pending before release.** A source-checked extraction is not a guarantee for every local diocesan/parish calendar. The dataset does not include local patronal celebrations or particular calendars. Dates outside the bundled year show “Observance unavailable”; no generic saint API or fabricated future data is substituted.

## Repeatable yearly update

1. Retrieve the latest official USCCB PDF, inspect its publication/emendation notes and confirm redistribution/attribution requirements for your intended release. Do not bundle the PDF or copyrighted readings without permission.
2. With Poppler installed, run `pdftotext -layout YEARcal.pdf YEARcal.txt`.
3. Supply year-specific, source-confirmed season boundaries in a config JSON modeled on `scripts/liturgy-seasons-2026.json`. Do not extrapolate authoritative celebrations from generic saint lists or a recurrence formula.
4. Run `python3 scripts/import-liturgy.py YEARcal.txt YEAR draft.json seasons.json`. This produces a **draft**, never production data. Adapt the parser if the PDF’s layout changes. Extraction can preserve footnotes and jurisdiction alternatives that need editorial handling.
5. Review every label/rank/optional observance against the source. Remove footnote markers, qualify transfers/obligations, check amendments and season boundaries, and record verification metadata. Special rubrical cases require a competent Catholic calendar reviewer.
6. Add a separate immutable year file and import it in the service. Extend the validator to the new year, add Easter/Ash Wednesday/Pentecost/Ascension/obligation fixtures, and verify dates and uniqueness (366 for a leap year).
7. Run `npm run check` and complete editorial review before distributing the new data. Do not mark a draft source-checked or silently serve it as official.

Catalog metadata lives outside the personal database and is excluded from user backups. If a later version uses the reserved SQLite catalog table, preserve provenance and do not mix personal notes into the public factual catalog.

The approved compact Prayer panel shows only season, celebration/weekday title and a prominent Mass readings link. Source, jurisdiction, version and editorial qualifications remain in the bundled dataset and this documentation rather than a dropdown in that panel.
