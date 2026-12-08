import type{Session}from'./engine';
export function localDate(value=new Date()):string{return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;}
export function isLocalDate(value:unknown):value is string{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T12:00:00');return Number.isFinite(d.getTime())&&localDate(d)===value;}
export function isTimestamp(value:unknown):value is string{return typeof value==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value));}
// Legacy workouts display their original local timestamp date without rewriting records.
export function sessionDate(w:Session):string{if(w.workoutDate)return w.workoutDate;const value=w.finished??w.recordedAt??w.created;if(isLocalDate(value))return value;const date=new Date(value);return Number.isFinite(date.getTime())?localDate(date):value;}
export function defaultWorkoutDate(w:Session):string{return w.workoutDate??(w.status==='planned'?(w.scheduled??localDate()):sessionDate(w));}
export function setWorkoutDate(w:Session,date:string):void{if(!isLocalDate(date))throw Error('Choose a valid workout date.');w.workoutDate=date;}
export function recordWorkout(w:Session,date?:string):void{if(date!==undefined)setWorkoutDate(w,date);else w.workoutDate??=defaultWorkoutDate(w);w.recordedAt??=new Date().toISOString();}
