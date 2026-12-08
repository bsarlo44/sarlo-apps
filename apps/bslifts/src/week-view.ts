import{makeSession,type State,type Lift,type Session}from'./engine';
export type WeekView={cycle:number;week:number};
export function availableWeeks(s:State):WeekView[]{return [...s.cycles].sort((a,b)=>a.id-b.id).flatMap(c=>Array.from({length:c.weeks},(_,i)=>({cycle:c.id,week:i+1})));}
export function validWeekView(s:State,p:WeekView):boolean{return !!s.cycles.find(c=>c.id===p.cycle&&Number.isInteger(p.week)&&p.week>=1&&p.week<=c.weeks);}
export function isFutureWeek(s:State,p:WeekView):boolean{return p.cycle>s.current||(p.cycle===s.current&&p.week>s.week);}
export function savedWeekSession(s:State,p:WeekView,lift:Lift):Session|undefined{return s.sessions.find(w=>w.cycle===p.cycle&&w.week===p.week&&w.lift===lift&&!w.repeat);}
export function previewWeekSession(s:State,p:WeekView,lift:Lift):Session{
 if(!validWeekView(s,p))throw Error('Training week is unavailable.');
 const cycle=s.cycles.find(c=>c.id===p.cycle)!;
 const tm=p.cycle===s.current?s.settings.tm:cycle.tm;
 return makeSession({...s,current:p.cycle,week:p.week,settings:{...s.settings,tm}},lift);
}
