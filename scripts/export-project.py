#!/usr/bin/env python3
"""Create an independent, secret-free runtime/source handoff with its audit evidence."""
import argparse,hashlib,json,pathlib,stat,zipfile
ROOT=pathlib.Path(__file__).resolve().parent.parent
IGNORE={'node_modules','dist','.git','.sites-runtime','.wrangler','.next','.vinext','sources','__pycache__'}
def included(path):
    relative=path.relative_to(ROOT)
    return path.is_file() and not any(part in IGNORE for part in relative.parts) and not path.name.endswith(('.log','.tsbuildinfo','.zip','.tar.gz')) and (not path.name.startswith(('.env','.dev.vars')) or path.name=='.dev.vars.example')
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);parser.add_argument('--split-plan');args=parser.parse_args()
    files=sorted(p for p in ROOT.rglob('*') if included(p) and p.name!='FILE_MANIFEST_SHA256.json')
    metadata=ROOT/'EXPORT_METADATA.json';data=json.loads(metadata.read_text());data['source_tracked_file_count']=len(files)+1;data['dependencies_included']=False;metadata.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    manifest={str(p.relative_to(ROOT)):hashlib.file_digest(p.open('rb'),'sha256').hexdigest() for p in files}
    (ROOT/'FILE_MANIFEST_SHA256.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    files.append(ROOT/'FILE_MANIFEST_SHA256.json')
    out=pathlib.Path(args.output).resolve();out.parent.mkdir(parents=True,exist_ok=True)
    if args.split_plan:
        plan=json.loads(pathlib.Path(args.split_plan).read_text());packs=[];assigned=set()
        for entry in plan['media']:
            selected=[p for p in files if p.relative_to(ROOT).parts[:2]==('public','exam-assets') and len(p.relative_to(ROOT).parts)>2 and p.relative_to(ROOT).parts[2] in entry['folders']]
            assigned.update(selected);packs.append((out.parent/entry['file'],selected))
        packs.insert(0,(out,[p for p in files if p not in assigned]))
        if len(set(p for _,members in packs for p in members))!=len(files):raise ValueError('Incomplete split plan')
    else:packs=[(out,files)]
    results=[]
    for destination,members in packs:
        with zipfile.ZipFile(destination,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=1,allowZip64=True) as archive:
            for p in members:
                compression=zipfile.ZIP_STORED if p.suffix.lower() in ('.mp3','.jpg','.jpeg','.png') else zipfile.ZIP_DEFLATED
                archive.write(p,'masira-project/'+str(p.relative_to(ROOT)),compress_type=compression)
        with zipfile.ZipFile(destination) as archive:
            if len(archive.namelist())!=len(members):raise ValueError('Incomplete export')
        result={'file':str(destination),'files':len(members),'bytes':destination.stat().st_size,'sha256':hashlib.file_digest(destination.open('rb'),'sha256').hexdigest()}
        results.append(result);print(json.dumps(result),flush=True)
    (out.parent/'masira-v25-package-checksums.json').write_text(json.dumps(results,indent=2)+'\n')
if __name__=='__main__':main()
