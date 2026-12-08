import{test}from'node:test';import assert from'node:assert/strict';
import{initial,ensureSession,completeSession,validate,mergeBackup}from'../src/engine.ts';
import{sessionDate,recordWorkout,setWorkoutDate,isLocalDate}from'../src/dates.ts';
import{exportCsv}from'../src/export.ts';import{workoutReport,previousCompletedSession}from'../src/report.ts';
test('backfilled workout retains phone timestamps and attributed date through completion and JSON restore',()=>{
 const s=initial(),w=ensureSession(s,'bench');const created=w.created;
 recordWorkout(w,'2026-11-17');w.status='active';const recorded=w.recordedAt;assert(recorded?.includes('T'));
 completeSession(s,w.id);const finished=w.finished;assert.equal(w.workoutDate,'2026-11-17');assert.equal(w.created,created);assert.equal(w.recordedAt,recorded);assert(finished?.includes('T'));
 setWorkoutDate(w,'2026-11-16');assert.equal(w.finished,finished);assert.equal(w.recordedAt,recorded);assert.equal(s.week,1);
 const restored=mergeBackup(initial(),JSON.parse(JSON.stringify(s)));validate(restored);assert.deepEqual(restored.sessions.find(x=>x.id===w.id),w);
 const csv=exportCsv(s),row=csv.split('\r\n')[1];assert(row.startsWith('"set","2026-11-16"'));assert(row.includes(`"${recorded}","${created}","${finished}"`));
 const report=workoutReport(s,w);assert(report.includes('Workout date: 2026-11-16'));assert(report.includes(`Recorded on phone: ${recorded}`));assert(report.includes(`Finished/logged: ${finished}`));
});
test('legacy backups keep original timestamps without inventing a workout date; invalid dates reject',()=>{
 const s=initial(),w=ensureSession(s,'squat');w.status='complete';w.finished='2026-11-18T15:00:00Z';const before=JSON.stringify(s);
 validate(s);assert.equal(sessionDate(w),new Date(w.finished).toLocaleDateString('en-CA'));assert.equal(JSON.stringify(s),before);assert.equal(w.workoutDate,undefined);assert.equal(w.recordedAt,undefined);
 assert.equal(isLocalDate('2026-02-30'),false);assert.equal(isLocalDate('2028-02-29'),true);assert.throws(()=>setWorkoutDate(w,'2026-02-30'));
 w.workoutDate='2026-13-01';assert.throws(()=>validate(s));w.workoutDate='2026-11-17';w.recordedAt='yesterday';assert.throws(()=>validate(s));
});
test('analysis comparison follows attributed dates rather than the order workouts were entered',()=>{
 const s=initial();const target=ensureSession(s,'bench');target.status='complete';target.workoutDate='2026-11-16';target.finished='2026-11-22T15:00:00Z';
 const previous=structuredClone(target);previous.id='prior';previous.workoutDate='2026-11-09';previous.finished='2026-11-23T15:00:00Z';
 const later=structuredClone(target);later.id='later';later.workoutDate='2026-11-20';later.finished='2026-11-21T15:00:00Z';s.sessions.push(previous,later);
 assert.equal(previousCompletedSession(s,target)?.id,'prior');
});
test('backfilled runs and rest retain separate recordedAt and date in JSON and consistent CSV columns',()=>{
 const s=initial();for(const kind of ['run','rest'])s.runs.push({id:kind,kind,date:'2026-11-21',recordedAt:'2026-11-22T14:00:00Z',distance:kind==='run'?4:0,minutes:kind==='run'?40:0,notes:'',cycle:1,week:1,programDay:'Saturday'});
 s.weights.push({id:'weight',date:'2026-11-21',weight:195});validate(s);const json=JSON.parse(JSON.stringify(s));assert.equal(json.runs[1].date,'2026-11-21');assert.equal(json.runs[1].recordedAt,'2026-11-22T14:00:00Z');
 const rows=exportCsv(s).split('\r\n').map(row=>row.split(','));assert(rows.every(row=>row.length===17));assert.equal(rows[1][1],'"2026-11-21"');assert.equal(rows[2][14],'"2026-11-22T14:00:00Z"');
});
