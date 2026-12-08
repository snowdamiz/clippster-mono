"""Reconstruct the generate-run model input exactly as VideoAgent.initial_messages builds it."""
import json, sys
name, mg, aspect_fmt = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
setup = [json.loads(l) for l in open(f'trials/{name}/transcript.jsonl') if '"setup"' in l][-1]
ctx = setup['context']
plan = json.loads(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] != 'null' else None
plan_chat = json.loads(sys.argv[5]) if len(sys.argv) > 5 else []
canon = lambda d: json.dumps(d, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
media = [{k: m[k] for k in ['id', 'name', 'kind', 'duration', 'width', 'height', 'hasAudio']} for m in ctx['media']]
session = {'example': None, 'motionGraphics': mg, 'creatorProfileId': None, 'creatorProfile': None, 'creatorPlaybook': None,
           'media': media, 'sources': ctx['sources'], 'speech': {}}
brief = {'format': aspect_fmt, 'music': None, 'kind': 'generate', 'request': 'Build this video.' if plan else 'Make one video from my clips.',
         'maxSeconds': 3600, 'plan': plan, 'planChat': plan_chat}
system = open('server/priv/prompts/video_agent/system.md').read()
out = f"=== SYSTEM (block 1) ===\n{system}\n=== SYSTEM (block 2) ===\n# Session context\n{canon(session)}\n=== USER ===\n# Brief\n{canon(brief)}\n"
open(f'trials/{name}/model-input.md', 'w').write(out)
print(out[len(system) + 40:])
