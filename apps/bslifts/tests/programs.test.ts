import {test} from 'node:test';import assert from 'node:assert/strict';
import {initial,makeSession,validate,mergeBackup,completeSession,refreshUpcomingLifts,resetUnfinishedSession,type State}from'../src/engine.ts';
import {applyBridgeAccessories,previewBridgeAccessories,applyEOYBridge,previewEOYBridge,adjustBridgeFinale,bridgePlan,backoffLoad,nextTopLoad,liftsOnDay,sessionWeekday,nextFixedLift,EOY_PROGRAM_ID,LEGACY_PROGRAM_ID}from'../src/programs.ts';

// Fictional 5/3/1 history: one finished bench and one planned squat, plus a run and a weigh-in.
function legacyState():State{const s=initial();s.cycles[0].started='2026-11-17';const bench=makeSession(s,'bench');bench.status='complete';bench.workoutDate='2026-11-17';bench.finished='2026-11-17T18:00:00.000Z';bench.sets.forEach(x=>{x.done=true;x.actualWeight=x.weight;x.actualReps=x.reps;});s.sessions.push(bench);s.sessions.push(makeSession(s,'squat'));s.runs.push({cycle:1,week:1,programDay:'Thursday',id:'run-1',date:'2026-11-19',kind:'run',distance:4,minutes:37,notes:''});s.weights.push({id:'w-1',date:'2026-11-18',weight:195.5});s.week=3;s.day=2;return s;}
const bridge=(s:State)=>s.sessions.filter(w=>w.programId===EOY_PROGRAM_ID);
const at=(s:State,d:string)=>bridge(s).find(w=>w.scheduled===d)!;

test('bridge adds a separate program, cycle and nine dated planned workouts; nothing existing changes',()=>{
 const s=legacyState();const before=structuredClone(s);validate(s);
 const report=applyEOYBridge(s);assert(report.applied);validate(s);
 assert.deepEqual(s.sessions.slice(0,before.sessions.length),before.sessions);
 assert.deepEqual(s.cycles[0],before.cycles[0]);assert.deepEqual(s.runs,before.runs);assert.deepEqual(s.weights,before.weights);assert.deepEqual(s.extraExercises,before.extraExercises);
 assert.equal(s.cycles.length,2);assert.equal(s.cycles[1].fixed,true);assert.equal(s.cycles[1].weeks,3);
 assert.deepEqual(s.programs!.map(p=>p.id),[LEGACY_PROGRAM_ID,EOY_PROGRAM_ID]);
 assert.equal(s.programs![1].kind,'bridge');assert.equal(s.programs![1].start,'2026-12-08');assert.equal(s.programs![1].end,'2026-12-21');
 assert.deepEqual(bridge(s).map(w=>w.scheduled),['2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-14','2026-12-15','2026-12-16','2026-12-18','2026-12-21']);
 assert.deepEqual(bridge(s).map(w=>w.lift),['bench','deadlift','squat','press','squat','bench','deadlift','press','squat']);
 assert(bridge(s).every(w=>w.status==='planned'&&w.cycle===2));
 assert(!bridge(s).some(w=>w.scheduled==='2026-12-17'),'Dec 17 is an adoration day with no lifting');
 assert(bridge(s).every(w=>w.scheduled!>='2026-12-08'&&w.scheduled!<='2026-12-21'),'nothing scheduled after Dec 21');
});

test('applying twice is a no-op and creates no duplicates',()=>{
 const s=legacyState();applyEOYBridge(s);const once=structuredClone(s);
 const again=applyEOYBridge(s);assert(again.applied);assert.deepEqual(s,once);
 assert.equal(s.programs!.filter(p=>p.id===EOY_PROGRAM_ID).length,1);assert.equal(bridge(s).length,9);
});

test('Dec 8 bench is planned, not recorded as completed, with the specified prescription and no bodyweight',()=>{
 const s=legacyState();applyEOYBridge(s);const w=at(s,'2026-12-08');
 assert.equal(w.status,'planned');assert(w.sets.every(x=>!x.done));
 assert.deepEqual(w.sets.filter(x=>x.kind==='main').map(x=>[x.weight,x.reps]),[[195,6]]);
 assert.deepEqual(w.sets.filter(x=>x.kind==='fsl').map(x=>[x.weight,x.reps]),[[185,5],[185,5],[185,5]]);
 const acc=(id:string)=>w.sets.filter(x=>x.exercise===id).map(x=>[x.weight,x.reps]);
 assert.deepEqual(acc('dip'),[[190,10],[190,10],[190,10]]);assert.deepEqual(acc('incline'),[[65,8],[65,8],[65,8]]);assert.deepEqual(acc('curl'),[[40,8],[40,8],[40,8]]);assert.deepEqual(acc('push'),[[76,10],[76,10],[76,10]]);assert.deepEqual(acc('lateral'),[[20,10],[20,10],[20,10]]);
 assert.equal(s.weights.length,1,'uncertain ~198 lb bodyweight is not stored');
});

test('other bridge days match the schedule, including derived 85% backoffs',()=>{
 const s=legacyState();applyEOYBridge(s);const top=(d:string)=>at(s,d).sets.find(x=>x.kind==='main')!;const back=(d:string)=>at(s,d).sets.filter(x=>x.kind==='fsl');
 assert.equal(top('2026-12-09').weight,325);assert.equal(back('2026-12-09')[0].weight,275);
 assert.equal(top('2026-12-10').weight,295);assert.equal(back('2026-12-10')[0].weight,255);
 assert.equal(top('2026-12-11').weight,115);assert.equal(back('2026-12-11')[0].weight,100);
 assert.equal(top('2026-12-14').weight,310);assert.equal(back('2026-12-14')[0].weight,265);assert.equal(back('2026-12-14').length,3);
 assert.equal(top('2026-12-15').weight,200);assert.equal(back('2026-12-15')[0].weight,185);
 assert.equal(top('2026-12-16').weight,335);assert.equal(back('2026-12-16')[0].weight,285);
 assert.equal(top('2026-12-18').weight,115);assert.equal(back('2026-12-18')[0].weight,100);
 assert.equal(backoffLoad(300),255);
});

test('Dec 21 is a full squat workout with accessories, not a light session',()=>{
 const s=legacyState();applyEOYBridge(s);const w=at(s,'2026-12-21');
 assert.equal(w.lift,'squat');assert.equal(w.sets.filter(x=>x.kind==='main').length,1);assert.equal(w.sets.filter(x=>x.kind==='fsl').length,3);
 const counts=Object.fromEntries(w.exercises.map(e=>[e.name,w.sets.filter(x=>x.exercise===e.id).length]));
 assert.deepEqual(counts,{'Bulgarian split squat':3,'Hamstring curl':2,'Leg extension':2,'Calf raise':2,'Ab rollout':2});
 assert.equal(w.exercises.find(e=>e.name==='Ab rollout')!.optional,true);
});

test('Dec 21 load follows Dec 14 performance and never forces a number',()=>{
 const run=(reps:number,effort?:number)=>{const s=legacyState();applyEOYBridge(s);const d14=at(s,'2026-12-14');const t=d14.sets.find(x=>x.kind==='main')!;t.done=true;t.actualWeight=310;t.actualReps=reps;t.effort=effort;d14.status='active';completeSession(s,d14.id);adjustBridgeFinale(s);return at(s,'2026-12-21');};
 const hit=run(6,7);assert.equal(hit.sets.find(x=>x.kind==='main')!.weight,320);assert.equal(hit.sets.find(x=>x.kind==='fsl')!.weight,270);
 assert.equal(run(6,9).sets.find(x=>x.kind==='main')!.weight,315);
 assert.equal(run(5).sets.find(x=>x.kind==='main')!.weight,310,'missed the top of the range: hold, do not drop');
 assert.equal(run(3).sets.find(x=>x.kind==='main')!.weight,310,'no automatic reduction');
 assert.equal(nextTopLoad({weight:195,reps:6,minReps:4,maxReps:6,lowerBody:false}),200);
 const s=legacyState();applyEOYBridge(s);at(s,'2026-12-21').sets[0].done=true;const d14=at(s,'2026-12-14');d14.sets[0].done=true;d14.sets[0].actualReps=6;d14.status='active';completeSession(s,d14.id);
 assert.equal(adjustBridgeFinale(s),false,'a started Dec 21 session is never rewritten');
});

test('week advances by the bridge’s own sessions, finishing after Dec 21',()=>{
 const s=legacyState();applyEOYBridge(s);assert.equal(s.current,2);assert.equal(s.week,1);
 const finish=(d:string)=>{const w=at(s,d);w.status='active';completeSession(s,w.id);};
 ['2026-12-08','2026-12-09','2026-12-10'].forEach(finish);assert.equal(s.week,1);assert.equal(nextFixedLift(s),'press');
 finish('2026-12-11');assert.equal(s.week,2);
 ['2026-12-14','2026-12-15','2026-12-16'].forEach(finish);assert.equal(s.week,2);finish('2026-12-18');assert.equal(s.week,3);
 finish('2026-12-21');assert.equal(s.week,4);assert(s.week>s.cycles.find(c=>c.id===s.current)!.weeks);validate(s);
 assert.equal(s.sessions.filter(w=>w.cycle===1).length,2);
});

test('weekday lookup puts the Thursday Dec 10 squat on Thursday and keeps the 5/3/1 mapping for old cycles',()=>{
 const s=legacyState();applyEOYBridge(s);
 assert.deepEqual(liftsOnDay(s,2,1,3),['squat']);assert.deepEqual(liftsOnDay(s,2,1,0),[]);assert.deepEqual(liftsOnDay(s,2,2,0),['squat']);assert.deepEqual(liftsOnDay(s,2,3,0),['squat']);assert.deepEqual(liftsOnDay(s,2,2,3),[]);
 assert.deepEqual(liftsOnDay(s,1,1,0),['squat']);assert.deepEqual(liftsOnDay(s,1,1,4),['press']);
 assert.equal(sessionWeekday(s,bridge(s)[0]),1);
});

test('5/3/1 refresh and reset never rewrite bridge prescriptions',()=>{
 const s=legacyState();applyEOYBridge(s);const snap=structuredClone(bridge(s));
 assert.equal(refreshUpcomingLifts(s),0);assert.deepEqual(bridge(s),snap);
 assert.throws(()=>resetUnfinishedSession(s,bridge(s)[0].id,300));
});

test('conflicts are reported without changes, an active workout blocks, and an older backup still merges',()=>{
 const s=legacyState();const done=makeSession(s,'press');done.status='complete';done.workoutDate='2026-12-09';done.sets.forEach(x=>{x.done=true;});s.sessions.push(done);
 const report=previewEOYBridge(s);assert.equal(report.conflicts.length,1);assert.match(report.conflicts[0],/will not be changed/);
 const kept=structuredClone(done);applyEOYBridge(s);assert.deepEqual(s.sessions.find(w=>w.id===done.id),kept);
 const blocked=legacyState();blocked.sessions[1].status='active';assert.throws(()=>applyEOYBridge(blocked),/in progress/);assert.equal(blocked.programs,undefined);
 const target=legacyState();applyEOYBridge(target);const old=legacyState();old.sessions=target.sessions.filter(w=>w.cycle===1);
 const merged=mergeBackup(target,old);assert.equal(merged.programs!.length,2);assert.equal(bridge(merged).length,9);
});

test('plan constant covers exactly the nine specified training days',()=>{assert.equal(bridgePlan.length,9);});

test('a backup restores into a fresh installation on a new origin, bridge and programs included',()=>{
 const old=legacyState();applyEOYBridge(old);old.revision=70;
 const fresh=initial();fresh.sessions.push(makeSession(fresh,'squat')); // the auto-created planned session on first launch
 const restored=mergeBackup(fresh,JSON.parse(JSON.stringify(old)));validate(restored);
 const j=(v:unknown)=>JSON.parse(JSON.stringify(v));assert.deepEqual(j(restored.sessions),j(old.sessions));assert.deepEqual(j(restored.programs),j(old.programs));assert.deepEqual(j(restored.cycles),j(old.cycles));assert.equal(restored.current,old.current);assert.deepEqual(j(restored.runs),j(old.runs));assert.deepEqual(j(restored.weights),j(old.weights));
});

test('a fresh bridge gives every workout the user’s own accessories; Dec 8 and Dec 21 keep their specified lists',()=>{
 const s=legacyState();applyEOYBridge(s);
 for(const w of bridge(s))assert(w.exercises.length>0&&w.sets.some(x=>x.kind==='accessory'),w.scheduled);
 assert.deepEqual(at(s,'2026-12-09').exercises.map(e=>e.id),['iso','lat','rear','curl']);
 assert.deepEqual(at(s,'2026-12-08').exercises.map(e=>e.name),['Dip machine','Incline dumbbell bench','Incline dumbbell curl','Cable triceps pushdown','Cable lateral raise']);
 assert.equal(previewBridgeAccessories(s).sessions.length,0);
});

test('bridge workouts created without accessories are topped up from the user’s history, additively and only once',()=>{
 const s=legacyState();applyEOYBridge(s);
 // simulate the earlier release: no accessories on Dec 9–18
 for(const w of bridge(s))if(!['2026-12-08','2026-12-21'].includes(w.scheduled!)){w.exercises=[];w.sets=w.sets.filter(x=>x.kind!=='accessory');}
 // yesterday's real work: deadlift day finished with a top set, backoff and accessories done earlier in history
 const hist=makeSession(s,'deadlift');hist.status='complete';hist.workoutDate='2026-12-08';
 for(const [id,w,r] of [['iso',270,8],['lat',160,8],['rear',22.5,10],['curl',35,8]] as const){hist.sets.filter(x=>x.exercise===id).forEach(x=>{x.done=true;x.actualWeight=w;x.actualReps=r;});}
 s.sessions.push(hist);
 // today's deadlift is finished and its logged sets must not change
 const dec9=at(s,'2026-12-09');dec9.status='complete';dec9.sets[0].done=true;dec9.sets[0].actualWeight=325;dec9.sets[0].actualReps=8;
 dec9.sets.splice(1,0,{id:'extra',exercise:'deadlift',kind:'main',weight:365,reps:4,plus:false,done:true,actualWeight:365,actualReps:4,added:true});
 const logged=structuredClone(dec9.sets);const before=structuredClone(s.sessions.filter(w=>w.programId!==EOY_PROGRAM_ID));
 const preview=previewBridgeAccessories(s);assert.equal(preview.sessions.length,7,'every bridge day except Dec 8 and Dec 21');
 const report=applyBridgeAccessories(s);assert.equal(report.sessions.length,7);validate(s);
 const w9=at(s,'2026-12-09');
 assert.deepEqual(w9.sets.slice(0,logged.length).map(x=>x.id),logged.map(x=>x.id),'logged sets untouched and in place');
 assert.deepEqual(w9.sets.filter(x=>x.kind!=='accessory'),logged.filter(x=>x.kind!=='accessory'));
 const row=(id:string)=>w9.sets.filter(x=>x.exercise===id);
 assert.deepEqual([row('iso')[0].weight,row('lat')[0].weight,row('rear')[0].weight,row('curl')[0].weight],[270,160,22.5,35],'weights follow history');
 assert(row('iso').every(x=>!x.done&&x.optional),'finished workout: new sets are optional and unlogged');assert.equal(w9.status,'complete');
 assert(s.audit.some(a=>a.reason.includes('Accessory work added')&&a.session?.id===w9.id));
 assert.deepEqual(s.sessions.filter(w=>w.programId!==EOY_PROGRAM_ID),before,'nothing outside the bridge changes');
 const planned=at(s,'2026-12-10');assert(planned.sets.filter(x=>x.kind==='accessory').every(x=>!x.optional||planned.exercises.find(e=>e.id===x.exercise)?.optional));
 const once=structuredClone(s);applyBridgeAccessories(s);assert.deepEqual(s,once,'second run is a no-op');
});
