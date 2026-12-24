import tempfile, unittest, hashlib
from pathlib import Path
from gate import validate, REQUIRED
class GateTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.root=Path(self.tmp.name)
  self.file=self.root/'evidence.txt'
  self.file.write_text('fixture only; not actual character evidence')
  self.entry={'path':self.file.name,'sha256':hashlib.sha256(self.file.read_bytes()).hexdigest()}
  self.m={'author':'author','candidate':dict(self.entry),
    **{k:[dict(self.entry)] for k in ('pipeline','references','baseline','method_diff')},
    'checks':{k:{'status':'pass','evidence':[dict(self.entry)]} for k in REQUIRED},
    'independent_review':{'status':'pass','reviewer':'reviewer','candidate_sha256':self.entry['sha256'],'report':dict(self.entry)}}
 def tearDown(self): self.tmp.cleanup()
 def test_complete_fixture(self): self.assertEqual(validate(self.m,self.root),[])
 def test_blocks_one_failed_region(self):
  self.m['checks']['orelhas']['status']='fail'
  self.assertTrue(any('orelhas' in s for s in validate(self.m,self.root)))
 def test_blocks_missing_pose_evidence(self):
  del self.m['checks']['ombros_bracos']
  self.assertTrue(any('ombros_bracos' in s for s in validate(self.m,self.root)))
 def test_blocks_stale_review(self):
  self.m['independent_review']['candidate_sha256']='old'
  self.assertTrue(any('não corresponde' in s for s in validate(self.m,self.root)))
 def test_blocks_author_review(self):
  self.m['independent_review']['reviewer']='author'
  self.assertTrue(any('independente' in s for s in validate(self.m,self.root)))
 def test_blocks_changed_file(self):
  self.file.write_text('changed')
  self.assertTrue(any('hash divergente' in s for s in validate(self.m,self.root)))
 def test_blocks_old_audit(self):
  import json
  p=self.root/'old.json';p.write_text(json.dumps({'status':{'approved':False}}))
  self.m['legacy_audit_reports']=[{'path':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}]
  self.assertTrue(any('auditoria existente: bloqueada' in s for s in validate(self.m,self.root)))
if __name__=='__main__': unittest.main()
