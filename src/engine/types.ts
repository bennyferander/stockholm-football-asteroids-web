export type Vec={x:number;y:number};
export type Asteroid={pos:Vec;vel:Vec;radius:number;angle:number;spin:number;vertices:Vec[];size:3|2|1};
export type Bullet={pos:Vec;vel:Vec;life:number};
export type Ship={pos:Vec;vel:Vec;angle:number;invulnerable:number;thrusting:boolean;warpFlash:number};
export type Saucer={pos:Vec;vel:Vec;age:number;fireClock:number};
export type Phase='title'|'playing'|'paused'|'over';
export type GameEvent='start'|'shot'|'rock-large'|'rock-medium'|'rock-small'|'saucer-spawn'|'saucer-shot'|'saucer-destroyed'|'hyperspace'|'ship-hit'|'extra-life'|'game-over';
