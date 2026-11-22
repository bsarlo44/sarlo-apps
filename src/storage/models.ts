export type Visibility = 'private' | 'household';
export type Status = 'open' | 'completed' | 'skipped' | 'canceled';
export interface RecordBase {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  assignedTo: string | null;
  completedBy: string | null;
  householdId: string;
  visibility: Visibility;
  revision: number;
  deletedAt: string | null;
}
export interface Category extends RecordBase {
  name: string;
  icon: string;
  position: number;
  hidden: number;
}
export interface Task extends RecordBase {
  title: string;
  description: string;
  categoryId: string | null;
  dueDate: string | null;
  reminderAt: string | null;
  status: Status;
  priority: number;
  completedAt: string | null;
  notes: string;
  routineId: string | null;
  occasionId: string | null;
  generationKey: string | null;
}
export interface Routine extends RecordBase {
  title: string;
  categoryId: string | null;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'days' | 'mileage';
  interval: number;
  basis: 'calendar' | 'completion';
  anchorDate: string;
  nextDate: string | null;
  vehicleId: string | null;
  mileageInterval: number | null;
  nextMileage: number | null;
  active: number;
}
export interface Completion extends RecordBase {
  taskId: string;
  routineId: string | null;
  title: string;
  status: Status;
  occurredAt: string;
  mileage: number | null;
  cost: number | null;
  provider: string;
  notes: string;
}
export interface Occasion extends RecordBase {
  title: string;
  date: string;
  originalYear: number | null;
  kind: 'annual' | 'once' | 'easter' | 'thanksgiving' | 'calendar';
  preparation: 'simple' | 'thoughtful' | 'major';
  leapPolicy: 'feb28' | 'mar1';
  personId: string | null;
  externalId: string | null;
}
export interface Person extends RecordBase {
  name: string;
  relationship: string;
  birthday: string | null;
  notes: string;
}
export interface Idea extends RecordBase {
  title: string;
  notes: string;
  personId: string | null;
  occasionId: string | null;
}
export interface Vehicle extends RecordBase {
  name: string;
  make: string;
  model: string;
  year: number | null;
  vin: string;
  mileage: number;
  lastMileageAt: string;
}
export interface CareProfile extends RecordBase {
  name: string;
  kind: 'home' | 'pet' | 'family';
  detail: string;
  nextDate: string | null;
  repeatDays: number | null;
}
export interface ImportedRecord extends RecordBase {
  vehicleId: string | null;
  profileId: string | null;
  kind: 'service' | 'registration' | 'property' | 'component' | 'note';
  date: string | null;
  mileage: number | null;
  title: string;
  details: string;
  factKey: string;
  factValue: string;
  provider: string;
  sourceName: string;
  sourceRef: string;
  importKey: string;
}
export interface MileageReading extends RecordBase {
  vehicleId: string;
  mileage: number;
  readAt: string;
}
export interface PrayerSession extends RecordBase {
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  localDate: string;
  timeZone: string;
  manual: number;
}
export interface Intention extends RecordBase {
  title: string;
  notes: string;
  personId: string | null;
  status: 'active' | 'archived';
  answeredAt: string | null;
}
export interface PrayerEvent extends RecordBase {
  visibility: 'private';
  kind: 'rosary' | 'confession';
  occurredAt: string;
  localDate: string;
  timeZone: string;
  generationKey: string;
}
export interface ConfessionItem extends RecordBase {
  visibility: 'private';
  title: string;
}
export interface TimerState {
  startedAt: number | null;
  accumulatedMs: number;
  sessionStartedAt: number;
  segments: { start: number; end: number }[];
  timeZone: string;
}
export interface Settings {
  onboarded: boolean;
  prayerGoal: number;
  theme: 'system' | 'light' | 'dark';
  automaticSuggestions: boolean;
  ignoredSuggestions: string[];
  suggestionCadence: Record<'marriage' | 'family' | 'spiritual', number | null>;
  calendarIds: string[];
  calendarEnabled: boolean;
  notificationCategories: {
    prayer: boolean;
    occasions: boolean;
    maintenance: boolean;
    tasks: boolean;
  };
  prayerReminder: string;
  eveningReminder: boolean;
  quietStart: string;
  quietEnd: string;
  genericNotifications: boolean;
  allowSystemBackup: boolean;
  timer: TimerState | null;
  prepTemplates: Record<'simple' | 'thoughtful' | 'major', number[]>;
}
export const defaultSettings: Settings = {
  onboarded: false,
  prayerGoal: 15,
  theme: 'dark',
  automaticSuggestions: true,
  ignoredSuggestions: [],
  suggestionCadence: { marriage: null, family: null, spiritual: null },
  calendarIds: [],
  calendarEnabled: false,
  notificationCategories: { prayer: false, occasions: false, maintenance: false, tasks: false },
  prayerReminder: '07:00',
  eveningReminder: false,
  quietStart: '21:00',
  quietEnd: '07:00',
  genericNotifications: true,
  allowSystemBackup: false,
  timer: null,
  prepTemplates: { simple: [1, 0], thoughtful: [14, 3, 0], major: [42, 21, 10, 2, 0] },
};
export interface Tables {
  imported_records: ImportedRecord;
  prayer_events: PrayerEvent;
  confession_items: ConfessionItem;
  care_profiles: CareProfile;
  categories: Category;
  tasks: Task;
  recurrence_rules: Routine;
  task_completions: Completion;
  occasions: Occasion;
  people: Person;
  ideas: Idea;
  vehicles: Vehicle;
  mileage_readings: MileageReading;
  prayer_sessions: PrayerSession;
  prayer_intentions: Intention;
}
export type TableName = keyof Tables;
export type Snapshot = { [K in TableName]: Tables[K][] } & { settings: Settings };
export const LOCAL_USER = '00000000-0000-4000-8000-000000000001';
export const LOCAL_HOME = '00000000-0000-4000-8000-000000000002';
export function base(visibility: Visibility = 'private'): RecordBase {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    createdBy: LOCAL_USER,
    assignedTo: null,
    completedBy: null,
    householdId: LOCAL_HOME,
    visibility,
    revision: 1,
    deletedAt: null,
  };
}
