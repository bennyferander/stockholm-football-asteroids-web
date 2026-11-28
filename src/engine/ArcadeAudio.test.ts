import {describe,it,expect} from 'vitest';
import {ArcadeAudio} from './ArcadeAudio';

describe('arcade audio',()=>{
  it('can be muted and re-enabled without creating an audio context',()=>{
    const audio=new ArcadeAudio();expect(audio.enabled).toBe(true);audio.setEnabled(false);expect(audio.enabled).toBe(false);audio.play('shot');audio.setEnabled(true);expect(audio.enabled).toBe(true);audio.dispose();
  });
});
