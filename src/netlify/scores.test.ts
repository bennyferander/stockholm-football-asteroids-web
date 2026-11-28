import {beforeEach,describe,expect,it,vi} from 'vitest';

const blob=vi.hoisted(()=>({data:null as unknown,etag:0}));

vi.mock('@netlify/blobs',()=>({
  getStore:()=>({
    get:async()=>blob.data,
    getWithMetadata:async()=>blob.data===null?null:{data:blob.data,etag:String(blob.etag)},
    setJSON:async(_key:string,value:unknown,options:{onlyIfMatch?:string;onlyIfNew?:boolean})=>{
      if(options.onlyIfNew&&blob.data!==null)return{modified:false};
      if(options.onlyIfMatch&&options.onlyIfMatch!==String(blob.etag))return{modified:false};
      blob.data=structuredClone(value);blob.etag+=1;return{modified:true};
    },
  }),
}));

// @ts-expect-error The deployed Netlify function is plain JavaScript and needs no frontend declaration file.
import handler,{config} from '../../netlify/functions/scores.mjs';

const request=(method:'GET'|'POST',body?:unknown)=>({method,headers:{get:()=>null},json:async()=>body});

describe('Netlify leaderboard function',()=>{
  beforeEach(()=>{blob.data=null;blob.etag=0});

  it('routes the API and allows only the leaderboard methods',()=>{
    expect(config.path).toBe('/api/scores');
    expect(config.method).toEqual(['GET','POST']);
  });

  it('stores a submitted score and returns ranked entries',async()=>{
    await handler(request('POST',{name:'Benny',score:420}));
    await handler(request('POST',{name:'A supporter',score:900}));
    const response=await handler(request('GET'));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject([
      {name:'A supporter',score:900},
      {name:'Benny',score:420},
    ]);
  });

  it('rejects invalid names and scores',async()=>{
    const response=await handler(request('POST',{name:'Benny<script>',score:-1}));
    expect(response.status).toBe(400);
    expect(blob.data).toBeNull();
  });
});
