"""Attach reviewed source tables and graphic-only crops to the text bank."""
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT.parents[1] / 'revised-ocr'
PUBLIC = ROOT / 'public'
FIGURES = PUBLIC / 'exam-assets/native-figures'
FIGURES.mkdir(exist_ok=True)

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def bank_read(path):
    return json.loads(path.read_text(encoding='utf-8').split('export default ', 1)[1].strip().removesuffix(';'))

bank = bank_read(WORK / 'revised-bank-candidate.mjs')
papers = {paper['id']: paper for paper in bank}
patches = read(WORK / 'native-table-patches-v29.json')

def section(paper, skill):
    return next(s for s in papers[paper]['sections'] if s['skill'] == skill)

def material(paper, skill, material_id):
    return next(m for m in section(paper, skill)['materials'] if m['id'] == material_id)

for patch in patches['groupPatches']:
    s = section(patch['paperId'], patch['skill'])
    first, last = patch['numbers'][0], patch['numbers'][-1]
    qs = s['questions'][first-1:last]
    assert [int(q['id'].rsplit('q',1)[1]) for q in qs] == patch['numbers']
    assert not any('promptGroup' in q for q in qs[1:]), patch['groupId']
    old = qs[0].get('promptGroup', {})
    if not old:
        assert (patch['paperId'], first, last) == ('cambridge-2-academic-test-4', 13, 15)
        # The printed rubric and table confirm that these three boxes take text.
        # Keep the source hold: no reviewed key for this listening section.
        assert s['keyStatus'] == 'unavailable'
        preceding = s['questions'][10]['promptGroup']
        preceding['text'] = '\n'.join(['Circle the correct letters A–C.', '',
            "11  At Rainforest Lodge there aren't any ...", 'A  telephones or TVs.',
            'B  newspapers or TVs.', 'C  telephones or newspapers.', '',
            '12  The guests are told to ...', 'A  carry their luggage to the cabin.',
            'B  go straight to the restaurant.', 'C  wait an hour for dinner.'])
        for q in s['questions'][10:12]:
            q['sourceAnchor'] = {'number': int(q['id'].rsplit('q',1)[1]), 'kind': 'context-only', 'groupId': preceding['id']}
        s['questions'][11]['text'] = 'The guests are told to ...'
        s['questions'][11]['options'] = [{'value': c, 'text': t} for c, t in zip('ABC', ('carry their luggage to the cabin.', 'go straight to the restaurant.', 'wait an hour for dinner.'))]
    else:
        assert old['id'] == patch['groupId']
    qs[0]['promptGroup'] = {**old, 'id': patch['groupId'], 'title': patch['title'], 'text': patch['text'], 'table': patch['table']}
    for key in ('answerSlots', 'sourceLayout', 'image'):
        qs[0]['promptGroup'].pop(key, None)
    for number, q in zip(patch['numbers'], qs):
        if not old:
            q['type'] = 'text'
            q['maxWords'] = 3
            q.pop('options', None)
            q.pop('maxSelections', None)
        assert q['type'] in ('matching', 'text')
        q['text'] = ''
        q['sourceAnchor'] = {'number': number, 'kind': 'context-only', 'groupId': patch['groupId']}

for patch in patches['materialPatches']:
    m = material(patch['paperId'], patch['skill'], patch['materialId'])
    m['tables'] = patch['tables']
    if patch.get('footnote'):
        m['text'] += '\n\n'+patch['footnote']
    m.pop('image', None)

writing = read(WORK / 'figures/writing-figure-patches.json')['writing']
for patch in writing:
    m = material(patch['paperId'], patch['sectionId'], patch['materialId'])
    assert not m.get('tables'), patch['paperId']
    source = WORK / 'figures/candidates' / Path(patch['cropFile']).name
    relative = patch['image'].removeprefix('/')
    (PUBLIC / relative).write_bytes(source.read_bytes())
    m['image'] = '/'+relative

# Coordinates refer to the review sheets (350x500 tiles), and are scaled
# back to source pixels to preserve labels. Only the diagram is cropped.
boxes = [
    (18,222,311,425), None, (750,222,1030,457), (1177,340,1302,400),
    (32,617,312,943), (407,620,617,776), (766,637,982,739), (1093,610,1370,817),
    (43,1224,305,1464), (391,1129,651,1295), (727,1117,993,1407), (1080,1116,1320,1324),
    (49,115,310,271), (422,98,630,265), (745,143,1011,392), (1099,117,1345,359),
    (42,638,306,823), (421,610,634,859), (742,610,1018,819), (1092,610,1370,817),
    (47,1116,282,1327), (414,1072,636,1284),
]
inventory = read(WORK / 'figures/map-page-inventory.json')
assert len(inventory) == len(boxes)
maps = []
unmatched = []
for index, (item, box) in enumerate(zip(inventory, boxes)):
    if box is None:
        continue
    s = section(item['id'], 'listening')
    group_id = 'c20-academic-t3-listening-context-17' if item['g'] == 'c20-academic-t3-listening-context-11' else item['g']
    q = next((q for q in s['questions'] if q.get('promptGroup', {}).get('id') == group_id), None)
    if q is None or q['promptGroup'].get('figure'):
        unmatched.append(item['g'])
        continue
    image = Image.open(PUBLIC / item['ref'].removeprefix('/')).convert('RGB')
    x, y = (index % 4)*350, ((index%12)//4)*500
    factor = min(340/image.width, 470/image.height)
    x += (350 - image.width*factor)/2
    y += 25
    crop = tuple(round((c - (x if i%2==0 else y))/factor) for i,c in enumerate(box))
    assert 0 <= crop[0] < crop[2] <= image.width and 0 <= crop[1] < crop[3] <= image.height, item['g']
    cropped = image.crop(crop)
    name = f"{group_id}-figure.jpg"
    cropped.save(FIGURES / name, quality=95)
    q['promptGroup']['image'] = '/exam-assets/native-figures/'+name
    maps.append(group_id)

path = ROOT / 'content/cambridge-sources.mjs'
# Keep stray OCR comment delimiters inside string tokens out of the bundler's
# pre-parse comment scan by spelling the slash as a JSON unicode escape.
data = json.dumps(bank, ensure_ascii=False, indent=2).replace('/*', r'\u002f*')
path.write_text('/* Private source-derived Cambridge bank. Keys are served only by authenticated grading routes. */\nexport default '+data+';\n', encoding='utf-8', newline='\n')
print(json.dumps({'questionTables':len(patches['groupPatches']), 'writingTables':sum(len(p['tables']) for p in patches['materialPatches']), 'writingFigures':len(writing), 'mapFigures':len(maps), 'unmatchedMapGroups':unmatched}))
