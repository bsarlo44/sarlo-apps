import {test} from 'node:test';import assert from 'node:assert/strict';
import {initial,makeSession,validate,completeSession,mergeBackup,type State,type Lift,lifts}from'../src/engine.ts';
import {applyEOYBridge,EOY_PROGRAM_ID,programStatus,liftsOnDay}from'../src/programs.ts';
import {applyStrength2027,previewStrength2027,refreshProgramLoads,generateNextCycle,previewNextCycle,suggestedLoad,backoffPlan,S27_ID,startingLoads,cycleStart}from'../src/strength2027.ts';

function base():State{const s=initial();s.cycles[0].started='2026-11-17';const b=makeSession(s,'bench');b.status='complete';b.workoutDate='2026-11-17';b.sets.forEach(x=>{x.done=true;x.actualWeight=x.weight;x.actualReps=x.reps;});s.sessions.push(b);s.runs.push({cycle:1,week:1,programDay:'Thursday',id:'r1',date:'2026-11-19',kind:'run',distance:4,minutes:37,notes:''});s.weights.push({id:'w1',date:'2026-11-18',weight:195.5});return s;}
const s27=(s:State)=>s.sessions.filter(w=>w.programId===S27_ID);
const find=(s:State,cycle:number,week:number,lift:Lift)=>s27(s).find(w=>w.cycle===cycle&&w.week===week&&w.lift===lift)!;
const top=(w:{sets:{kind:string;weight:number}[]})=>(w.sets.find(x=>x.kind==='main') as {weight:number}).weight;
function log(s:State,w:ReturnType<typeof find>,weight:number,reps:number,effort?:number,backReps?:number){w.status='active';const t=w.sets.find(x=>x.kind==='main'&&x.plus)!;t.done=true;t.actualWeight=weight;t.actualReps=reps;t.effort=effort;for(const x of w.sets.filter(x=>x.kind==='fsl')){x.done=true;x.actualWeight=x.weight;x.actualReps=backReps??x.reps;}completeSession(s,w.id);}
function finishAll(s:State,cycle:number){for(const w of s27(s).filter(w=>w.cycle===cycle&&w.status==='planned')){w.status='active';completeSession(s,w.id);}}

test('Strength Progression 2027 is a separate program starting Mon Jan 4 with the specified weekly schedule',()=>{
 const s=base();applyEOYBridge(s);const before=structuredClone(s);const r=applyStrength2027(s);assert(r.applied);validate(s);
 const p=s.programs!.find(x=>x.id===S27_ID)!;assert.equal(p.start,'2027-01-04');assert.equal(p.kind,'program');
 const cyc=s.cycles.at(-1)!;assert.equal(cyc.weeks,4);assert.equal(cyc.fixed,true);assert.equal(cyc.started,'2027-01-04');
 const mine=s27(s);assert.equal(mine.length,16);
 const dates=mine.map(w=>w.scheduled!).sort();assert.equal(dates[0],'2027-01-04');assert.equal(dates.at(-1),'2027-01-29');
 assert(!mine.some(w=>w.scheduled!>='2027-01-01'&&w.scheduled!<'2027-01-04'),'nothing on Jan 1–3');
 const w1=mine.filter(w=>w.week===1).sort((a,b)=>a.scheduled!.localeCompare(b.scheduled!));
 assert.deepEqual(w1.map(w=>[w.scheduled,w.lift]),[['2027-01-04','squat'],['2027-01-05','bench'],['2027-01-06','deadlift'],['2027-01-08','press']]);
 assert.deepEqual(liftsOnDay(s,cyc.id,1,3),[],'Thursday is adoration');assert.deepEqual(liftsOnDay(s,cyc.id,1,5),[],'Saturday run is not a lifting day');
 // December bridge and legacy records are untouched; the bridge is archived, not removed
 assert.deepEqual(s.sessions.slice(0,before.sessions.length),before.sessions);
 assert.equal(s.programs!.find(x=>x.id===EOY_PROGRAM_ID)!.archived,true);assert.equal(s.sessions.filter(w=>w.programId===EOY_PROGRAM_ID).length,9);
 assert.equal(programStatus(s.programs!.find(x=>x.id===EOY_PROGRAM_ID)!,'2027-01-04'),'archived');assert.equal(programStatus(p,'2027-01-04'),'active');assert.equal(programStatus(p,'2026-12-30'),'upcoming');
 assert.equal(s.current,cyc.id);assert.equal(s.week,1);
});

test('applying twice changes nothing',()=>{const s=base();applyStrength2027(s);const once=structuredClone(s);applyStrength2027(s);assert.deepEqual(s,once);assert.equal(s27(s).length,16);});

test('Cycle 1 targets match the planning table; Week 4 is the specified reduced volume',()=>{
 const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id; const exp:Record<Lift,[number,number,number][]>={squat:[[300,6,4],[305,6,4],[310,5,3]],bench:[[195,7,5],[200,6,4],[205,5,3]],deadlift:[[325,7,5],[335,6,4],[345,5,3]],press:[[115,7,5],[120,6,4],[125,5,3]]};
 for(const l of lifts)for(let wk=1;wk<=3;wk++){const x=find(s,c,wk,l).sets.find(x=>x.kind==='main')!;assert.deepEqual([x.weight,x.reps,x.repMin],exp[l][wk-1],`${l} w${wk}`);assert.equal(x.plus,true);}
 const dl=(l:Lift)=>find(s,c,4,l).sets.filter(x=>x.kind==='main').map(x=>[x.weight,x.reps]);
 assert.deepEqual(dl('squat'),[[245,5],[245,5]]);assert.deepEqual(dl('bench'),[[160,5],[160,5]]);assert.deepEqual(dl('deadlift'),[[265,5],[265,5]]);assert.deepEqual(dl('press'),[[95,5],[95,5]]);
 assert(find(s,c,4,'squat').sets.every(x=>x.kind!=='fsl'&&!x.plus));
 const fri=find(s,c,4,'press');assert.deepEqual(fri.sets.filter(x=>x.exercise==='benchvol').map(x=>[x.weight,x.reps]),[[135,6],[135,6]]);
 // accessory volume is about half in the reduced week
 assert.equal(find(s,c,1,'squat').sets.filter(x=>x.exercise==='split').length,3);assert.equal(find(s,c,4,'squat').sets.filter(x=>x.exercise==='split').length,2);
 assert.equal(find(s,c,1,'squat').sets.filter(x=>x.exercise==='ham').length,2);assert.equal(find(s,c,4,'squat').sets.filter(x=>x.exercise==='ham').length,1);
});

test('weekly structure and accessories match the spec; Friday bench volume lives in the OHP session',()=>{
 const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id;const names=(l:Lift)=>find(s,c,1,l).exercises.map(e=>e.name);
 assert.deepEqual(names('squat'),['Bulgarian split squat','Hamstring curl','Leg extension','Calf raise','Ab rollout']);
 assert.deepEqual(names('bench'),['Incline dumbbell press','Dip machine','Lateral raise','Cable triceps pushdown']);
 assert.deepEqual(names('deadlift'),['Supported iso-lateral row','Pull-ups','Rear-delt fly','Incline dumbbell curl','Hanging leg raise']);
 assert.deepEqual(names('press'),['Flat bench volume','Chest-supported row','Pec deck','Cable lateral raise','Hammer curl','Triceps extension']);
 const press=find(s,c,1,'press');assert.equal(press.sets.filter(x=>x.exercise==='benchvol').length,3);assert.equal(press.exercises.find(e=>e.id==='benchvol')!.min,6);assert.equal(press.exercises.find(e=>e.id==='benchvol')!.max,8);
 assert.equal(find(s,c,1,'squat').sets.filter(x=>x.kind==='fsl').length,3);assert.equal(find(s,c,1,'deadlift').sets.filter(x=>x.kind==='fsl').length,3);
});

test('a new calendar week never raises a load; only logged performance does',()=>{
 const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id;
 const w2=top(find(s,c,2,'squat'));assert.equal(refreshProgramLoads(s),0);assert.equal(top(find(s,c,2,'squat')),w2);assert.equal(w2,305);
 assert.equal(previewNextCycle(s).allowed,false,'cannot generate the next cycle without finishing this one');
});

test('Week 1 result drives Week 2: earned progression, held load, and no automatic drops',()=>{
 const run=(lift:Lift,reps:number,effort?:number)=>{const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id;log(s,find(s,c,1,lift),lift==='squat'?300:lift==='bench'?195:lift==='deadlift'?325:115,reps,effort);refreshProgramLoads(s);return {s,c};};
 {const {s,c}=run('squat',6,7);assert.equal(top(find(s,c,2,'squat')),310,'6 clean reps @7 → +10 lower body');assert.equal(top(find(s,c,3,'squat')),310,'week 3 never below week 2');}
 {const {s,c}=run('squat',6,9);assert.equal(top(find(s,c,2,'squat')),305);}
 {const {s,c}=run('squat',6,10);assert.equal(top(find(s,c,2,'squat')),300,'a grinder holds');}
 {const {s,c}=run('squat',4);assert.equal(top(find(s,c,2,'squat')),300,'missed target: hold at what was lifted, not the table 305');assert.equal(find(s,c,1,'squat').status,'complete','a miss is not a failed workout');}
 {const {s,c}=run('bench',6,8);assert.equal(top(find(s,c,2,'bench')),200,'upper body +5');}
 {const {s,c}=run('press',7,8);assert.equal(top(find(s,c,2,'press')),120);assert.equal(top(find(s,c,4,'press')),95,'week 4 stays as prescribed');}
 // a started Week 2 session is never rewritten
 const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id;find(s,c,2,'squat').sets[0].done=true;log(s,find(s,c,1,'squat'),300,6,7);refreshProgramLoads(s);assert.equal(top(find(s,c,2,'squat')),305);
});

test('backoffs hold until every set reaches 6 clean reps, then +5 and restart at 4',()=>{
 const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id;
 assert.deepEqual(backoffPlan(s,'squat',300),{weight:255,reps:5});
 log(s,find(s,c,1,'squat'),300,6,7,5);assert.deepEqual(backoffPlan(s,'squat',310),{weight:255,reps:5});
 const s2=base();applyStrength2027(s2);log(s2,find(s2,c,1,'squat'),300,6,7,6);assert.deepEqual(backoffPlan(s2,'squat',310),{weight:260,reps:4});
 assert.deepEqual(backoffPlan(s2,'squat',300),{weight:260,reps:4});assert.deepEqual(backoffPlan(s2,'squat',280),{weight:245,reps:4},'clamped to 88% of a lighter top set');
});

test('Friday bench volume progresses 3×6 → 3×8, then +5 lb and restarts at 3×6',()=>{
 const s=base();applyStrength2027(s);const c=s.cycles.at(-1)!.id;const fri=find(s,c,1,'press');
 assert.deepEqual(fri.sets.filter(x=>x.exercise==='benchvol').map(x=>[x.weight,x.reps]),[[165,6],[165,6],[165,6]]);
 fri.status='active';fri.sets.filter(x=>x.exercise==='benchvol').forEach(x=>{x.done=true;x.actualWeight=165;x.actualReps=8;});completeSession(s,fri.id);
 // cycle 2 reflects it (generation requires a finished cycle)
 finishAll(s,c);const r=generateNextCycle(s);assert(r);const c2=s.cycles.at(-1)!.id;
 assert.deepEqual(find(s,c2,1,'press').sets.filter(x=>x.exercise==='benchvol').map(x=>[x.weight,x.reps]),[[170,6],[170,6],[170,6]]);
});

test('Cycle 2 and 3 are generated from completed training, on Feb 1 and Mar 1, then the program ends',()=>{
 const s=base();applyEOYBridge(s);applyStrength2027(s);const c1=s.cycles.at(-1)!.id;
 log(s,find(s,c1,1,'squat'),300,6,7);log(s,find(s,c1,1,'bench'),195,6,8);log(s,find(s,c1,1,'deadlift'),325,5,9);log(s,find(s,c1,1,'press'),115,7,8);
 refreshProgramLoads(s);finishAll(s,c1);
 const prev=previewNextCycle(s);assert(prev.allowed);assert.equal(prev.index,2);
 generateNextCycle(s);validate(s);const c2=s.cycles.at(-1)!.id;
 assert.equal(s.cycles.at(-1)!.started,'2027-02-01');assert.equal(cycleStart(3),'2027-03-01');
 const dates=s27(s).filter(w=>w.cycle===c2).map(w=>w.scheduled!).sort();assert.equal(dates[0],'2027-02-01');assert.equal(dates.at(-1),'2027-02-26');
 // loads come from the logged top sets (Week 1 results were the latest completed ones for each lift, since the rest were auto-finished without sets)
 assert.equal(top(find(s,c2,1,'squat')),suggestedLoad(s,'squat').weight);
 finishAll(s,c2);generateNextCycle(s);assert.equal(s.cycles.at(-1)!.started,'2027-03-01');finishAll(s,s.cycles.at(-1)!.id);
 assert.equal(previewNextCycle(s).allowed,false);assert.throws(()=>generateNextCycle(s));
 assert.equal(s.programs!.find(p=>p.id===S27_ID)!.cycleIds.length,3);assert.equal(s27(s).length,48);
});

test('December results feed the suggested January starting loads without overwriting the editable defaults',()=>{
 const s=base();applyEOYBridge(s);const dec=s.sessions.find(w=>w.programId===EOY_PROGRAM_ID&&w.scheduled==='2026-12-16')!;dec.status='active';const t=dec.sets.find(x=>x.kind==='main')!;t.done=true;t.actualWeight=335;t.actualReps=6;t.effort=8;completeSession(s,dec.id);
 const r=previewStrength2027(s);assert.equal(r.suggestions.deadlift.weight,345);assert.match(r.suggestions.deadlift.basis!,/335 × 6/);assert.deepEqual(r.defaults,startingLoads());
 // user edits a starting load before the first session
 applyStrength2027(s,{...startingLoads(),deadlift:335});const c=s.cycles.at(-1)!.id;assert.equal(top(find(s,c,1,'deadlift')),335);assert.equal(top(find(s,c,2,'deadlift')),345);assert.equal(top(find(s,c,3,'deadlift')),355);
 assert.throws(()=>applyStrength2027(base(),{...startingLoads(),squat:0}));
});

test('blocked by an active workout; conflicts are reported; old backups still merge',()=>{
 const blocked=base();blocked.sessions.push(makeSession(blocked,'squat'));blocked.sessions.at(-1)!.status='active';assert.throws(()=>applyStrength2027(blocked),/in progress/);assert.equal(blocked.programs,undefined);
 const s=base();const done=makeSession(s,'press');done.status='complete';done.workoutDate='2027-01-05';done.sets.forEach(x=>{x.done=true;});s.sessions.push(done);
 assert.equal(previewStrength2027(s).conflicts.length,1);const kept=structuredClone(done);applyStrength2027(s);assert.deepEqual(s.sessions.find(w=>w.id===done.id),kept);
 const target=base();applyStrength2027(target);const old=base();old.sessions=target.sessions.filter(w=>w.cycle===1);const merged=mergeBackup(target,old);assert.equal(merged.programs!.length,1);
 void EOY_PROGRAM_ID;
});
