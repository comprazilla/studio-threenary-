"""Bloqueia declaração de finalização: valida evidências do manifesto. Não é avaliador visual."""
import hashlib,json,sys
from pathlib import Path

REQUIRED = [
 'identidade_proporcoes','orelhas','olhos_nariz_boca','mandibula_pescoco',
 'ombros_bracos','maos','pes_calcados','pintura_integral','roupas',
 'cabelo','rig_corporal','rig_facial','visor','regressao'
]
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def validate(m, root):
    problems=[]
    def verify(entry, label):
        if not isinstance(entry,dict) or not entry.get('path') or not entry.get('sha256'):
            problems.append(f'{label}: sem arquivo/hash'); return
        p=root/entry['path']
        if not p.is_file(): problems.append(f'{label}: arquivo ausente')
        elif sha(p)!=entry['sha256']: problems.append(f'{label}: hash divergente')
    verify(m.get('candidate'), 'candidato')
    for label in ('pipeline','references','baseline','method_diff'):
        entries=m.get(label)
        if not isinstance(entries,list) or not entries: problems.append(f'{label}: checkpoint ausente'); continue
        for i,entry in enumerate(entries): verify(entry,f'{label}[{i}]')
    checks=m.get('checks',{})
    for key in REQUIRED:
        c=checks.get(key,{})
        if c.get('status')!='pass': problems.append(f'{key}: {c.get("status","not_tested")} — {c.get("note","sem evidência")}')
        elif not c.get('evidence'): problems.append(f'{key}: evidência ausente')
        else:
            for i,entry in enumerate(c['evidence']): verify(entry,f'{key}.evidence[{i}]')
    a=m.get('independent_review',{})
    if a.get('status')!='pass' or not a.get('reviewer') or a.get('reviewer')==m.get('author'):
        problems.append('auditoria independente: ausente/reprovada')
    if a.get('candidate_sha256')!=m.get('candidate',{}).get('sha256'):
        problems.append('auditoria independente: candidato revisado não corresponde')
    if a.get('status')=='pass': verify(a.get('report'),'relatório independente')
    for report in m.get('legacy_audit_reports',[]):
        verify(report,'auditoria existente')
        try:
            j=json.loads((root/report['path']).read_text())
            if j.get('status',{}).get('approved') is not True: problems.append('auditoria existente: bloqueada')
        except (OSError,KeyError,ValueError): problems.append('auditoria existente: ilegível')
    return problems

if __name__=='__main__':
    p=Path(sys.argv[1]).resolve()
    m=json.loads(p.read_text())
    result=validate(m,p.parent)
    print(json.dumps({'approved':not result,'blockers':result},ensure_ascii=False,indent=2))
    sys.exit(1 if result else 0)
