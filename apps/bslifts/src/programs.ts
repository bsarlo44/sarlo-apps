import{uid,round,validate,accessorySuggestion,type State,type Session,type SetRecord,type Exercise,type Lift,type Program}from'./engine';
import{isLocalDate,sessionDate}from'./dates';

export const EOY_PROGRAM_ID='eoy-bridge-2026';
export const LEGACY_PROGRAM_ID='legacy-531-cycle-1';
export const EOY_START='2026-12-08';
export const EOY_END='2026-12-21';
export const weekdayNames=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

/** Monday = 0 … Sunday = 6, from a date-only string (no timezone drift). */
export function weekdayOf(date:string):number{return (new Date(date+'T12:00:00').getDay()+6)%7;}

type Acc={id:string;name:string;sets:number;min:number;max:number;weight:number;unit:string;optional?:boolean};
type Day={date:string;week:number;lift:Lift;top:{weight:number;min:number;max:number};back?:{weight:number;sets:number;reps:number};accessories?:Acc[]};

const lowerBodyAccessories:Acc[]=[
 {id:'split',name:'Bulgarian split squat',sets:3,min:8,max:10,weight:45,unit:'lb / side · reps / leg'},
 {id:'ham',name:'Hamstring curl',sets:2,min:10,max:12,weight:50,unit:'lb'},
 {id:'leg',name:'Leg extension',sets:2,min:10,max:15,weight:190,unit:'lb'},
 {id:'calf',name:'Calf raise',sets:2,min:12,max:15,weight:190,unit:'lb'},
 {id:'rollout',name:'Ab rollout',sets:2,min:8,max:12,weight:0,unit:'bodyweight',optional:true}
];
const dec8Accessories:Acc[]=[
 {id:'dip',name:'Dip machine',sets:3,min:10,max:10,weight:190,unit:'lb'},
 {id:'incline',name:'Incline dumbbell bench',sets:3,min:8,max:8,weight:65,unit:'lb / dumbbell'},
 {id:'curl',name:'Incline dumbbell curl',sets:3,min:8,max:8,weight:40,unit:'lb / dumbbell'},
 {id:'push',name:'Cable triceps pushdown',sets:3,min:10,max:10,weight:76,unit:'lb'},
 {id:'lateral',name:'Cable lateral raise',sets:3,min:10,max:10,weight:20,unit:'lb / side'}
];

/** Backoffs are about 85% of the top set, rounded to a practical 5 lb increment. */
export const backoffLoad=(top:number)=>round(top*.85,5);

export const bridgePlan:Day[]=[
 {date:'2026-12-08',week:1,lift:'bench',top:{weight:195,min:6,max:6},back:{weight:185,sets:3,reps:5},accessories:dec8Accessories},
 {date:'2026-12-09',week:1,lift:'deadlift',top:{weight:325,min:5,max:7},back:{weight:275,sets:3,reps:5}},
 {date:'2026-12-10',week:1,lift:'squat',top:{weight:295,min:4,max:6},back:{weight:255,sets:3,reps:5}},
 {date:'2026-12-11',week:1,lift:'press',top:{weight:115,min:5,max:7},back:{weight:100,sets:3,reps:5}},
 {date:'2026-12-14',week:2,lift:'squat',top:{weight:310,min:4,max:6},back:{weight:backoffLoad(310),sets:3,reps:5}},
 {date:'2026-12-15',week:2,lift:'bench',top:{weight:200,min:4,max:6},back:{weight:185,sets:3,reps:5}},
 {date:'2026-12-16',week:2,lift:'deadlift',top:{weight:335,min:4,max:6},back:{weight:backoffLoad(335),sets:3,reps:5}},
 {date:'2026-12-18',week:2,lift:'press',top:{weight:115,min:5,max:7},back:{weight:100,sets:3,reps:5}},
 // Full Monday squat day. Provisional load: re-derived from the Dec 14 result (see adjustBridgeFinale).
 {date:'2026-12-21',week:3,lift:'squat',top:{weight:310,min:4,max:6},back:{weight:backoffLoad(310),sets:3,reps:5},accessories:lowerBodyAccessories}
];

/** The user's own assistance list for a lift (their settings), at the weights their history suggests. */
function standardAccessories(s:State,lift:Lift):{exercises:Exercise[];weights:Record<string,number>}{
 const exercises=structuredClone(s.settings.exercises[lift]);const weights:Record<string,number>={};
 for(const e of exercises)weights[e.id]=accessorySuggestion(s,e).weight;
 return {exercises,weights};
}
function accessorySets(exercises:Exercise[],weights:Record<string,number>,optionalAll=false):SetRecord[]{
 const sets:SetRecord[]=[];for(const e of exercises)for(let i=0;i<e.sets;i++)sets.push({id:uid(),exercise:e.id,kind:'accessory',weight:weights[e.id]??e.weight,reps:e.min,plus:false,optional:optionalAll||!!e.optional,done:false});
 return sets;
}
function buildSession(s:State,d:Day,cycleId:number):Session{
 const sets:SetRecord[]=[];
 const add=(exercise:string,kind:SetRecord['kind'],weight:number,reps:number,plus=false,optional=false)=>sets.push({id:uid(),exercise,kind,weight,reps,plus,optional,done:false});
 // One top set: `plus` marks the set whose actual reps/effort must be logged and feeds PR/e1RM trends.
 add(d.lift,'main',d.top.weight,d.top.max,true);
 if(d.back)for(let i=0;i<d.back.sets;i++)add(d.lift,'fsl',d.back.weight,d.back.reps);
 let exercises:Exercise[];
 if(d.accessories){
  exercises=d.accessories.map(a=>({id:a.id,name:a.name,sets:a.sets,min:a.min,max:a.max,weight:a.weight,step:5,unit:a.unit,optional:a.optional}));
  for(const a of d.accessories)for(let i=0;i<a.sets;i++)add(a.id,'accessory',a.weight,a.min,false,!!a.optional);
 }else{const std=standardAccessories(s,d.lift);exercises=std.exercises;sets.push(...accessorySets(exercises,std.weights));}
 return {id:uid(),cycle:cycleId,week:d.week,lift:d.lift,tm:d.top.weight,exercises,sets,status:'planned',created:new Date().toISOString(),scheduled:d.date,programId:EOY_PROGRAM_ID};
}

export type BridgePlanReport={applied:boolean;blocked:string[];conflicts:string[];toAdd:number;dates:string[]};

/** Read-only preview of what applying the bridge would do. */
export function previewEOYBridge(s:State):BridgePlanReport{
 const dates=bridgePlan.map(d=>d.date);
 if(s.programs?.some(p=>p.id===EOY_PROGRAM_ID))return {applied:true,blocked:[],conflicts:[],toAdd:0,dates};
 const blocked:string[]=[];const conflicts:string[]=[];
 if(s.sessions.some(w=>w.status==='active'))blocked.push('A workout is still in progress. Finish or skip it before starting the bridge.');
 for(const w of s.sessions){
  if(w.programId)continue;
  const date=w.status==='planned'?(w.workoutDate??w.scheduled):sessionDate(w);
  if(date&&date>=EOY_START&&date<=EOY_END&&(w.status!=='planned'||w.sets.some(x=>x.done)))conflicts.push(`${w.lift} workout already recorded on ${date} (${w.status}). It will not be changed.`);
 }
 return {applied:false,blocked,conflicts,toAdd:bridgePlan.length,dates};
}

/**
 * Additive, idempotent: adds program records, one fixed-schedule cycle and the planned bridge sessions.
 * Never edits or removes an existing session, cycle, set, weight, run or PR. Throws if blocked.
 */
export function applyEOYBridge(s:State):BridgePlanReport{
 const report=previewEOYBridge(s);
 if(report.applied)return report;
 if(report.blocked.length)throw Error(report.blocked[0]);
 const programs=s.programs??[];
 if(!programs.some(p=>p.id===LEGACY_PROGRAM_ID)&&s.cycles.length){
  const first=[...s.cycles].sort((a,b)=>a.id-b.id)[0];
  programs.push({id:LEGACY_PROGRAM_ID,name:'5/3/1 + First Set Last',kind:'legacy',start:first.started,end:first.started>'2026-12-07'?first.started:'2026-12-07',cycleIds:s.cycles.map(c=>c.id),note:'Original BSLifts program. All records preserved; closed when the EOY Bridge begins.',archived:true});
 }
 const cycleId=Math.max(0,...s.cycles.map(c=>c.id))+1;
 programs.push({id:EOY_PROGRAM_ID,name:'EOY Bridge 2026',kind:'bridge',start:EOY_START,end:EOY_END,cycleIds:[cycleId],note:'Temporary bridge: finish the year with productive strength sessions before the January program.'});
 s.programs=programs;
 s.cycles.push({id:cycleId,tm:{...s.settings.tm},weeks:3,started:EOY_START,programId:EOY_PROGRAM_ID,fixed:true});
 for(const d of bridgePlan)s.sessions.push(buildSession(s,d,cycleId));
 s.current=cycleId;s.week=1;s.day=0;
 s.audit.push({id:uid(),date:new Date().toISOString(),reason:`EOY Bridge 2026 added (${bridgePlan.length} planned workouts, Dec 8–21). Additive only: existing cycles, workouts, sets, runs and weigh-ins were not modified.`});
 validate(s);
 return {...report,applied:true};
}

export type NextLoadInput={weight:number;reps:number;effort?:number;minReps:number;maxReps:number;lowerBody:boolean};
/**
 * Autoregulated: raise only after hitting the top of the rep range; otherwise hold. Never drops load automatically.
 * Lower body +5 lb, or +10 lb when the top set was about 2+ reps in reserve (effort <= 8); upper body +5 lb.
 * A grinder (effort 10) is not target effort, so the load holds.
 */
export function nextTopLoad(i:NextLoadInput):number{
 if(i.reps<i.maxReps||(i.effort!==undefined&&i.effort>=10))return i.weight;
 if(i.lowerBody)return i.weight+(i.effort!==undefined&&i.effort<=8?10:5);
 return i.weight+5;
}

/**
 * Dec 21 is a full squat day with no predetermined load: derive it from the completed Dec 14 squat.
 * Only touches an unstarted Dec 21 session; the previous prescription is kept in the audit log.
 */
export function adjustBridgeFinale(s:State):boolean{
 const prior=s.sessions.find(w=>w.programId===EOY_PROGRAM_ID&&w.scheduled==='2026-12-14'&&w.lift==='squat'&&w.status==='complete');
 const finale=s.sessions.find(w=>w.programId===EOY_PROGRAM_ID&&w.scheduled==='2026-12-21'&&w.lift==='squat'&&w.status==='planned'&&w.sets.every(x=>!x.done&&!x.skipped));
 if(!prior||!finale)return false;
 const top=prior.sets.find(x=>x.kind==='main'&&x.done);if(!top)return false;
 const weight=nextTopLoad({weight:top.actualWeight??top.weight,reps:top.actualReps??top.reps,effort:top.effort,minReps:4,maxReps:6,lowerBody:true});
 const back=backoffLoad(weight);
 const before=structuredClone(finale);
 finale.tm=weight;
 for(const x of finale.sets){if(x.kind==='main')x.weight=weight;else if(x.kind==='fsl')x.weight=back;}
 if(JSON.stringify(before)===JSON.stringify(finale))return false;
 s.audit.push({id:uid(),date:new Date().toISOString(),reason:`Dec 21 squat load set from the Dec 14 result (${top.actualWeight??top.weight} × ${top.actualReps??top.reps}) → ${weight} top, ${back} backoffs; previous prescription preserved`,session:before});
 return true;
}

/** Day-of-week helpers for fixed-schedule (program) cycles, where each session carries its own date. */
export const isFixedCycle=(s:State,cycleId:number)=>!!s.cycles.find(c=>c.id===cycleId)?.fixed;
export function sessionWeekday(s:State,w:Session):number{
 if(isFixedCycle(s,w.cycle)&&w.scheduled&&isLocalDate(w.scheduled))return weekdayOf(w.scheduled);
 return Math.max(0,weekdayNames.indexOf(s.settings.schedule[['squat','bench','deadlift','press'].indexOf(w.lift)]));
}
export function liftsOnDay(s:State,cycleId:number,week:number,day:number):Lift[]{
 if(isFixedCycle(s,cycleId))return s.sessions.filter(w=>w.cycle===cycleId&&w.week===week&&!w.repeat&&sessionWeekday(s,w)===day).map(w=>w.lift);
 return (['squat','bench','deadlift','press'] as Lift[]).filter((l,i)=>s.settings.schedule[i]===weekdayNames[day]);
}
export function nextFixedLift(s:State):Lift|undefined{
 const open=s.sessions.filter(w=>w.cycle===s.current&&w.week===s.week&&!w.repeat&&w.status!=='complete'&&w.status!=='skipped').sort((a,b)=>(a.scheduled??'').localeCompare(b.scheduled??''));
 return open[0]?.lift;
}
export const programForCycle=(s:State,cycleId:number):Program|undefined=>s.programs?.find(p=>p.cycleIds.includes(cycleId)&&p.kind!=='legacy');
export function programStatus(p:Program,date:string):'upcoming'|'active'|'completed'|'archived'{
 if(p.archived)return 'archived';if(date<p.start)return 'upcoming';if(date>p.end)return 'completed';return 'active';
}

export type AccessoryTopUp={sessions:{id:string;date:string;lift:Lift;status:string;exercises:{name:string;sets:number;weight:number}[]}[]};
/** Bridge workouts that were created without accessory work (planned, started or finished; never skipped). */
export function previewBridgeAccessories(s:State):AccessoryTopUp{
 const out:AccessoryTopUp['sessions']=[];
 for(const w of s.sessions){
  if(w.programId!==EOY_PROGRAM_ID||w.exercises.length||w.status==='skipped')continue;
  const std=standardAccessories(s,w.lift);
  out.push({id:w.id,date:w.scheduled??'',lift:w.lift,status:w.status,exercises:std.exercises.map(e=>({name:e.name,sets:e.sets,weight:std.weights[e.id]}))});
 }
 return {sessions:out.sort((a,b)=>a.date.localeCompare(b.date))};
}
/**
 * Additive and idempotent: gives bridge workouts that have no accessories the user's own assistance list at their
 * historical weights. Logged sets are never touched. A finished workout gets the new sets as optional, with its
 * previous version kept in the audit log.
 */
export function applyBridgeAccessories(s:State):AccessoryTopUp{
 const report=previewBridgeAccessories(s);
 for(const row of report.sessions){
  const w=s.sessions.find(x=>x.id===row.id)!;const std=standardAccessories(s,w.lift);
  const finished=w.status==='complete';
  if(finished)s.audit.push({id:uid(),date:new Date().toISOString(),reason:'Accessory work added to a finished bridge workout; previous version preserved',session:structuredClone(w)});
  w.exercises=std.exercises;w.sets.push(...accessorySets(std.exercises,std.weights,finished));
 }
 if(report.sessions.length)validate(s);
 return report;
}
