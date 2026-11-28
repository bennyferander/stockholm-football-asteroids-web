import type {Vec} from './types';
export const wrap=(v:number,max:number)=>((v%max)+max)%max;
export const distance=(a:Vec,b:Vec,w:number,h:number)=>{const dx=Math.min(Math.abs(a.x-b.x),w-Math.abs(a.x-b.x));const dy=Math.min(Math.abs(a.y-b.y),h-Math.abs(a.y-b.y));return Math.hypot(dx,dy)};
export const hit=(a:Vec,ar:number,b:Vec,br:number,w:number,h:number)=>distance(a,b,w,h)<ar+br;
export const move=(p:Vec,v:Vec,dt:number,w:number,h:number)=>({x:wrap(p.x+v.x*dt,w),y:wrap(p.y+v.y*dt,h)});
