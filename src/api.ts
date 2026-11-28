const API=import.meta.env.VITE_API_URL??(import.meta.env.DEV?'http://localhost:8082':'');
const SCORES_URL=`${API}/api/scores`;
export type Entry={name:string;score:number;createdAt?:string};
export async function leaderboard():Promise<Entry[]>{const r=await fetch(SCORES_URL);if(!r.ok)throw new Error('Leaderboard unavailable');return r.json()}
export async function submitScore(name:string,score:number){const r=await fetch(SCORES_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,score})});if(!r.ok)throw new Error('Could not save score');return r.json()}
