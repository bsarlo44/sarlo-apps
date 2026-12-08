import{sessionDate}from'./dates';
import {names,type State} from './engine';
export function exportCsv(s:State):string {
 const rows:string[][]=[['type','date','cycle','week','exercise','set_type','weight_lb','reps','status','distance_miles','minutes','notes','session_id','program_day','recorded_at','created_at','finished_at']];
 for(const w of s.sessions)for(const x of w.sets.filter(x=>x.kind!=='warmup'||x.done))rows.push(['set',sessionDate(w),String(w.cycle),String(w.week),names[w.lift]+' / '+(x.kind==='accessory'?(w.exercises.find(e=>e.id===x.exercise)?.name??x.exercise):x.kind),x.kind,String(x.actualWeight??x.weight),String(x.actualReps??x.reps),x.done?'done':x.skipped?'skipped':'unfinished','','',w.notes??'',w.id,'',w.recordedAt??'',w.created,w.finished??'']);
 for(const r of s.runs)rows.push([r.kind,r.date,r.cycle===undefined?'':String(r.cycle),r.week===undefined?'':String(r.week),'','','','',r.kind,String(r.distance),String(r.minutes),r.notes,'',r.programDay??'',r.recordedAt??'','','']);
 for(const w of s.weights)rows.push(['weight',w.date,'','','','',String(w.weight),'','','','','','','','','','']);
 for(const extra of s.extraExercises??[])rows.push(['extra_exercise',extra.date,String(extra.cycle),String(extra.week),'Additional exercises','','','','logged','','',extra.description,extra.sessionId??'',extra.day,extra.recordedAt??'','','']);
 return rows.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
}
