> Approved Trends update (2026-11-30): rename Logs to Trends. Indicate Rosary with a yellow outline, brighter in dark mode, and confession with a red outline. Stack rings for both on a day, retain green prayer fill, and reveal details when a date is tapped. Confession alone does not add prayer time or change prayer consistency. Preserve the 30-day default.

> Approved Rhythm dashboard (2026-11-30): default Logs to 30 days, with a 7-day switch, prominent current/longest streak, daily prayer dots and unified prayer-minute/Rosary totals. Both saved prayer time and Rosaries count toward daily consistency. Remove the explanatory “A day counts” and “Each checked Rosary” copy and the separate type-based analytics cards. Retain the saved history and prior-date entry.

> Approved follow-up (2026-11-30): use a single heading on the Confession tab and expand Logs analytics with Rosary totals. Count each checked Rosary date once using saved local dates, with last-7-day, last-30-day and all-time windows.

> Approved Quick log design (2026-11-30): show the actual local weekday/date without a redundant Prayer heading. Daily prayer groups equal-height minute input and Log prayer controls, with Rosary and a quiet Start timer beneath. Expand timer controls only when active; preserve timer review. Separate liturgy into a subtle panel with verified season/rank, observance and a plain Mass readings link; weekdays omit absent ranks. Intentions keep quiet aligned Archive/Add actions. Preserve Prayer / Confession / Logs and earlier-date logging in Logs.

> Approved prayer web UI update (2026-11-30): compact the timer by about half and group Start/Log prayer/Rosary at the top without routine scrolling. Add Prayer / Confession / Logs navigation. Keep liturgy and intentions on Prayer, move confession to its own screen, and show local consistency analytics plus a streak counter above Logs. This explicitly supersedes the original no-streak rule for this requested counter. A prayer day has saved positive prayer time or a Rosary; no minimum goal is required, and yesterday remains current until today ends. Preserve all migrated records.

> Approved product update (2026-11-29): pare the web app down to Prayer only, hosted as a Home Screen link through Sites like BSLifts, without user-managed Cloudflare setup. Retain the current Fold prayer UI, timer review, Rosary, intentions, Mass readings, confession list/history and encrypted prayer backup transfer. Online reopening loads the app; do not promise an offline shell. Keep prayer data local and preserve the previous native/full project and records. This supersedes the original broad web-app scope and Nov22 hosting proposal.

> Approved prayer update (2026-11-14): intentions are single continuous list entries; add a daily Rosary checkbox to the prayer log and a private confession list. Confirming confession erases that list and logs only the received-confession event/date, with time since the last confession shown next time. This explicitly supersedes the original v1 exclusion of confession tracking. The liturgical panel shows only season, observance and a prominent Mass readings link. Use a graphical monstrance for Prayer.

> Approved design update (2026-11-14): use the Fold icon and refined dark-first functional interface; main tabs are Today, My Life and Prayer. Remove decorative taglines. Replace browsing Discover with automatically generated, profile-based suggested tasks and persistent Ignore/Restore controls. These explicit user instructions supersede the original Discover/explicit-acceptance clauses below; privacy, authoritative guidance and all other requirements remain in force.

# CODEX MASTER BUILD PROMPT

# STEWARD — Private Family Stewardship App

## YOUR ROLE

You are my principal software architect, senior iOS engineer, product designer, and implementation partner.

Build a production-quality, local-first iPhone application called **Steward**.

Steward is a private personal and family stewardship app that helps me become a more intentional husband, father, homeowner, vehicle owner, pet owner, and Catholic.

This is a real application intended for daily use over many years, not a demonstration or throwaway prototype.

Take ownership of the technical implementation. Make sensible engineering decisions, maintain a clean codebase, test your work, and avoid unnecessary complexity.

**Do not implement the entire project in one enormous untested pass.** Establish the architecture, create a development plan, and implement in verifiable phases.

Do not ask me to make routine technical decisions. Ask only when an essential requirement cannot be fulfilled without information or action from me.

---

# 1. PRODUCT PHILOSOPHY

Steward exists to answer:

**"What deserves my attention today so I can better care for the people, possessions, and responsibilities entrusted to me?"**

It is not a productivity platform.

It is not a replacement for Apple Calendar.

It is not a gamified habit tracker.

It is not an AI assistant.

It is a simple, private system that combines:

- Daily responsibilities
- Recurring maintenance
- Family and relationship preparation
- Important dates
- Apple Calendar visibility
- Catholic prayer and spiritual life
- Helpful recommendations

The app should encourage intentional living without creating anxiety, guilt, or another administrative burden.

### Product priorities, in order

1. Reliability
2. Simplicity
3. Privacy
4. Speed
5. Visual polish
6. Extensibility

A smaller feature that works reliably is better than a sophisticated feature that works inconsistently.

### Core UX rules

- Most common actions should require one or two interactions.
- The interface should be optimized for one-handed iPhone use.
- No unnecessary confirmation dialogs.
- No overwhelming dashboards.
- No productivity scores or artificial streaks.
- No fabricated urgency.
- No excessive notification frequency.
- No requirement to organize a task before saving it.
- No mandatory account creation.
- No AI dependency.

The user should be able to open Steward, understand what matters, take action, and leave within 30 seconds.

---

# 2. TARGET PLATFORM AND TECHNOLOGY

Build an iPhone-first native application using:

- React
- TypeScript
- Vite
- Capacitor
- SQLite for persistent local storage
- Native iOS EventKit integration
- Native iOS local notifications
- iOS Keychain and Data Protection APIs where appropriate

Use a restrained styling solution such as Tailwind CSS if compatible with the chosen architecture.

Target current supported iOS versions, documenting the actual minimum version.

The interface should follow modern iOS design conventions.

### Development environment

Before implementation:

1. Inspect the existing repository and available development environment.
2. Determine whether macOS, Xcode, and an iOS simulator are available.
3. Check whether a physical iPhone can be used for testing.
4. Verify Capacitor and native plugin compatibility.
5. Identify any unavoidable platform limitations.

If native iOS builds are unavailable in the environment, continue implementing the testable application and native interfaces, but clearly document which native functionality remains unverified.

Do not pretend that browser tests prove native functionality.

### Architectural principle

Use a modular architecture with clear service boundaries.

Suggested modules:

- `tasks`
- `routines`
- `occasions`
- `people`
- `ideas`
- `calendar`
- `prayer`
- `liturgy`
- `notifications`
- `recommendations`
- `storage`
- `backup`
- `settings`

Native integrations should be accessed through TypeScript service interfaces with platform-specific implementations.

Avoid tightly coupling React components to SQLite or native plugins.

Use mock adapters only for automated testing and development previews. Clearly distinguish them from production implementations.

---

# 3. PRIVACY AND OFFLINE REQUIREMENTS

This is a strict local-first application.

### Version-one requirements

- No application backend.
- No cloud database.
- No user accounts.
- No authentication server.
- No third-party analytics.
- No advertising SDKs.
- No crash-reporting SDK that uploads personal data.
- No AI API calls.
- No background data collection.
- No personal information transmitted to OpenAI or ChatGPT.
- No remote recommendation engine.

All Steward-created data must be stored locally on the user's device.

Network access is permitted only for explicitly authorized functionality, including opening external websites and Apple-managed calendar synchronization.

### Local security

Implement appropriate iOS data protection.

Use Keychain for encryption secrets and sensitive credentials.

Evaluate whether SQLCipher is warranted for the local database. If using standard SQLite with iOS file protection, document the protection boundaries and limitations.

Do not describe data as end-to-end encrypted unless it actually is.

Prevent personal information from appearing in application logs.

Ensure private data is excluded from system backups unless explicitly enabled by the user, where supported by iOS.

### Backup and restore

Implement manual encrypted backup and restore.

Requirements:

- Export a complete portable backup of Steward-owned data.
- Use a modern authenticated encryption scheme.
- Derive encryption keys securely from a user-provided passphrase.
- Never store the backup passphrase.
- Validate backup integrity and schema version before restoring.
- Support database migrations during restoration.
- Provide a clear restore preview and confirmation.
- Do not silently overwrite existing records.
- Test restoration using an independently created database.

A backup may be saved to a destination selected by the user, including cloud storage through the iOS file picker. Explain that such an action transfers the encrypted backup to the selected provider.

The app must also support permanently deleting its local data.

### Future synchronization

Version one has no two-device synchronization.

However, structure records to support future end-to-end encrypted household synchronization.

Use stable UUIDs, revision metadata, deletion markers, and explicit ownership/visibility fields.

Do not implement a speculative synchronization engine now.

---

# 4. NAVIGATION AND MAIN SCREENS

The application should have three primary tabs:

1. Today
2. My Life
3. Discover

A persistent, prominent Quick Add control should be accessible from the main interface.

Prayer should be directly accessible from Today, with its own dedicated screen.

Settings should be accessible from a discreet control rather than requiring a fourth primary tab.

## TODAY

This is the primary screen.

Display:

1. Today's date
2. Upcoming Apple Calendar events
3. Important occasions requiring attention
4. Up to five relevant Steward tasks
5. A compact daily prayer section
6. An unobtrusive Quick Add control

Calendar events should appear chronologically.

Tasks should be prioritized by meaningful due dates, user-defined importance, and upcoming occasions.

Do not automatically treat all overdue tasks as emergencies.

Provide an expandable view for additional tasks.

Overdue items should be grouped without repeatedly generating duplicate reminders.

Unscheduled Inbox tasks should not automatically appear on Today.

The interface should remain useful even when the user has no tasks scheduled.

## MY LIFE

Organize responsibilities into configurable areas.

Default areas:

- Marriage
- Family / Fatherhood
- Home
- Vehicles
- Pets
- Personal
- Prayer / Spiritual Life

Users should be able to rename, reorder, hide, or create areas.

My Life should also provide access to:

- Important Dates
- People
- Ideas
- Inbox
- Recurring Routines
- Maintenance History
- Completed Tasks

Avoid deeply nested navigation.

## DISCOVER

Provide a searchable, curated library of useful recommendations.

Recommendations should cover:

- Household maintenance
- Vehicle maintenance
- Pet care
- Family activities
- Relationship preparation
- Personal administration
- Spiritual practices

Recommendations should not automatically become tasks.

Users must explicitly accept them.

Each recommendation should include:

- Title
- Category
- Description
- Suggested frequency, if applicable
- Reason for the recommendation
- Source or authority, where relevant
- Conditions affecting the recommendation
- Last-reviewed date

Manufacturer-specific maintenance guidance takes precedence over generic recommendations.

Ship a modest, useful offline recommendation library. Do not use AI to invent recommendations.

---

# 5. QUICK ADD

Quick Add is a critical feature.

The default interaction should be extremely simple.

When the user taps `+`, show:

- One text input
- A save action
- Optional type selection
- Optional additional details

Supported item types:

1. Task
2. Important Date
3. Recurring Routine
4. Idea

### Task example

Input:

"Fix backyard gate"

Save immediately.

If no date or category is supplied, place it in Inbox.

### Important Date example

Input:

"Mom's birthday"

Ask for the date and optionally the original birth year.

Default to annual recurrence.

Offer a preparation level.

### Recurring Routine example

Input:

"Check smoke detectors"

Allow selection of a recurrence rule.

### Idea example

Input:

"Restaurant my wife wants to try"

Save to Ideas.

Optionally associate the idea with a person or occasion.

Do not automatically schedule ideas.

### Natural language

Simple deterministic parsing is acceptable for common date phrases and intervals.

Examples:

- "Tomorrow"
- "Next Friday"
- "Every month"
- "Every 90 days"

Ambiguous dates must be confirmed.

Do not require an AI model or network request.

The user must always be able to override inferred information.

---

# 6. TASKS AND RECURRING MAINTENANCE

Tasks should support:

- Title
- Optional description
- Category
- Due date
- Optional reminder
- Status
- Priority
- Visibility
- Assigned person
- Creation timestamp
- Completion timestamp
- Optional notes

Statuses should distinguish:

- Open
- Completed
- Skipped
- Canceled

Do not treat skipping as completion.

### Recurrence

Support:

- Daily
- Weekly
- Monthly
- Yearly
- Custom day intervals
- Calendar-anchored schedules
- Completion-based schedules
- Mileage-based schedules

Example:

An HVAC filter replaced every 90 days after completion should reset based on the actual completion date.

A smoke alarm test scheduled for the first of every month should remain calendar-anchored.

Define and test how missed occurrences behave.

Do not generate unlimited historical overdue instances.

### Mileage-based maintenance

Support vehicle profiles containing:

- Name
- Make
- Model
- Year
- Optional VIN
- Current mileage
- Last mileage update
- Maintenance history

Mileage-based reminders must use actual entered readings.

Do not assume the vehicle accumulates mileage at a particular rate unless the user explicitly enables an estimate.

### Completion history

Preserve historical maintenance records even if the recurring schedule is edited.

Allow optional:

- Mileage
- Cost
- Notes
- Service provider

Photo attachments are not required in version one.

---

# 7. IMPORTANT DATES AND OCCASIONS

Important Dates is a foundational feature.

During onboarding, offer to enter:

- Spouse's birthday
- Children's birthdays
- Wedding anniversary
- Parents' birthdays
- Other relatives' birthdays
- Important personal anniversaries
- Holidays
- Custom occasions

The user should be able to add as many dates as desired.

Do not require all dates during onboarding.

Allow users to return and add more later.

### Occasion types

Support:

- Fixed annual dates
- One-time dates
- Built-in movable holidays
- Apple Calendar-linked occasions

Store the original year where relevant.

Calculate anniversary numbers and ages only when enough information is available.

Handle February 29 birthdays with an explicit user preference for non-leap years.

### Preparation levels

Provide three default levels.

**Simple**

- One day before
- On the day

**Thoughtful**

- Fourteen days before
- Three days before
- On the day

**Major**

- Forty-two days before
- Twenty-one days before
- Ten days before
- Two days before
- On the day

These are editable templates.

### Preparation tasks

Examples:

- Start considering gift ideas
- Make dinner reservations
- Arrange childcare
- Purchase a gift
- Write a personal note
- Confirm plans

Generate preparation tasks only for relevant upcoming milestones.

If an occasion is added shortly before its date, skip expired preparation milestones rather than flooding the task list.

Avoid duplicates if the occasion is edited or the application restarts.

Preserve previous years' completed preparation history.

### People and Ideas

Create a lightweight People feature.

A person may have:

- Display name
- Relationship
- Birthday
- Optional notes
- Associated occasions
- Associated ideas

Ideas may be linked to a person or occasion.

For example, a saved restaurant idea associated with the user's wife could be surfaced when planning an anniversary.

Ideas and personal notes must default to private.

---

# 8. APPLE CALENDAR INTEGRATION

Apple Calendar is the user's existing shared family scheduling system.

Steward must integrate with it reliably.

**Apple Calendar remains the authoritative source for calendar events.**

Steward must not replace it.

### Integration technology

Use Apple's EventKit framework through a well-maintained compatible Capacitor plugin or a custom native Swift bridge.

Verify the actual supported EventKit permission APIs and iOS versions.

### Calendar access

Request full calendar read access when the user explicitly enables integration.

Explain why permission is needed.

Allow users to select which calendars Steward displays.

Support shared iCloud calendars and other calendars available through EventKit.

### Required behavior

- Display today's events.
- Display upcoming events.
- Handle recurring events.
- Handle recurring-event exceptions.
- Handle canceled and rescheduled occurrences.
- Support all-day events.
- Respect time zones and daylight saving transitions.
- Handle permission revocation.
- Handle removed or renamed calendars.
- Handle calendar availability changes.
- Avoid unnecessary duplication.

### Refresh behavior

Refresh calendar data:

- On initial app launch
- When returning to foreground
- When EventKit reports changes while the app is active
- When the user manually refreshes

Debounce change notifications where appropriate.

Display a last-refreshed timestamp and a clear stale-data state when useful.

Do not promise real-time updates while iOS has suspended the app.

Do not implement continuous background polling.

Steward should display the latest events available in the device's EventKit store, acknowledging that upstream iCloud synchronization is controlled by Apple.

### Calendar write behavior

Default to read-only behavior.

Never silently modify or delete existing calendar events.

If a user explicitly chooses to add an occasion to Apple Calendar, request the appropriate write permission, preview the event, and obtain confirmation.

Store the external event identifier to prevent duplicate exports.

If an event identifier becomes invalid, handle it gracefully.

### Calendar import

Allow users to import selected birthdays, anniversaries, or other occasions from their calendars.

Provide a preview before creating Steward records.

Never automatically convert every calendar event into a task or occasion.

Use duplicate detection and allow the user to resolve ambiguous matches.

### Calendar data privacy

Do not upload calendar events to a Steward server.

Do not persist unnecessary long-term copies of calendar contents.

If local caching is used, document its scope, retention, and invalidation rules.

Calendar data must not be included in Steward backups unless explicitly necessary and clearly disclosed.

---

# 9. PRAYER AND SPIRITUAL LIFE

Steward is designed for a practicing Catholic.

Prayer is a first-class feature, not merely another checklist category.

The app should encourage at least fifteen minutes of intentional daily prayer.

## Daily prayer screen

Include:

- Daily prayer goal
- Prayer timer
- Today's accumulated prayer duration
- Start, pause, resume, and finish
- Manual session logging
- Prayer intentions
- Today's Catholic liturgical observance
- Link to today's USCCB Mass readings

Default prayer goal: 15 minutes.

Allow customization.

### Timer reliability

The timer must behave correctly when:

- The phone locks
- The application backgrounds
- The user receives a phone call
- The application is terminated
- The device restarts
- The date changes during a session

Use timestamp-based elapsed-time calculations rather than relying exclusively on JavaScript intervals.

Persist timer state appropriately.

Do not claim continuous prayer occurred if the timer was left running for an unreasonable duration.

When necessary, ask the user to confirm actual prayer time.

Support multiple sessions in one day.

Manual logging should be simple.

### Daily prayer notifications

Allow a configurable daily prayer reminder.

Optionally provide an evening reminder if the daily goal remains incomplete.

Do not send repeated guilt-inducing reminders.

No punitive streak system.

No productivity score.

Maintain a simple historical record of prayer sessions.

### Prayer intentions

Each intention should support:

- Title
- Optional notes
- Date created
- Active or archived status
- Optional person association
- Optional answered date

Intentions must default to private.

Allow users to browse active intentions during prayer.

Provide an archive for answered or completed intentions.

Do not automatically delete intentions.

---

# 10. OFFICIAL CATHOLIC LITURGICAL CALENDAR

Steward must provide accurate Catholic liturgical observances for the United States.

Use authoritative sources, prioritizing the United States Conference of Catholic Bishops' published annual liturgical calendar.

The data must reflect the Roman Rite calendar applicable to U.S. dioceses.

### Required information

Where available:

- Liturgical date
- Season
- Celebration title
- Liturgical rank
- Saint or celebration
- Optional memorial status
- Solemnities
- Feasts
- Obligatory memorials
- Holy days of obligation, with jurisdictional qualifications
- Relevant transferred celebrations

Account for liturgical precedence and movable observances.

Do not simply use a generic saint-of-the-day API.

Do not invent celebrations or liturgical ranks.

### Offline data

Bundle validated, year-specific liturgical data locally.

Store:

- Source
- Applicable calendar/jurisdiction
- Calendar year
- Data version
- Verification date

Use structured, versioned data files.

Create a repeatable process for importing and validating future years' official calendars.

Do not automatically generate unverified future-year data.

If authoritative data for a date is unavailable, show an honest unavailable state.

Do not silently substitute another denomination's calendar or a generic saints list.

### Daily readings

Provide a prominent button to open:

https://bible.usccb.org/daily-bible-reading

Prefer a verified date-specific USCCB URL when supported.

Use the general official daily readings page as a safe fallback.

The link should open the official USCCB website.

Do not scrape, reproduce, or bundle copyrighted readings without permission.

The rest of Steward's prayer features must continue working offline.

### Optional future enhancements

Do not implement these in version one:

- Full Bible text
- Liturgy of the Hours
- Rosary audio
- Spiritual journaling
- Confession tracking
- Parish integration
- AI spiritual direction

Keep the initial prayer experience focused and simple.

---

# 11. HOUSEHOLD DATA AND FUTURE SHARING

Steward must support private and household-scoped records.

Version one runs on a single device.

### Visibility

Every relevant record should support:

- `private`
- `household`

Private is the default for:

- Prayer intentions
- Gift ideas
- Personal notes
- Romantic surprises
- Personal spiritual records

Household is appropriate for:

- Home maintenance
- Shared chores
- Family preparation
- Vehicle maintenance
- Selected family occasions

A household label does not enable synchronization in version one.

### Ownership metadata

Design for:

- Created by
- Assigned to
- Completed by
- Household ID
- Visibility
- Revision
- Deletion marker

Use local identities without requiring accounts.

Future versions may support encrypted synchronization between family members.

Do not implement multi-device sharing yet.

Ensure private records cannot accidentally be included in future household synchronization through default queries or exports.

---

# 12. NOTIFICATIONS

Use native iOS local notifications.

Notification categories:

- Prayer
- Important Dates
- Maintenance
- Optional task reminders

Allow independent notification settings.

Respect user preferences and quiet hours.

### Scheduling

Notifications must be derived from persisted task and occasion data.

Do not rely on notifications as the source of truth.

Recalculate schedules on app launch and relevant data changes.

Use a rolling scheduling horizon to respect iOS pending-notification limits.

Avoid duplicate scheduled notifications.

Handle permission denial and revocation gracefully.

Handle date changes, daylight saving transitions, and recurring schedules.

Show a clear in-app warning when notifications are disabled, without repeatedly nagging the user.

Notification content should be privacy-conscious. Offer a setting for generic notification text on the lock screen.

---

# 13. DATA MODEL

Design a normalized SQLite schema.

At minimum, support:

- Users / local identities
- Households
- Categories
- Tasks
- Recurrence rules
- Task completions
- Occasions
- Occasion preparation templates
- Generated preparation tasks
- People
- Ideas
- Vehicles
- Mileage readings
- Maintenance records
- Prayer sessions
- Prayer intentions
- Liturgical calendar entries
- Calendar event links
- Notification scheduling metadata
- Settings

Use foreign keys and indexes where appropriate.

### Data integrity

Require:

- Stable UUID identifiers
- Explicit schema migrations
- Transactional writes
- Referential integrity
- Proper deletion behavior
- UTC timestamps for absolute events
- Explicit local dates for date-only events
- IANA time zone identifiers when necessary
- Recurrence semantics that do not drift unexpectedly

Do not model birthdays as UTC timestamps.

Do not model all-day events as ordinary timed appointments.

Use separate representations for date-only and time-specific concepts.

### Future synchronization compatibility

Include appropriate metadata for revisions and tombstones.

Do not build unnecessary distributed-system infrastructure before synchronization exists.

---

# 14. VISUAL DESIGN

The interface should feel:

- Calm
- Minimal
- Warm
- Mature
- Thoughtful
- Native to iOS

Avoid overly corporate design.

Avoid excessive religious decoration.

Subtle Catholic identity is welcome, but usability comes first.

### Suggested visual direction

- Warm neutral backgrounds
- Restrained green or slate accents
- Clean typography
- Generous whitespace
- Simple icons
- Rounded cards used sparingly
- Excellent dark-mode support

Support Dynamic Type and accessible text sizing where practical.

Maintain adequate contrast.

Use accessible labels and touch targets.

Respect reduced-motion preferences.

Avoid gratuitous animations.

### Performance

The app should launch quickly.

Scrolling should remain smooth with hundreds of tasks or occasions.

Database operations should not block the UI.

Use efficient list rendering and queries.

The interface should never wait for a calendar refresh before showing locally available Steward tasks.

---

# 15. ONBOARDING

Keep onboarding short and skippable.

Suggested flow:

**Step 1 — Welcome**

Explain Steward's purpose and privacy model.

**Step 2 — Areas of Life**

Allow the user to accept or modify default categories.

**Step 3 — Important Dates**

Offer spouse, children, wedding anniversary, and other important occasions.

**Step 4 — Apple Calendar**

Explain calendar integration and request permission only when the user chooses to enable it.

**Step 5 — Prayer**

Offer a default daily goal of fifteen minutes and optional reminder time.

**Step 6 — Finish**

Open Today.

Do not require every field to be completed.

The user must be able to revisit onboarding settings later.

Do not request all permissions at initial launch.

---

# 16. EDGE CASES AND RELIABILITY TESTS

Create automated tests for the following.

### Dates

- Leap years
- February 29 birthdays
- Daylight saving changes
- Time zone travel
- All-day events
- Annual recurrence
- Movable holidays
- Original anniversary years
- Dates crossing midnight

### Recurring tasks

- Completing early
- Completing late
- Skipping
- Canceling
- Editing intervals
- Deleting a recurring task
- Changing recurrence type
- Missing multiple scheduled occurrences
- Preventing duplicate generated tasks

### Calendar

- Permission denied
- Permission revoked
- Calendar deleted
- Calendar renamed
- Shared event changed on another device
- Recurring event exception
- Event canceled
- Calendar refresh while app is open
- Application returning from background
- Stale upstream iCloud data
- Duplicate import attempts

### Prayer

- Timer interrupted
- Timer backgrounded
- Application terminated
- Device restarted
- Session crosses midnight
- Multiple daily sessions
- Manual logging
- Goal changed during the day
- Unreasonably long unattended session

### Storage

- Database migration
- Corrupt database
- Interrupted transaction
- Backup creation
- Wrong backup passphrase
- Corrupt backup
- Restore into an existing database
- Restore from an older schema
- Full local deletion

### Notifications

- Permission denied
- Permission revoked
- Duplicate scheduling
- Large numbers of reminders
- Date changes
- Completed tasks with pending notifications
- Occasions edited after notifications were scheduled

### Privacy

- No unauthorized network requests
- No personal data in logs
- Private items excluded from household views
- Private records remain private after backup and restore
- No unintended cloud backups
- No unexpected calendar writes

---

# 17. IMPLEMENTATION PHASES

Implement in this order.

## Phase 0 — Environment and architecture

- Inspect the repository.
- Verify build environment.
- Select compatible dependencies.
- Define the module structure.
- Establish testing tools.
- Document native integration constraints.

Deliver a concise implementation plan.

## Phase 1 — Local foundation

- Capacitor app
- React interface
- SQLite persistence
- Database migrations
- Core navigation
- Settings
- Privacy defaults

Verify persistence across app restarts.

## Phase 2 — Core stewardship

- Today
- My Life
- Quick Add
- Inbox
- Tasks
- Recurrence
- Completion history
- Categories

Verify scheduling and recurrence logic.

## Phase 3 — Important Dates

- People
- Occasions
- Preparation levels
- Generated preparation tasks
- Ideas
- Anniversary calculations

Verify annual recurrence and duplicate prevention.

## Phase 4 — Apple Calendar

- EventKit integration
- Calendar permission flow
- Calendar selection
- Event display
- Refresh behavior
- Selected event import
- Explicit event export

Test on a real iOS runtime when available.

## Phase 5 — Prayer and Catholic calendar

- Prayer timer
- Prayer session persistence
- Prayer intentions
- Local reminders
- Validated liturgical calendar data
- USCCB readings link

Verify timer recovery and liturgical data provenance.

## Phase 6 — Discover and maintenance

- Recommendation library
- Vehicle profiles
- Mileage readings
- Maintenance history
- Recurring maintenance templates

## Phase 7 — Security and release readiness

- Encrypted backup and restore
- Privacy review
- Notification reliability
- Accessibility review
- Performance testing
- Database migration testing
- Offline testing
- Native iOS verification
- Release build instructions

Do not advance a phase with known critical failures.

---

# 18. DEFINITION OF DONE

The MVP is complete when:

1. The app installs and launches on an iPhone.
2. Core Steward data persists entirely offline.
3. A task can be added and completed in seconds.
4. Recurring tasks calculate their next occurrence correctly.
5. Important dates generate appropriate advance preparation tasks.
6. Apple Calendar events display correctly from authorized calendars.
7. Calendar changes are reflected when Steward refreshes.
8. Existing Apple Calendar events are never silently modified.
9. Prayer sessions can be tracked accurately.
10. Prayer intentions persist privately.
11. Official Catholic liturgical observances display from validated offline data.
12. The USCCB readings link works when internet access is available.
13. Local notifications behave reliably within iOS limitations.
14. An encrypted backup can be exported and successfully restored.
15. The application makes no unauthorized network requests.
16. The UI remains responsive and straightforward.
17. Critical date, recurrence, privacy, and storage tests pass.
18. Native features have been verified on iOS, or clearly marked as requiring device verification.

Do not claim the project is production-ready if these criteria have not been satisfied.

---

# 19. DOCUMENTATION

Maintain concise documentation within the repository.

Include:

- README
- Architecture overview
- Setup instructions
- iOS build instructions
- Database schema and migration approach
- Privacy model
- Calendar integration behavior
- Backup and recovery instructions
- Liturgical calendar data provenance and update procedure
- Known limitations
- Test instructions

Avoid excessive documentation that duplicates the code.

---

# 20. WORKING STYLE

I prefer simplicity and directness.

When reporting progress:

- State what was implemented.
- State what was tested.
- State what remains.
- Identify blockers clearly.
- Explain only the technical details that materially affect decisions.

Do not overwhelm me with routine implementation questions.

Do not introduce new dependencies without a clear reason.

Do not expand the feature scope without approval.

Do not silently replace requirements with placeholders.

Do not claim a feature works merely because it compiles.

If a requirement is technically infeasible, explain the constraint and propose the smallest practical alternative.

---

# 21. FIRST ACTION

Begin by inspecting the current development environment and repository.

Then:

1. Confirm the proposed technology stack.
2. Identify any blockers to building a native iOS application.
3. Produce a concise phased implementation plan.
4. Establish the project structure.
5. Begin Phase 1.

You have authorization to make reasonable engineering decisions and implement the agreed MVP.

**Build Steward as a real, dependable personal application that I can continue using and improving for years.**

The ultimate measure of success is not feature count.

It is whether Steward quietly helps me become a more faithful Catholic, more intentional husband and father, and more responsible steward of my home, family, and possessions.
