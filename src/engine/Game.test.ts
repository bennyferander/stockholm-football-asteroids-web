import {describe,it,expect,beforeEach,vi} from 'vitest';
import {Game} from './Game';
import {wrap,hit} from './math';
const keys=(...values:string[])=>new Set(values);

describe('game engine',()=>{
  let game:Game;
  beforeEach(()=>{game=new Game();game.start();game.asteroids=[]});

  it('wraps coordinates and checks collisions across the playfield edge',()=>{
    expect(wrap(-1,10)).toBe(9);
    expect(hit({x:1,y:10},3,{x:798,y:10},3,800,600)).toBe(true);
  });

  it('rotates and accelerates the ship with momentum',()=>{
    game.update(.1,keys('ArrowRight'));expect(game.ship.angle).toBeGreaterThan(-Math.PI/2);
    const before=game.ship.vel.x;game.update(.1,keys('ArrowUp'));expect(game.ship.vel.x).not.toBe(before);
    const velocity=game.ship.vel.x;game.update(.04,keys());expect(game.ship.vel.x).not.toBe(0);expect(Math.abs(game.ship.vel.x)).toBeLessThanOrEqual(Math.abs(velocity)+1);
  });

  it('limits shots and expires projectiles after their lifetime',()=>{
    game.shoot();expect(game.bullets).toHaveLength(1);expect(game.events).toContain('shot');
    game.bullets[0].life=.01;game.update(.04,keys());expect(game.bullets).toHaveLength(0);
  });

  it('splits large asteroids and awards their original point value',()=>{
    const rock=game.makeAsteroid(3,{x:game.ship.pos.x+50,y:game.ship.pos.y});
    game.asteroids=[rock];game.bullets=[{pos:{...rock.pos},vel:{x:0,y:0},life:1}];game.update(.01,keys());
    expect(game.score).toBe(20);expect(game.asteroids).toHaveLength(2);expect(game.events).toContain('rock-large');
  });

  it('uses the original wave progression of 4, 6, 8, 10 and 11 large rocks',()=>{
    expect(game.asteroids).toHaveLength(0);game.spawnWave();expect(game.asteroids).toHaveLength(4);
    game.level=2;game.asteroids=[];game.spawnWave();expect(game.asteroids).toHaveLength(6);
    game.level=5;game.asteroids=[];game.spawnWave();expect(game.asteroids).toHaveLength(11);
  });

  it('teleports with hyperspace without granting protection',()=>{
    const random=vi.spyOn(Math,'random').mockReturnValueOnce(.2).mockReturnValueOnce(.7).mockReturnValueOnce(.99).mockReturnValue(.5);
    game.ship.vel={x:60,y:-30};game.hyperspace();random.mockRestore();
    expect(game.ship.pos).toEqual({x:160,y:420});expect(game.ship.vel).toEqual({x:0,y:0});expect(game.ship.invulnerable).toBe(0);expect(game.events).toContain('hyperspace');
  });

  it('can lose a ship when hyperspace re-entry is unlucky',()=>{
    const random=vi.spyOn(Math,'random').mockReturnValue(.01);game.hyperspace();random.mockRestore();
    expect(game.lives).toBe(2);expect(game.ship.invulnerable).toBe(2.2);expect(game.events).toContain('ship-hit');
  });

  it('spawns one large saucer that crosses the screen and fires',()=>{
    game.asteroids=[game.makeAsteroid(3,{x:100,y:100})];game.saucerSpawnClock=13.99;game.nextSaucerAt=14;game.update(.02,keys());
    expect(game.saucer).toBeDefined();expect(game.events).toContain('saucer-spawn');
    const saucerX=game.saucer!.pos.x;game.update(.02,keys());expect(game.saucer!.pos.x).not.toBe(saucerX);
    game.saucer!.fireClock=.01;game.update(.02,keys());expect(game.saucerBullets).toHaveLength(1);expect(game.events).toContain('saucer-shot');
  });

  it('lets player shots destroy the saucer for 200 points',()=>{
    game.saucer={pos:{x:180,y:150},vel:{x:0,y:0},age:1,fireClock:99};
    game.bullets=[{pos:{x:180,y:150},vel:{x:0,y:0},life:1}];game.update(.01,keys());
    expect(game.saucer).toBeUndefined();expect(game.score).toBe(200);expect(game.events).toContain('saucer-destroyed');
  });

  it('lets a saucer shot destroy the ship',()=>{
    game.saucer={pos:{x:30,y:30},vel:{x:0,y:0},age:1,fireClock:99};
    game.saucerBullets=[{pos:{...game.ship.pos},vel:{x:0,y:0},life:1}];game.update(.01,keys());
    expect(game.lives).toBe(2);expect(game.events).toContain('ship-hit');
  });

  it('awards an extra ship every 10,000 points',()=>{
    game.score=9_990;const rock=game.makeAsteroid(1,{x:game.ship.pos.x+40,y:game.ship.pos.y});
    game.asteroids=[rock];game.bullets=[{pos:{...rock.pos},vel:{x:0,y:0},life:1}];game.update(.01,keys());
    expect(game.score).toBe(10_090);expect(game.lives).toBe(4);expect(game.events).toContain('extra-life');
  });

  it('handles pause, death, game over and restart',()=>{
    game.pause();expect(game.phase).toBe('paused');game.pause();expect(game.phase).toBe('playing');
    game.lives=1;game.asteroids=[game.makeAsteroid(3,{...game.ship.pos})];game.update(.01,keys());
    expect(game.phase).toBe('over');game.start();expect(game.phase).toBe('playing');expect(game.lives).toBe(3);
  });
});
