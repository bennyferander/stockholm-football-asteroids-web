import type {Asteroid,Bullet,GameEvent,Phase,Saucer,Ship,Vec} from './types';
import {hit,move} from './math';

const rand=(min:number,max:number)=>min+Math.random()*(max-min);
const circlePoint=(angle:number,speed:number):Vec=>({x:Math.cos(angle)*speed,y:Math.sin(angle)*speed});

export class Game {
  readonly width=800;
  readonly height=600;
  phase:Phase='title';
  score=0;
  lives=3;
  level=1;
  ship:Ship=this.newShip();
  asteroids:Asteroid[]=[];
  bullets:Bullet[]=[];
  saucerBullets:Bullet[]=[];
  saucer?:Saucer;
  events:GameEvent[]=[];
  elapsed=0;
  lastShot=-1;
  saucerSpawnClock=0;
  nextSaucerAt=14;
  nextExtraShipScore=10_000;
  highScore=Number(localStorage.getItem('stockholm-football-asteroids-high')||0);

  newShip():Ship{return{pos:{x:this.width/2,y:this.height/2},vel:{x:0,y:0},angle:-Math.PI/2,invulnerable:0,thrusting:false,warpFlash:0}}

  start(){
    this.score=0;this.lives=3;this.level=1;this.asteroids=[];this.bullets=[];this.saucerBullets=[];this.saucer=undefined;
    this.ship=this.newShip();this.events=[];this.elapsed=0;this.lastShot=-1;this.saucerSpawnClock=0;this.nextSaucerAt=14;this.nextExtraShipScore=10_000;this.spawnWave();this.phase='playing';this.events.push('start');
  }

  pause(){if(this.phase==='playing')this.phase='paused';else if(this.phase==='paused')this.phase='playing'}

  hyperspace(){
    if(this.phase!=='playing')return;
    this.events.push('hyperspace');
    this.ship.pos={x:rand(0,this.width),y:rand(0,this.height)};
    this.ship.vel={x:0,y:0};
    this.ship.warpFlash=.18;
    // The original maneuver can destroy the ship on re-entry; it is not a shield.
    if(Math.random()<.12)this.loseShip();
  }

  spawnWave(){
    const count=this.level===1?4:this.level===2?6:this.level===3?8:this.level===4?10:11;
    for(let i=0;i<count;i++){
      const edge=Math.floor(rand(0,4));
      const pos:Vec=edge===0?{x:rand(0,this.width),y:0}:edge===1?{x:this.width,y:rand(0,this.height)}:edge===2?{x:rand(0,this.width),y:this.height}:{x:0,y:rand(0,this.height)};
      this.asteroids.push(this.makeAsteroid(3,pos));
    }
  }

  makeAsteroid(size:3|2|1,pos:Vec):Asteroid{
    const radius=size===3?42:size===2?24:13;
    const vertices=Array.from({length:10},(_,i)=>{
      const angle=i*Math.PI*2/10+rand(-.08,.08),r=radius*rand(.72,1.25);
      return{x:Math.cos(angle)*r,y:Math.sin(angle)*r};
    });
    const speedBase=size===3?33:size===2?54:78;
    const speed=rand(speedBase*.72,speedBase*1.28)*(1+Math.min((this.level-1)*.045,.65));
    const drift=circlePoint(rand(0,Math.PI*2),speed);
    return{pos,vel:drift,radius,angle:rand(0,Math.PI*2),spin:rand(-.55,.55),vertices,size};
  }

  shoot(){
    if(this.phase!=='playing'||this.bullets.length>=4||this.elapsed-this.lastShot<.18)return;
    this.lastShot=this.elapsed;this.events.push('shot');
    const direction=circlePoint(this.ship.angle,1);
    this.bullets.push({pos:move(this.ship.pos,{x:direction.x*17,y:direction.y*17},1,this.width,this.height),vel:{x:this.ship.vel.x+direction.x*390,y:this.ship.vel.y+direction.y*390},life:1.05});
  }

  update(dt:number,keys:Set<string>){
    if(this.phase!=='playing')return;
    dt=Math.min(Math.max(dt,0),.04);this.elapsed+=dt;
    const ship=this.ship;
    if(keys.has('ArrowLeft')||keys.has('a'))ship.angle-=4.5*dt;
    if(keys.has('ArrowRight')||keys.has('d'))ship.angle+=4.5*dt;
    ship.thrusting=keys.has('ArrowUp')||keys.has('w');
    if(ship.thrusting){ship.vel.x+=Math.cos(ship.angle)*190*dt;ship.vel.y+=Math.sin(ship.angle)*190*dt}
    const speed=Math.hypot(ship.vel.x,ship.vel.y);
    if(speed>260){ship.vel.x*=260/speed;ship.vel.y*=260/speed}
    ship.vel.x*=Math.pow(.99,dt*60);ship.vel.y*=Math.pow(.99,dt*60);
    ship.pos=move(ship.pos,ship.vel,dt,this.width,this.height);ship.invulnerable=Math.max(0,ship.invulnerable-dt);ship.warpFlash=Math.max(0,ship.warpFlash-dt);

    if(keys.has(' ')||keys.has('Space'))this.shoot();
    this.updateBullets(this.bullets,dt);this.updateBullets(this.saucerBullets,dt);
    for(const rock of this.asteroids){rock.pos=move(rock.pos,rock.vel,dt,this.width,this.height);rock.angle+=rock.spin*dt}
    this.updateSaucer(dt);
    this.resolvePlayerShots();
    this.resolveSaucerShots();
    if(this.phase==='playing'&&this.ship===ship&&ship.invulnerable<=0&&this.asteroids.some(rock=>hit(rock.pos,rock.radius,ship.pos,12,this.width,this.height)))this.loseShip();
    if(this.phase==='playing'&&this.ship===ship&&this.saucer&&ship.invulnerable<=0&&hit(this.saucer.pos,18,ship.pos,12,this.width,this.height))this.loseShip();
    if(this.phase==='playing'&&!this.asteroids.length&&!this.saucer){this.level++;this.spawnWave()}
  }

  private updateBullets(bullets:Bullet[],dt:number){
    for(let i=bullets.length-1;i>=0;i--){bullets[i].life-=dt;if(bullets[i].life<=0)bullets.splice(i,1);else bullets[i].pos=move(bullets[i].pos,bullets[i].vel,dt,this.width,this.height)}
  }

  private updateSaucer(dt:number){
    if(!this.saucer){
      this.saucerSpawnClock+=dt;
      if(this.saucerSpawnClock>=this.nextSaucerAt&&this.asteroids.length>0){
        const fromLeft=Math.random()<.5,y=rand(80,this.height-80),speed=rand(72,100);
        this.saucer={pos:{x:fromLeft?-22:this.width+22,y},vel:{x:fromLeft?speed:-speed,y:rand(-18,18)},age:0,fireClock:.6};
        this.events.push('saucer-spawn');
      }
      return;
    }
    const saucer=this.saucer;saucer.age+=dt;saucer.pos=move(saucer.pos,saucer.vel,dt,this.width,this.height);saucer.fireClock-=dt;
    if(saucer.fireClock<=0){
      // The sole, large saucer fires erratically instead of tracking the ship.
      const angle=rand(0,Math.PI*2),speed=175;
      this.saucerBullets.push({pos:{...saucer.pos},vel:circlePoint(angle,speed),life:3.2});
      this.events.push('saucer-shot');saucer.fireClock=rand(.9,1.45)*(1-Math.min(this.score/75_000,.35));
    }
    if(saucer.age>19){this.removeSaucer()}
  }

  private resolvePlayerShots(){
    for(let i=this.asteroids.length-1;i>=0;i--){
      const rock=this.asteroids[i],bulletIndex=this.bullets.findIndex(b=>hit(rock.pos,rock.radius,b.pos,2,this.width,this.height));
      if(bulletIndex<0)continue;
      this.bullets.splice(bulletIndex,1);this.asteroids.splice(i,1);this.events.push(rock.size===3?'rock-large':rock.size===2?'rock-medium':'rock-small');
      this.award(rock.size===3?20:rock.size===2?50:100);
      if(rock.size>1){const children=this.asteroids.length<25?2:1;for(let n=0;n<children;n++)this.asteroids.push(this.makeAsteroid((rock.size-1) as 1|2,{...rock.pos}))}
    }
    if(this.saucer){
      const bulletIndex=this.bullets.findIndex(b=>hit(this.saucer!.pos,18,b.pos,2,this.width,this.height));
      if(bulletIndex>=0){this.bullets.splice(bulletIndex,1);this.award(200);this.events.push('saucer-destroyed');this.removeSaucer()}
    }
  }

  private resolveSaucerShots(){
    for(let i=this.saucerBullets.length-1;i>=0;i--){
      const shot=this.saucerBullets[i];
      const rockIndex=this.asteroids.findIndex(rock=>hit(rock.pos,rock.radius,shot.pos,2,this.width,this.height));
      if(rockIndex>=0){const rock=this.asteroids.splice(rockIndex,1)[0];this.saucerBullets.splice(i,1);if(rock.size>1){const children=this.asteroids.length<25?2:1;for(let n=0;n<children;n++)this.asteroids.push(this.makeAsteroid((rock.size-1) as 1|2,{...rock.pos}))}continue}
      if(this.ship.invulnerable<=0&&hit(this.ship.pos,12,shot.pos,2,this.width,this.height)){this.saucerBullets.splice(i,1);this.loseShip()}
    }
  }

  private award(points:number){this.score+=points;if(this.score>=this.nextExtraShipScore){this.lives++;this.nextExtraShipScore+=10_000;this.events.push('extra-life')}if(this.score>this.highScore){this.highScore=this.score;localStorage.setItem('stockholm-football-asteroids-high',String(this.score))}}
  private removeSaucer(){this.saucer=undefined;this.saucerBullets=[];this.saucerSpawnClock=0;this.nextSaucerAt=rand(17,27)*(1-Math.min(this.score/60_000,.45))}
  private loseShip(){
    this.events.push('ship-hit');this.lives--;
    if(this.lives<=0){this.phase='over';this.events.push('game-over');this.ship.thrusting=false;return}
    this.ship=this.newShip();this.ship.invulnerable=2.2;
  }
}
