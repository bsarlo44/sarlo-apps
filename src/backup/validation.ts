import { z } from 'zod';
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v + 'T12:00:00Z');
    return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v;
  });
const timestamp = z.iso.datetime();
const id = z.uuid();
const text = z.string().max(100000);
const nonnegative = z.number().finite().nonnegative();
const base = z.object({
  id,
  createdAt: timestamp,
  updatedAt: timestamp,
  createdBy: id,
  assignedTo: id.nullable(),
  completedBy: id.nullable(),
  householdId: id,
  visibility: z.enum(['private', 'household']),
  revision: z.number().int().positive(),
  deletedAt: timestamp.nullable(),
});
export const preferenceSchema = z.object({
  onboarded: z.boolean(),
  prayerGoal: z.number().int().min(1).max(240),
  theme: z.enum(['system', 'light', 'dark']),
  automaticSuggestions: z.boolean().optional(),
  ignoredSuggestions: z.array(z.string().max(200)).max(5000).optional(),
  suggestionCadence: z
    .object({
      marriage: z.number().int().min(1).max(3650).nullable(),
      family: z.number().int().min(1).max(3650).nullable(),
      spiritual: z.number().int().min(1).max(3650).nullable(),
    })
    .optional(),
  calendarIds: z.array(z.string()).max(100),
  calendarEnabled: z.boolean(),
  notificationCategories: z.object({
    prayer: z.boolean(),
    occasions: z.boolean(),
    maintenance: z.boolean(),
    tasks: z.boolean(),
  }),
  prayerReminder: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  eveningReminder: z.boolean(),
  quietStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  quietEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  genericNotifications: z.boolean(),
  allowSystemBackup: z.boolean(),
  timer: z.unknown().nullable(),
  prepTemplates: z.object({
    simple: z.array(z.number().int().min(0).max(365)).min(1).max(8),
    thoughtful: z.array(z.number().int().min(0).max(365)).min(1).max(8),
    major: z.array(z.number().int().min(0).max(365)).min(1).max(8),
  }),
});
export const backupRows: Record<string, z.ZodType> = {
  imported_records: base
    .extend({
      visibility: z.literal('private'),
      vehicleId: id.nullable(),
      profileId: id.nullable(),
      kind: z.enum(['service', 'registration', 'property', 'component', 'note']),
      date: date.nullable(),
      mileage: nonnegative.int().nullable(),
      title: text,
      details: text,
      factKey: text,
      factValue: text,
      provider: text,
      sourceName: text,
      sourceRef: text,
      importKey: text,
    })
    .strict()
    .refine((r) => (r.vehicleId !== null) !== (r.profileId !== null)),
  prayer_events: base
    .extend({
      visibility: z.literal('private'),
      kind: z.enum(['rosary', 'confession']),
      occurredAt: timestamp,
      localDate: date,
      timeZone: text,
      generationKey: text,
    })
    .strict(),
  care_profiles: base
    .extend({
      name: text,
      kind: z.enum(['home', 'pet', 'family']),
      detail: text,
      nextDate: date.nullable(),
      repeatDays: z.number().int().min(1).max(3650).nullable(),
    })
    .strict(),
  households: z.object({ id, name: text }).strict(),
  users: z.object({ id, name: text, householdId: id }).strict(),
  categories: base
    .extend({
      name: text,
      icon: text,
      position: z.number().int(),
      hidden: z.union([z.literal(0), z.literal(1)]),
    })
    .strict(),
  vehicles: base
    .extend({
      name: text,
      make: text,
      model: text,
      year: z.number().int().min(1).max(9999).nullable(),
      vin: text,
      mileage: nonnegative.int(),
      lastMileageAt: timestamp,
    })
    .strict(),
  people: base
    .extend({ name: text, relationship: text, birthday: date.nullable(), notes: text })
    .strict(),
  recurrence_rules: base
    .extend({
      title: text,
      categoryId: id.nullable(),
      frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly', 'days', 'mileage']),
      interval: z.number().int().positive(),
      basis: z.enum(['calendar', 'completion']),
      anchorDate: date,
      nextDate: date.nullable(),
      vehicleId: id.nullable(),
      mileageInterval: nonnegative.int().nullable(),
      nextMileage: nonnegative.int().nullable(),
      active: z.union([z.literal(0), z.literal(1)]),
    })
    .strict(),
  occasions: base
    .extend({
      title: text,
      date,
      originalYear: z.number().int().positive().max(9999).nullable(),
      kind: z.enum(['annual', 'once', 'easter', 'thanksgiving', 'calendar']),
      preparation: z.enum(['simple', 'thoughtful', 'major']),
      leapPolicy: z.enum(['feb28', 'mar1']),
      personId: id.nullable(),
      externalId: text.nullable(),
    })
    .strict(),
  ideas: base
    .extend({ title: text, notes: text, personId: id.nullable(), occasionId: id.nullable() })
    .strict(),
  tasks: base
    .extend({
      title: text,
      description: text,
      categoryId: id.nullable(),
      dueDate: date.nullable(),
      reminderAt: timestamp.nullable(),
      status: z.enum(['open', 'completed', 'skipped', 'canceled']),
      priority: z.number().int().min(0).max(2),
      completedAt: timestamp.nullable(),
      notes: text,
      routineId: id.nullable(),
      occasionId: id.nullable(),
      generationKey: text.nullable(),
    })
    .strict(),
  task_completions: base
    .extend({
      taskId: id,
      routineId: id.nullable(),
      title: text,
      status: z.enum(['completed', 'skipped', 'canceled']),
      occurredAt: timestamp,
      mileage: nonnegative.int().nullable(),
      cost: nonnegative.nullable(),
      provider: text,
      notes: text,
    })
    .strict(),
  mileage_readings: base
    .extend({ vehicleId: id, mileage: nonnegative.int(), readAt: timestamp })
    .strict(),
  prayer_sessions: base
    .extend({
      startedAt: timestamp,
      endedAt: timestamp,
      durationSeconds: z.number().int().positive().max(86400),
      localDate: date,
      timeZone: text,
      manual: z.union([z.literal(0), z.literal(1)]),
    })
    .strict(),
  prayer_intentions: base
    .extend({
      title: text,
      notes: text,
      personId: id.nullable(),
      status: z.enum(['active', 'archived']),
      answeredAt: timestamp.nullable(),
    })
    .strict(),
  occasion_preparation_templates: z
    .object({ id: text, name: text, daysBefore: z.number().int().min(0), label: text })
    .strict(),
  generated_preparation_tasks: z
    .object({
      generationKey: text,
      occasionId: id,
      taskId: id,
      occurrenceDate: date,
      daysBefore: z.number().int().min(0),
    })
    .strict(),
  maintenance_records: z.object({ id, completionId: id, vehicleId: id.nullable() }).strict(),
  calendar_event_links: z
    .object({ id, externalId: text, occasionId: id, direction: z.enum(['import', 'export']) })
    .strict(),
  settings: z
    .object({
      key: z.literal('preferences'),
      value: z.string().refine((v) => {
        try {
          return preferenceSchema.safeParse(JSON.parse(v)).success;
        } catch {
          return false;
        }
      }),
    })
    .strict(),
};
