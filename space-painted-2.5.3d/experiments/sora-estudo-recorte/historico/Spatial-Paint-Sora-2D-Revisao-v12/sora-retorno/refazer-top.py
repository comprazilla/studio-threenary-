import ast, pathlib, numpy as np, json, gzip,base64
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import coo_matrix,diags
D=pathlib.Path(__file__).parent
source=ast.parse((D/'corrigir.py').read_text())
wanted={'dec','enc','unpack','pack','sm','normal','clipmesh','edges','loops','shell','top_paint'}
exec(compile(ast.Module(body=[x for x in source.body if isinstance(x,ast.FunctionDef) and x.name in wanted],type_ignores=[]),'corrigir.py','exec'))
d=json.load(open(D/'Sora-revisada.json'));S=d['scale'];FLOOR=d['floor'];p,f,c=unpack(d['meshes'][0]);x,y,z=p.T
front=sm((z+7)/25)
neck=306+34*np.sqrt(np.maximum(0,1-(abs(x)/44)**2))*front+24*np.sqrt(np.maximum(0,1-(abs(x)/40)**2))*(1-front)
# Cavas: cut away arm root completely, straps still continuous around shoulder.
outer=np.interp(y,[298,312,332,350,368,385,405,430,475],[53,60,55,49,53,61,79,70,66])
ft=np.minimum.reduce([y-neck,475-y,outer-abs(x)])
top=shell('top',p,f,ft,[49,78,158],top_paint)
# Reuse exact other optimized pieces; optimize top along with original high-res input.
d['meshes']=[top if m['name']=='top' else m for m in d['meshes']]
(D/'Sora-revisada-v4.json').write_text(json.dumps(d,separators=(',',':')))
