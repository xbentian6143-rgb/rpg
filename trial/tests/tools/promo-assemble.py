"""Offline assembly of the 17 existing compilations from the 58 rendered clips.
Run from the trial root; GIFTALE_PROMO_OUTPUT points to the renderer output.
"""
import os, json, shutil, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]/'dist/media/promo'
stage=Path(os.environ.get('GIFTALE_PROMO_OUTPUT','promo-render-output')).resolve()
clips=json.loads((root/'clips.json').read_text())
images=json.loads((root/'images.json').read_text())
primary='fire water wind earth thunder'
groups={
'awakening-set-primary-five':primary,
'awakening-set-light-dark':'light dark',
'awakening-set-fire-ice':'fire ice',
'awakening-set-lava-ice':'lava ice',
'awakening-set-gravity-time':'gravity time',
'awakening-set-life-void':'life void',
'awakening-set-nature':'water wind earth plant',
'awakening-set-crystal-magnet-sound':'crystal magnet sound',
'awakening-highlights':'fire ice plant gravity',
'casting-set-primary-five-basic':' '.join(x+'-basic' for x in primary.split()),
'casting-set-primary-five-area':' '.join(x+'-area' for x in primary.split()),
'casting-highlights':'fire-basic ice-area plant-area crystal-area gravity-area dark-area',
}
for g in ['light-dark','fire-ice','gravity-time','life-void','crystal-plant']:
    groups['casting-set-'+g]=' '.join(key+'-'+form for key in g.split('-') for form in ['basic','area'])
def probe(file):
    p=subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_name,pix_fmt,width,height','-of','json',str(file)])
    return json.loads(p)
for i in clips:
    f=stage/i['file']
    if i.get('set'):
        names=groups[f.stem].split()
        assert len(names)==i['count']
        parts=[stage/(i['kind']+'-'+x+'.mp4') for x in names]
        l=stage/'concat.txt'
        l.write_text(''.join("file '"+str(x)+"'\n" for x in parts))
        subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(l),'-c','copy','-movflags','+faststart',str(f)],check=True)
        shutil.copyfile(parts[0].with_suffix('.jpg'),stage/i['poster'])
    p=probe(f)
    v=p['streams'][0]
    assert v['codec_name']=='h264' and v['pix_fmt']=='yuv420p'
    assert v['width']==720 and v['height']==(520 if i['kind']=='awakening' else 820)
    i['duration']=float(p['format']['duration'])
    assert i['duration']>0
for i in clips+images:
    for filename in set([i['file'],i['poster']]):
        assert (stage/filename).stat().st_size>0
        shutil.copyfile(stage/filename,root/filename)
(root/'clips.json').write_text(json.dumps(clips,ensure_ascii=False,separators=(',',':'))+'\n')
print('75 H.264 MP4s and 14 PNGs assembled and validated.')
