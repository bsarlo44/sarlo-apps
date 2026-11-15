# Document-assisted profiles — feasibility and proposed next step

This is a proposal, not a claim that the current build imports documents. Today the app uses a small offline library, vehicle readings, entered routines and basic care profiles. Home detail text is stored but is not yet an equipment/installation/service-history model. No automatic manufacturer schedule lookup or CARFAX account integration is configured.

## What can be done locally

Apple PDFKit exposes text from text-based PDFs through `PDFDocument.string` / `PDFPage.string`. Apple Vision's `VNRecognizeTextRequest` recognizes text in rendered scans and photographs, with processing on the device. These APIs can support the current iOS 17 floor without requiring a remote AI service. Extracting text is feasible; reliably recognizing arbitrary maintenance facts, dates, units and schedules requires separate parsing, document-specific tests and a confirmation step.

References checked 2026-11-15:

- [PDFKit text extraction](https://developer.apple.com/documentation/pdfkit/pdfdocument/string)
- [Vision text recognition and on-device processing](https://developer.apple.com/documentation/vision/recognizing-text-in-images)
- [CARFAX: information may be missing from a report](https://support.carfax.com/article/what-s-on-a-carfax-report-and-how-can-it-help-me)
- [CARFAX report contents and reported service records](https://www.carfax.com/buying/how-to-read-a-carfax-report)

An optional on-device language model could help interpret varied wording later, but it would need device/OS capability checks and the same review flow. It should not become a requirement for basic import or replace verified maintenance rules. Remote model processing would change the privacy agreement and is outside this proposal.

## Import flow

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

## Proposed order

Vehicle service-history import and confirmation first; then verified schedule matching; then a structured home-component model and inspection/invoice import. Family, marriage and spiritual prompts use the user's chosen rhythms and relationships rather than being inferred from maintenance documents. Keep the import scope and supported layouts explicit, and measure extraction errors against fictional test documents before a device pilot.
