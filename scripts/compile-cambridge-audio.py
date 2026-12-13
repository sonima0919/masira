#!/usr/bin/env python3
"""Keep the source clip order and build one real, unchanged-speed track per test."""
import concurrent.futures, hashlib, json, pathlib, re, shutil, subprocess, zipfile
ROOT=pathlib.Path(__file__).resolve().parent.parent

def compile_test(task):
    volume,test,entries=task
    target=ROOT/'public'/'exam-assets'/f'cambridge{volume}'
    target.mkdir(parents=True,exist_ok=True)
    out=target/f'test-{test}-listening.mp3'
    scratch=ROOT/'sources'/'audio-work'/f'{volume}-{test}'
    scratch.mkdir(parents=True,exist_ok=True)
    if not (scratch/'verified.json').exists() and volume!=21:
        with zipfile.ZipFile(ROOT/'sources'/f'cambridge-{volume:02d}-audio.zip') as z:
            files=[]
            for i,name in enumerate(entries):
                p=scratch/f'clip-{i+1}.mp3';p.write_bytes(z.read(name));files.append(p)
        listing=scratch/'concat.txt';listing.write_text(''.join("file '"+str(p)+"'\n" for p in files))
        subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(listing),'-af','asetpts=N/SR/TB','-ar','44100','-ac','1','-c:a','libmp3lame','-b:a','64k',str(out)],check=True)
        if out.stat().st_size>=25*1024*1024:
            encoded=out.with_suffix('.new.mp3')
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(out),'-ac','1','-b:a','64k',str(encoded)],check=True)
            encoded.replace(out)
        for file in scratch.glob('clip-*'):file.unlink()
        (scratch/'verified.json').write_text('{}')
    seconds=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(out)]))
    result={'volume':volume,'test':test,'path':f'/exam-assets/cambridge{volume}/'+out.name,'seconds':seconds,'bytes':out.stat().st_size,'clips':entries,'sha256':hashlib.file_digest(out.open('rb'),'sha256').hexdigest()}
    print(f'Cambridge {volume} Test {test}: {seconds:.1f}s, {len(entries)} clips',flush=True)
    return result

if __name__=='__main__':
    tasks=[]
    for volume in range(1,22):
        groups={i:[] for i in range(1,5)}
        with zipfile.ZipFile(ROOT/'sources'/f'cambridge-{volume:02d}-audio.zip') as z:
            for entry in z.infolist():
                if not entry.filename.lower().endswith('.mp3'):continue
                basename=pathlib.PurePosixPath(entry.filename).name
                m=re.search(r'test[- _]([1-4])',basename,re.I)
                if not m:raise ValueError('Unmapped real audio: '+basename)
                groups[int(m[1])].append(entry.filename)
        for test,names in groups.items():
            names.sort(key=lambda s:tuple(int(n) for n in re.findall(r'\d+',pathlib.PurePosixPath(s).name)))
            if len(names) not in (1,4):raise ValueError(f'Unexpected source audio count: {volume}, {test}')
            tasks.append((volume,test,names))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:rows=list(pool.map(compile_test,tasks))
    (ROOT/'sources'/'compiled-audio.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
