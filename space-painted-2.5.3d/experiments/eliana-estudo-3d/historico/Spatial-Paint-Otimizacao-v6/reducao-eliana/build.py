import json,re,sys
from pathlib import Path
s=Path(sys.argv[1]).read_text();d=Path(sys.argv[2]).read_text();m=re.search(r'<script id="asset" type="text/plain">(.*?)</script>',s,re.S);s=s[:m.start(1)]+d+s[m.end(1):]
# Apply measured payload size exactly; final update after facial-grid optimization.
def size_fix(s):return re.sub(r'Number\("\d{10}"\)',f'Number("{len(s.encode()):010d}")',s,count=1)
s=size_fix(s);Path(sys.argv[3]).write_text(s)
print('bytes',len(s.encode()))
