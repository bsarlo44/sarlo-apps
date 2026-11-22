import { LOCAL_HOME, LOCAL_USER } from './models';
export const SCHEMA_VERSION = 5;
const meta = `id TEXT PRIMARY KEY, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, createdBy TEXT NOT NULL REFERENCES users(id), assignedTo TEXT REFERENCES users(id), completedBy TEXT REFERENCES users(id), householdId TEXT NOT NULL REFERENCES households(id), visibility TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','household')), revision INTEGER NOT NULL CHECK(revision>0), deletedAt TEXT`;
export const migrations = [
  `CREATE TABLE households(id TEXT PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT NOT NULL,householdId TEXT NOT NULL REFERENCES households(id));
INSERT INTO households VALUES('${LOCAL_HOME}','My household');
INSERT INTO users VALUES('${LOCAL_USER}','Me','${LOCAL_HOME}');
CREATE TABLE categories(${meta},name TEXT NOT NULL,icon TEXT NOT NULL,position INTEGER NOT NULL,hidden INTEGER NOT NULL DEFAULT 0);
CREATE TABLE vehicles(${meta},name TEXT NOT NULL,make TEXT NOT NULL,model TEXT NOT NULL,year INTEGER,vin TEXT NOT NULL,mileage INTEGER NOT NULL CHECK(mileage>=0),lastMileageAt TEXT NOT NULL);
CREATE TABLE people(${meta},name TEXT NOT NULL,relationship TEXT NOT NULL,birthday TEXT,notes TEXT NOT NULL);
CREATE TABLE recurrence_rules(${meta},title TEXT NOT NULL,categoryId TEXT REFERENCES categories(id),frequency TEXT NOT NULL CHECK(frequency IN ('daily','weekly','monthly','yearly','days','mileage')),interval INTEGER NOT NULL CHECK(interval>0),basis TEXT NOT NULL CHECK(basis IN ('calendar','completion')),anchorDate TEXT NOT NULL,nextDate TEXT,vehicleId TEXT REFERENCES vehicles(id),mileageInterval INTEGER,nextMileage INTEGER,active INTEGER NOT NULL);
CREATE TABLE occasions(${meta},title TEXT NOT NULL,date TEXT NOT NULL,originalYear INTEGER,kind TEXT NOT NULL CHECK(kind IN ('annual','once','easter','thanksgiving','calendar')),preparation TEXT NOT NULL CHECK(preparation IN ('simple','thoughtful','major')),leapPolicy TEXT NOT NULL CHECK(leapPolicy IN ('feb28','mar1')),personId TEXT REFERENCES people(id),externalId TEXT UNIQUE);
CREATE TABLE ideas(${meta},title TEXT NOT NULL,notes TEXT NOT NULL,personId TEXT REFERENCES people(id),occasionId TEXT REFERENCES occasions(id));
CREATE TABLE tasks(${meta},title TEXT NOT NULL,description TEXT NOT NULL,categoryId TEXT REFERENCES categories(id),dueDate TEXT,reminderAt TEXT,status TEXT NOT NULL CHECK(status IN ('open','completed','skipped','canceled')),priority INTEGER NOT NULL CHECK(priority BETWEEN 0 AND 2),completedAt TEXT,notes TEXT NOT NULL,routineId TEXT REFERENCES recurrence_rules(id),occasionId TEXT REFERENCES occasions(id),generationKey TEXT UNIQUE);
CREATE TABLE task_completions(${meta},taskId TEXT NOT NULL REFERENCES tasks(id),routineId TEXT REFERENCES recurrence_rules(id),title TEXT NOT NULL,status TEXT NOT NULL,occurredAt TEXT NOT NULL,mileage INTEGER,cost REAL,provider TEXT NOT NULL,notes TEXT NOT NULL);
CREATE TABLE mileage_readings(${meta},vehicleId TEXT NOT NULL REFERENCES vehicles(id),mileage INTEGER NOT NULL CHECK(mileage>=0),readAt TEXT NOT NULL);
CREATE TABLE prayer_sessions(${meta},startedAt TEXT NOT NULL,endedAt TEXT NOT NULL,durationSeconds INTEGER NOT NULL CHECK(durationSeconds>0),localDate TEXT NOT NULL,timeZone TEXT NOT NULL,manual INTEGER NOT NULL);
CREATE TABLE prayer_intentions(${meta},title TEXT NOT NULL,notes TEXT NOT NULL,personId TEXT REFERENCES people(id),status TEXT NOT NULL CHECK(status IN ('active','archived')),answeredAt TEXT);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE occasion_preparation_templates(id TEXT PRIMARY KEY,name TEXT NOT NULL,daysBefore INTEGER NOT NULL,label TEXT NOT NULL);
CREATE TABLE generated_preparation_tasks(generationKey TEXT PRIMARY KEY,occasionId TEXT NOT NULL REFERENCES occasions(id),taskId TEXT NOT NULL UNIQUE REFERENCES tasks(id),occurrenceDate TEXT NOT NULL,daysBefore INTEGER NOT NULL);
CREATE TABLE maintenance_records(id TEXT PRIMARY KEY,completionId TEXT NOT NULL UNIQUE REFERENCES task_completions(id),vehicleId TEXT REFERENCES vehicles(id));
CREATE TABLE liturgical_calendar_entries(date TEXT PRIMARY KEY,year INTEGER NOT NULL,title TEXT NOT NULL,season TEXT NOT NULL,rank TEXT,source TEXT NOT NULL,dataVersion TEXT NOT NULL,verifiedAt TEXT NOT NULL,jurisdiction TEXT NOT NULL);
CREATE TABLE calendar_event_links(id TEXT PRIMARY KEY,externalId TEXT NOT NULL UNIQUE,occasionId TEXT NOT NULL REFERENCES occasions(id),direction TEXT NOT NULL);
CREATE TABLE notification_schedule(id INTEGER PRIMARY KEY,sourceId TEXT NOT NULL UNIQUE,fireAt TEXT NOT NULL);
CREATE INDEX tasks_due ON tasks(status,deletedAt,dueDate);
CREATE INDEX occasions_people ON occasions(personId);
CREATE INDEX prayer_date ON prayer_sessions(localDate,deletedAt);
CREATE INDEX task_routine ON tasks(routineId,status);
CREATE INDEX histories ON task_completions(routineId,occurredAt);`,
  `CREATE INDEX ideas_person ON ideas(personId,deletedAt);
CREATE INDEX mileage_vehicle ON mileage_readings(vehicleId,readAt);
CREATE INDEX occasions_external ON occasions(externalId);`,
  `CREATE TABLE care_profiles(${meta},name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('home','pet','family')),detail TEXT NOT NULL,nextDate TEXT,repeatDays INTEGER CHECK(repeatDays IS NULL OR repeatDays BETWEEN 1 AND 3650));
CREATE INDEX care_profiles_kind ON care_profiles(kind,deletedAt);`,
  `CREATE TABLE prayer_events(${meta},kind TEXT NOT NULL CHECK(kind IN ('rosary','confession')),occurredAt TEXT NOT NULL,localDate TEXT NOT NULL,timeZone TEXT NOT NULL,generationKey TEXT NOT NULL UNIQUE,CHECK(visibility='private'));
CREATE INDEX prayer_events_date ON prayer_events(localDate,deletedAt);
CREATE TABLE confession_items(${meta},title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 500),CHECK(visibility='private'));`,
  `CREATE TABLE imported_records(${meta},vehicleId TEXT REFERENCES vehicles(id),profileId TEXT REFERENCES care_profiles(id),kind TEXT NOT NULL CHECK(kind IN ('service','registration','property','component','note')),date TEXT,mileage INTEGER CHECK(mileage IS NULL OR mileage>=0),title TEXT NOT NULL,details TEXT NOT NULL,factKey TEXT NOT NULL,factValue TEXT NOT NULL,provider TEXT NOT NULL,sourceName TEXT NOT NULL,sourceRef TEXT NOT NULL,importKey TEXT NOT NULL UNIQUE,CHECK((vehicleId IS NOT NULL AND profileId IS NULL) OR (vehicleId IS NULL AND profileId IS NOT NULL)),CHECK(visibility='private'));
CREATE INDEX imported_vehicle_date ON imported_records(vehicleId,date,deletedAt);
CREATE INDEX imported_profile ON imported_records(profileId,factKey,deletedAt);`,
];
export interface Statement {
  sql: string;
  values?: (string | number | null)[];
}
export interface Database {
  query<T = Record<string, unknown>>(sql: string, values?: Statement['values']): Promise<T[]>;
  batch(statements: Statement[]): Promise<void>;
  close(): Promise<void>;
}
export async function migrate(db: Database) {
  const [{ user_version }] = await db.query<{ user_version: number }>('PRAGMA user_version');
  if (user_version > SCHEMA_VERSION)
    throw new Error('This database needs a newer version of Steward.');
  for (let v = user_version; v < SCHEMA_VERSION; v++)
    await db.batch([{ sql: migrations[v] }, { sql: `PRAGMA user_version=${v + 1}` }]);
}
