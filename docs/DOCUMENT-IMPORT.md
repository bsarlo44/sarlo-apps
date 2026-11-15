# Local document import

The first importer is implemented. Open **My Life → Profiles & suggestions → Import documents**. Import reviewed version-1 Steward JSON on any platform; on iPhone, choose PDF/image files through Apple Files. The JSON format is defined and strictly validated in `src/imports/format.ts`. Original documents are not retained or uploaded by Steward.

## Current support and limits

- CARFAX Car Care Safari service-history PDFs: PDFKit extracts full text and a detail-column selection. The deterministic parser preserves dated visits, provider, reported miles or unknown mileage, exact service wording and page references. The left index is excluded; date-coverage validation rejects missing dated cards rather than silently discarding them. These files do not identify VIN/model/year; the user must assign the correct vehicle. Other CARFAX layouts, scanned two-column reports and arbitrary invoice layouts are not verified structured formats.
- Home/property facts: reviewed Steward JSON stores structured fact keys/values and component descriptions with source references. No component installation dates or current conditions are inferred from year built, appraised effective age or a condition rating.
- Other PDF/image documents: PDFKit text extraction or on-device Vision OCR yields a **home reference note only**, explicitly labeled as unparsed. This is not an automatic appraisal/inspection fact extractor. For structured facts, use reviewed JSON. The supplied appraisal excerpt was manually reviewed into a separate setup file.
- Review every group; map to an existing vehicle/home or name a new profile; select entries and acknowledge the assignment. Existing identities, home detail, task completions and routines are preserved. Record conflicts require explicit additional-evidence selection; no overwrite occurs.
- Current vehicle mileage is optional and must be explicitly entered after checking the car. Existing readings are preserved if omitted. A new vehicle uses the highest selected reported mileage and its source date as a historical baseline, never an observation dated today. With no historical mileage, current mileage is required. Confirm actual mileage before relying on mileage routines.
- Imports run atomically per group. Content hashes deduplicate on the same target across filenames and page changes; tombstones prevent accidental resurrection. A previously assigned source cannot silently create a second profile. This does not deduplicate personal manually created historical tasks, or prove that two differently worded statements describe the same visit.
- The private imported ledger is separate from completed tasks and maintenance routines. View it in Profiles & suggestions; vehicle entries also appear in Maintenance History. Entries can be removed. Qualification notes preserve source uncertainty. Imported records participate in encrypted backup/restore and complete deletion; schema 5 is a forward migration. Schema 1–4 backups gain an empty ledger.

Files are limited to 20 MB, 30 PDF pages, 30-megapixel OCR images, one million extracted text bytes and 2 MB JSON. JSON has additional record/field limits. Locked or unreadable PDFs are rejected. Files picker cancellation and a Cancel reading action are supported. OCR is English and date/mileage mistakes require source review. Swift extraction must still be checked on the user's iPhone; browser/service tests do not establish PDFKit/Vision output order or accuracy.

## First setup

1. Create an encrypted backup in Settings.
2. Update/build the same app without deleting it or changing signing identity.
3. Transfer the separately delivered setup JSON to the iPhone Files app (for example AirDrop).
4. Select it in Import documents. Import each vehicle group into the correct existing vehicle, or explicitly create a new one. Do the same for the home group. User data is never shipped in the app build or source repository.
5. Review imported records, update exact vehicle identity and current odometer, and back up again.
6. Establish maintenance intervals separately from the applicable owner manual and conditions. An incomplete history is not evidence of missed work.

## What this improves—and what remains

The importer supplies a reliable, inspectable baseline of reported service and home features. It does **not** automatically derive manufacturer intervals, convert historical visits into Steward task completions, reset routine anchors, or generate model-specific replacement dates. Existing generic suggestions continue to use the bundled offline library.

The next step for automatic service-specific due calculations is a verified schedule model matched to exact vehicle/engine and relevant conditions, plus explicit last-performed service confirmations. Home automation similarly needs installation/replacement history and equipment labels or model manuals. No remote AI service or CARFAX account integration is included.

## What can be done locally

Apple PDFKit exposes text from text-based PDFs through `PDFDocument.string` / `PDFPage.string`. Apple Vision's `VNRecognizeTextRequest` recognizes text in rendered scans and photographs, with processing on the device. These APIs can support the current iOS 17 floor without requiring a remote AI service. Extracting text is feasible; reliably recognizing arbitrary maintenance facts, dates, units and schedules requires separate parsing, document-specific tests and a confirmation step.

References checked 2026-11-15:

- [PDFKit text extraction](https://developer.apple.com/documentation/pdfkit/pdfdocument/string)
- [Vision text recognition and on-device processing](https://developer.apple.com/documentation/vision/recognizing-text-in-images)
- [CARFAX: information may be missing from a report](https://support.carfax.com/article/what-s-on-a-carfax-report-and-how-can-it-help-me)
- [CARFAX report contents and reported service records](https://www.carfax.com/buying/how-to-read-a-carfax-report)

An optional on-device language model could help interpret varied wording later, but it would need device/OS capability checks and the same review flow. It should not become a requirement for basic import or replace verified maintenance rules. Remote model processing would change the privacy agreement and is outside this proposal.

## Longer-term import flow

1. Choose a PDF, receipt image or scan in the app and select the vehicle/home it belongs to. An optional local scan uses an explicit camera permission.
2. Extract text locally. Show candidate facts in a short review: service performed, service date, mileage, component make/model and installation date. Each fact retains its document/page reference and any ambiguity. Ask only for missing or uncertain details, rather than requiring a blank field-by-field form.
3. Confirm the relevant facts once. Deduplicate repeat imports and keep conflicts visible; never silently overwrite user-entered records. Imported history remains separate from maintenance rules.
4. Match an approved rule to confirmed facts. Show the last known service, current odometer/date, rule source and next due date/mileage. If a required fact or matching schedule is missing, show it as unknown rather than inventing an interval.

Original-document retention should be an explicit choice. Extracted records and retained documents stay locally protected; nothing is uploaded automatically. Imports need file/page/size limits, cancellation and encrypted/unreadable-document handling. Never use real reports as public fixtures or CI attachments.

## Vehicle accuracy

A CARFAX report can supply some recorded services and historical odometer readings. CARFAX explicitly cautions that not all information is reported. An absent service entry is not evidence that the work was never done. A report's latest reading is not necessarily today's mileage.

Useful inputs are the exact model/year/engine, current mileage, owner-manual maintenance schedule (including applicable conditions), and confirmed last service date/mileage for each item. Receipts often provide details missing from a vehicle-history summary. The calculation must use actual miles/kilometres correctly and apply both date and mileage thresholds when the verified schedule calls for whichever comes first.

Start with user-selected CARFAX PDFs and a small set of service-receipt layouts. Import history first, with review. Manufacturer schedule extraction should be a separately tested step; do not infer a replacement interval from a past receipt or an incomplete report.

## Home accuracy

Year built and general property type provide context but do not establish the age of the current roof, furnace, HVAC filter, water heater or other equipment. Model each relevant component, its material/model where relevant, installation/replacement date, service history and source instructions. Location/climate can affect which guidance applies.

Inspection reports, replacement invoices, equipment-label photos and manuals can populate those records, with review. Existing work should reset the appropriate component's maintenance history rather than making the whole home newer. A document import is only useful if it populates this structured model; adding OCR to today's basic profile would not, by itself, make the suggestions accurate.

## Further work

Vehicle service-history import and confirmation first; then verified schedule matching; then a structured home-component model and inspection/invoice import. Family, marriage and spiritual prompts use the user's chosen rhythms and relationships rather than being inferred from maintenance documents. Keep the import scope and supported layouts explicit, and measure extraction errors against fictional test documents before a device pilot.
