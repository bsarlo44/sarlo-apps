import{uid,round,validate,accessorySuggestion,type State,type Session,type SetRecord,type Exercise,type Lift,lifts}from'./engine';
import{localDate,sessionDate}from'./dates';
import{EOY_PROGRAM_ID,nextTopLoad}from'./programs';

export const S27_ID='strength-progression-2027';
export const S27_NAME='Strength Progression 2027';
export const S27_START='2027-01-04';
export const S27_END='2027-03-28';
export const S27_MAX_CYCLES=3;
/** A top set of this many clean reps earns the next load. Fixed by the program, not by the week. */
export const PROGRESS_REPS=6;

type Range=[number,number];
// Cycle 1 planning targets (editable at start). Weeks 2–3 are re-derived from actual results as you train.
const table:Record<Lift,{loads:[number,number,number];ranges:[Range,Range,Range];step:number;deload:number;lower:boolean}>={
 squat:{loads:[300,305,310],ranges:[[4,6],[4,6],[3,5]],step:5,deload:245,lower:true},
 bench:{loads:[195,200,205],ranges:[[5,7],[4,6],[3,5]],step:5,deload:160,lower:false},
 deadlift:{loads:[325,335,345],ranges:[[5,7],[4,6],[3,5]],step:10,deload:265,lower:true},
 press:{loads:[115,120,125],ranges:[[5,7],[4,6],[3,5]],step:5,deload:95,lower:false}
};
export const startingLoads=():Record<Lift,number>=>({squat:300,bench:195,deadlift:325,press:115});
/** Friday flat-bench volume starts at 3 × 6; this load is an assumption (about 85% of the Week 1 bench top set). */
export const BENCH_VOLUME_START=165;
const DELOAD_RATIO=.82;

type Acc={id:string;name:string;sets:number;min:number;max:number;weight:number;unit:string;step?:number;optional?:boolean};
const acc=(id:string,name:string,sets:number,min:number,max:number,weight:number,unit='lb',optional=false,step=5):Acc=>({id,name,sets,min,max,weight,unit,optional,step});
export const accessoriesFor:Record<Lift,Acc[]>={
 squat:[acc('split','Bulgarian split squat',3,8,10,45,'lb / side · reps / leg'),acc('ham','Hamstring curl',2,10,12,50),acc('leg','Leg extension',2,10,15,190),acc('calf','Calf raise',2,12,15,190),acc('rollout','Ab rollout',2,8,12,0,'bodyweight',true)],
 bench:[acc('incline','Incline dumbbell press',2,8,10,65,'lb / dumbbell'),acc('dip','Dip machine',2,8,12,180),acc('lateral','Lateral raise',3,12,15,0,'lb / dumbbell'),acc('push','Cable triceps pushdown',2,10,12,65)],
 deadlift:[acc('iso','Supported iso-lateral row',3,8,10,270),acc('pullup','Pull-ups',3,6,10,0,'bodyweight · add load'),acc('rear','Rear-delt fly',2,12,15,20,'lb / dumbbell'),acc('curl','Incline dumbbell curl',3,8,12,40,'lb / dumbbell'),acc('legraise','Hanging leg raise',2,8,12,0,'bodyweight',true)],
 press:[acc('benchvol','Flat bench volume',3,6,8,BENCH_VOLUME_START),acc('row','Chest-supported row',2,10,12,0),acc('pec','Pec deck',2,10,15,0),acc('cablelateral','Cable lateral raise',2,12,15,0,'lb / side'),acc('hammer','Hammer curl',2,10,12,0,'lb / dumbbell'),acc('extension','Triceps extension',2,10,12,0,'lb',true)]
};
const dayOffset:Record<Lift,number>={squat:0,bench:1,deadlift:2,press:4};

export function addDays(date:string,n:number):string{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDate(d);}
export const cycleStart=(index:number)=>addDays(S27_START,28*(index-1));
export const backoffWeight=(top:number)=>round(top*.85,5);

/** Most recent completed heavy top set for a lift, across every program (December results feed January). */
export function latestTopSet(s:State,lift:Lift):{weight:number;reps:number;effort?:number;date:string}|undefined{
 const done=s.sessions.filter(w=>w.lift===lift&&w.status==='complete'&&!w.repeat).map(w=>({w,x:w.sets.find(x=>x.kind==='main'&&x.plus&&x.done&&(x.actualReps??0)>0)})).filter(e=>e.x).sort((a,b)=>sessionDate(a.w).localeCompare(sessionDate(b.w)));
 const last=done.at(-1);return last&&{weight:last.x!.actualWeight??last.x!.weight,reps:last.x!.actualReps??last.x!.reps,effort:last.x!.effort,date:sessionDate(last.w)};
}
/** What the progressive-overload rule suggests next. Weight only changes after an earned progression. */
export function suggestedLoad(s:State,lift:Lift):{weight:number;basis?:string}{
 const top=latestTopSet(s,lift);if(!top)return {weight:startingLoads()[lift]};
 const weight=nextTopLoad({weight:top.weight,reps:top.reps,effort:top.effort,minReps:3,maxReps:PROGRESS_REPS,lowerBody:table[lift].lower});
 return {weight,basis:`${top.weight} × ${top.reps}${top.effort?` @${top.effort}`:''} on ${top.date}`};
}
/** Backoffs: ~85% of the top set, kept within 80–88%; +5 lb (restart at 4 reps) once every prior backoff set reached 6 clean reps. */
export function backoffPlan(s:State,lift:Lift,top:number):{weight:number;reps:number}{
 const lo=round(top*.8,5),hi=round(top*.88,5);const clamp=(n:number)=>Math.min(hi,Math.max(lo,n));
 const prev=s.sessions.filter(w=>w.lift===lift&&w.status==='complete'&&!w.repeat).sort((a,b)=>sessionDate(a).localeCompare(sessionDate(b))).map(w=>w.sets.filter(x=>x.kind==='fsl'&&x.done&&!x.added)).filter(x=>x.length).at(-1);
 if(!prev)return {weight:backoffWeight(top),reps:5};
 const w0=prev[0].actualWeight??prev[0].weight;const earned=prev.every(x=>(x.actualWeight??x.weight)===w0&&(x.actualReps??x.reps)>=PROGRESS_REPS);
 return earned?{weight:clamp(w0+5),reps:4}:{weight:clamp(w0),reps:5};
}

function exerciseFrom(a:Acc):Exercise{return {id:a.id,name:a.name,sets:a.sets,min:a.min,max:a.max,weight:a.weight,step:a.step??5,unit:a.unit,optional:a.optional};}

export type WeekLoads=Record<Lift,{top:number;range:Range}>;
export function weekLoads(w1:Record<Lift,number>,week:1|2|3):WeekLoads{
 return Object.fromEntries(lifts.map(l=>[l,{top:w1[l]+table[l].step*(week-1),range:table[l].ranges[week-1]}])) as WeekLoads;
}

function heavySession(s:State,cycleId:number,date:string,week:number,lift:Lift,top:number,range:Range):Session{
 const sets:SetRecord[]=[];const add=(exercise:string,kind:SetRecord['kind'],weight:number,reps:number,plus=false,optional=false,repMin?:number)=>sets.push({id:uid(),exercise,kind,weight,reps,plus,optional,done:false,repMin});
 const reduced=week===4;
 if(reduced){for(let i=0;i<2;i++)add(lift,'main',top,5);}
 else{
  add(lift,'main',top,range[1],true,false,range[0]);
  const b=backoffPlan(s,lift,top);const count=lift==='deadlift'&&week===3?2:3;
  for(let i=0;i<count;i++)add(lift,'fsl',b.weight,b.reps);
 }
 const exercises:Exercise[]=[];
 for(const a of accessoriesFor[lift]){
  const e=exerciseFrom(a);const suggestion=accessorySuggestion(s,e);
  let weight=suggestion.weight;let setsN=a.sets;let reps=a.min;
  if(reduced){setsN=a.optional?a.sets:Math.max(1,Math.round(a.sets/2));if(a.id==='benchvol'){weight=round(weight*DELOAD_RATIO,5);setsN=2;}}
  e.sets=setsN;exercises.push(e);
  for(let i=0;i<setsN;i++)add(a.id,'accessory',weight,reps,false,!!a.optional);
 }
 return {id:uid(),cycle:cycleId,week,lift,tm:top,exercises,sets,status:'planned',created:new Date().toISOString(),scheduled:addDays(date,dayOffset[lift]),programId:S27_ID};
}

/** All 16 workouts of one 4-week cycle. */
export function buildCycleSessions(s:State,cycleId:number,cycleIndex:number,w1:Record<Lift,number>,exactDeload=false):Session[]{
 const out:Session[]=[];const start=cycleStart(cycleIndex);
 for(let week=1;week<=4;week++){
  const weekStart=addDays(start,7*(week-1));
  for(const lift of lifts){
   if(week===4){const top=exactDeload?table[lift].deload:round(w1[lift]*DELOAD_RATIO,5);out.push(heavySession(s,cycleId,weekStart,4,lift,top,[5,5]));}
   else{const l=weekLoads(w1,week as 1|2|3)[lift];out.push(heavySession(s,cycleId,weekStart,week,lift,l.top,l.range));}
  }
 }
 return out;
}

export type S27Report={applied:boolean;blocked:string[];conflicts:string[];notes:string[];suggestions:Record<Lift,{weight:number;basis?:string}>;defaults:Record<Lift,number>};
export function previewStrength2027(s:State):S27Report{
 const suggestions=Object.fromEntries(lifts.map(l=>[l,suggestedLoad(s,l)])) as S27Report['suggestions'];
 const base:S27Report={applied:false,blocked:[],conflicts:[],notes:[],suggestions,defaults:startingLoads()};
 if(s.programs?.some(p=>p.id===S27_ID))return {...base,applied:true};
 if(s.sessions.some(w=>w.status==='active'))base.blocked.push('A workout is still in progress. Finish or skip it before starting the new program.');
 for(const w of s.sessions){if(w.programId)continue;const d=w.status==='planned'?(w.workoutDate??w.scheduled):sessionDate(w);if(d&&d>=S27_START&&(w.status!=='planned'||w.sets.some(x=>x.done)))base.conflicts.push(`${w.lift} workout already recorded on ${d} (${w.status}). It will not be changed.`);}
 const open=s.sessions.filter(w=>w.programId===EOY_PROGRAM_ID&&w.status==='planned'&&!w.sets.some(x=>x.done)).length;
 if(open)base.notes.push(`${open} EOY Bridge workout${open===1?' is':'s are'} still unlogged. They stay in History as planned and are not counted in January.`);
 return base;
}

/** Additive and idempotent: new program + Cycle 1 sessions; archives the finished bridge. Nothing recorded is modified. */
export function applyStrength2027(s:State,startLoads:Record<Lift,number>=startingLoads()):S27Report{
 const report=previewStrength2027(s);
 if(report.applied)return report;if(report.blocked.length)throw Error(report.blocked[0]);
 for(const l of lifts)if(!Number.isFinite(startLoads[l])||startLoads[l]<45||startLoads[l]>1500)throw Error('Enter a valid starting load for each lift.');
 const programs=s.programs??[];const cycleId=Math.max(0,...s.cycles.map(c=>c.id))+1;
 programs.push({id:S27_ID,name:S27_NAME,kind:'program',start:S27_START,end:S27_END,cycleIds:[cycleId],note:'Three 4-week cycles. Loads progress from completed performance, not the calendar.'});
 const bridge=programs.find(p=>p.id===EOY_PROGRAM_ID);if(bridge)bridge.archived=true;
 s.programs=programs;
 s.cycles.push({id:cycleId,tm:{...s.settings.tm},weeks:4,started:S27_START,programId:S27_ID,fixed:true});
 const exact=lifts.every(l=>startLoads[l]===startingLoads()[l]);
 s.sessions.push(...buildCycleSessions(s,cycleId,1,startLoads,exact));
 s.current=cycleId;s.week=1;s.day=0;
 s.audit.push({id:uid(),date:new Date().toISOString(),reason:`${S27_NAME} added: Cycle 1 (16 planned workouts, Jan 4–31). Additive only; EOY Bridge 2026 archived with all its workouts kept.`});
 validate(s);return {...report,applied:true};
}

const program=(s:State)=>s.programs?.find(p=>p.id===S27_ID);
/**
 * After a heavy session is completed, re-derive the next unstarted exposure of that lift from the ACTUAL top set.
 * Calendar weeks alone never raise a load. Week 4 (reduced volume) is left as prescribed.
 */
export function refreshProgramLoads(s:State):number{
 const p=program(s);if(!p)return 0;let changed=0;
 for(const lift of lifts){
  const cycleSessions=s.sessions.filter(w=>w.programId===S27_ID&&w.lift===lift&&p.cycleIds.includes(w.cycle)).sort((a,b)=>(a.scheduled??'').localeCompare(b.scheduled??''));
  const done=[...cycleSessions].reverse().find(w=>w.status==='complete'&&w.week<4&&w.sets.some(x=>x.kind==='main'&&x.plus&&x.done));
  if(!done)continue;
  const top=done.sets.find(x=>x.kind==='main'&&x.plus&&x.done)!;
  const next=nextTopLoad({weight:top.actualWeight??top.weight,reps:top.actualReps??top.reps,effort:top.effort,minReps:3,maxReps:PROGRESS_REPS,lowerBody:table[lift].lower});
  const future=cycleSessions.filter(w=>w.cycle===done.cycle&&w.week>done.week&&w.week<4&&w.status==='planned'&&w.sets.every(x=>!x.done&&!x.skipped&&x.actualWeight===undefined));
  let floor=next;
  for(const w of future){
   const main=w.sets.find(x=>x.kind==='main')!;
   const target=w.week===done.week+1?next:Math.max(main.weight,floor);floor=Math.max(floor,target);
   if(main.weight===target)continue;
   const before=structuredClone(w);const b=backoffPlan(s,lift,target);
   w.tm=target;main.weight=target;
   for(const x of w.sets)if(x.kind==='fsl'){x.weight=b.weight;x.reps=b.reps;}
   s.audit.push({id:uid(),date:new Date().toISOString(),reason:`${lift} week ${w.week} load ${before.sets[0].weight} → ${target}, from the logged top set ${top.actualWeight??top.weight} × ${top.actualReps??top.reps}; previous prescription preserved`,session:before});changed++;
  }
 }
 return changed;
}

export function cycleComplete(s:State,cycleId:number):boolean{
 const mine=s.sessions.filter(w=>w.programId===S27_ID&&w.cycle===cycleId&&!w.repeat);return mine.length>0&&mine.every(w=>w.status==='complete'||w.status==='skipped');
}
export type NextCycleReport={allowed:boolean;reason?:string;index:number;loads:Record<Lift,{weight:number;basis?:string}>};
export function previewNextCycle(s:State):NextCycleReport{
 const p=program(s);const empty=Object.fromEntries(lifts.map(l=>[l,{weight:0}])) as NextCycleReport['loads'];
 if(!p)return {allowed:false,reason:'Strength Progression 2027 has not been started.',index:0,loads:empty};
 const index=p.cycleIds.length+1;const last=p.cycleIds.at(-1)!;
 if(index>S27_MAX_CYCLES)return {allowed:false,reason:'All three cycles are generated. The program is complete.',index,loads:empty};
 if(!cycleComplete(s,last))return {allowed:false,reason:'Finish or explicitly skip every workout in the current cycle first.',index,loads:empty};
 return {allowed:true,index,loads:Object.fromEntries(lifts.map(l=>[l,suggestedLoad(s,l)])) as NextCycleReport['loads']};
}
/** Cycle N+1 loads come from completed top sets; nothing is hard-coded for February or March. */
export function generateNextCycle(s:State):NextCycleReport{
 const r=previewNextCycle(s);if(!r.allowed)throw Error(r.reason);
 const p=program(s)!;const cycleId=Math.max(...s.cycles.map(c=>c.id))+1;
 const w1=Object.fromEntries(lifts.map(l=>[l,r.loads[l].weight])) as Record<Lift,number>;
 const start=cycleStart(r.index);
 p.cycleIds.push(cycleId);
 s.cycles.push({id:cycleId,tm:{...s.settings.tm},weeks:4,started:start,programId:S27_ID,fixed:true});
 s.sessions.push(...buildCycleSessions(s,cycleId,r.index,w1,false));
 s.current=cycleId;s.week=1;s.day=0;
 s.audit.push({id:uid(),date:new Date().toISOString(),reason:`Cycle ${r.index} generated from completed performance: ${lifts.map(l=>`${l} ${w1[l]}`).join(', ')}`});
 validate(s);return r;
}
