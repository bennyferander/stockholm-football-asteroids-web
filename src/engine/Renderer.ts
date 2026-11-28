import type {Game} from './Game';

type Emblem='djurgarden'|'hammarby'|'aik';
type SourceRect={x:number;y:number;width:number;height:number};

export class Renderer {
  ctx:CanvasRenderingContext2D;
  private emblems:Record<Emblem,HTMLImageElement>;
  private readonly aikCrest:SourceRect={x:276,y:0,width:448,height:560};

  constructor(public canvas:HTMLCanvasElement){
    this.ctx=canvas.getContext('2d')!;
    this.emblems={djurgarden:this.load(`${import.meta.env.BASE_URL}emblems/djurgarden.png`),hammarby:this.load(`${import.meta.env.BASE_URL}emblems/hammarby.png`),aik:this.load(`${import.meta.env.BASE_URL}emblems/aik.png`)};
  }

  draw(game:Game){
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height;
    c.fillStyle='#000';c.fillRect(0,0,w,h);c.save();c.scale(w/game.width,h/game.height);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    for(const rock of game.asteroids)this.drawEmblem(c,'hammarby',rock.pos.x,rock.pos.y,rock.radius*2,rock.angle);
    if(game.saucer)this.drawEmblem(c,'aik',game.saucer.pos.x,game.saucer.pos.y,42,game.saucer.age*.35,this.aikCrest);
    this.drawShots(c,game.bullets);this.drawShots(c,game.saucerBullets);
    const ship=game.ship;
    if(game.phase!=='over'&&ship.warpFlash<=0&&(ship.invulnerable<=0||Math.floor(ship.invulnerable*8)%2===0)){
      c.save();c.translate(ship.pos.x,ship.pos.y);c.rotate(ship.angle-Math.PI/2);
      this.drawEmblem(c,'djurgarden',0,0,34,0);
      if(ship.thrusting){c.strokeStyle='#fff';c.lineWidth=1;c.beginPath();c.moveTo(-5,-12);c.lineTo(-2,-19);c.moveTo(5,-12);c.lineTo(2,-19);c.stroke()}
      c.restore();
    }
    c.restore();
  }

  private load(path:string){const image=new Image();image.src=path;return image}

  private drawEmblem(c:CanvasRenderingContext2D,name:Emblem,x:number,y:number,size:number,angle=0,crop?:SourceRect){
    const image=this.emblems[name];if(!image.complete||!image.naturalWidth)return;
    const source=crop??{x:0,y:0,width:image.naturalWidth,height:image.naturalHeight};
    const scale=size/Math.max(source.width,source.height),width=source.width*scale,height=source.height*scale;
    c.save();c.translate(x,y);c.rotate(angle);c.drawImage(image,source.x,source.y,source.width,source.height,-width/2,-height/2,width,height);c.restore();
  }

  private drawShots(c:CanvasRenderingContext2D,shots:{pos:{x:number;y:number}}[]){
    c.fillStyle='#fff';for(const shot of shots){c.beginPath();c.arc(shot.pos.x,shot.pos.y,2,0,Math.PI*2);c.fill()}
  }
}
