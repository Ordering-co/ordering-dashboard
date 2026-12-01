# Trigger check: runs each query of trigger-queries.json with `claude -p` inside this repo (read-only: plan mode,
# no Edit/Write/Bash/Agent) and counts a trigger when the Skill tool or a Read touches ordering-dashboard-design.
# Usage: python3 trigger_in_repo.py <repo-root> trigger-queries.json <out.json>   (real, billed model runs)
import json,subprocess,sys,os
from concurrent.futures import ThreadPoolExecutor
repo,evalset,out=sys.argv[1:4]
qs=json.load(open(evalset))
env={k:v for k,v in os.environ.items() if k!='CLAUDECODE'}
def run(q):
    cmd=['claude','-p',q['query'],'--output-format','stream-json','--verbose','--model','claude-opus-5-5','--max-turns','4',
         '--permission-mode','plan','--disallowedTools','Edit','Write','NotebookEdit','Bash','Agent']
    try: p=subprocess.run(cmd,cwd=repo,env=env,capture_output=True,text=True,timeout=240)
    except subprocess.TimeoutExpired as e: p=e
    trig=False; tools=[]
    for l in (p.stdout or '').splitlines() if isinstance(p.stdout,str) else []:
        try: e=json.loads(l)
        except: continue
        if e.get('type')=='assistant':
            for c in e['message']['content']:
                if c['type']=='tool_use':
                    s=json.dumps(c['input']); tools.append(c['name'])
                    if 'ordering-dashboard-design' in s and c['name'] in ('Skill','Read'): trig=True
    return {**q,'triggered':trig,'tools':tools[:6],'pass':trig==q['should_trigger']}
with ThreadPoolExecutor(6) as ex: res=list(ex.map(run,qs))
json.dump(res,open(out,'w'),indent=1)
print(sum(r['pass'] for r in res),'/',len(res))
for r in res: print('PASS' if r['pass'] else 'FAIL', r['should_trigger'], r['triggered'], r['tools'][:4], r['query'][:70])
