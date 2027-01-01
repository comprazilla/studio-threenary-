import unittest,json
from pathlib import Path
import numpy as np
from ajustar import distancias,assinatura,ajustar,erro_borda
from marcos import alinhar
root=Path(__file__).resolve().parent
class TesteAjuste(unittest.TestCase):
    def test_cameras(self):
        p=np.array([[1,1],[0,0],[0,2],[1,3]],float)
        q=p@np.array([[0,-2],[2,0]])+13
        np.testing.assert_allclose(alinhar(p,q,[0,1,2]),q)
    def test_polilinha(self):
        np.testing.assert_allclose(distancias(np.array([[1,1],[4,0]]),np.array([[0,0],[2,0],[2,0]])),[1,2])
    def test_escala(self):
        d=json.loads((root/'exemplos/Violeta/DNA.json').read_text())
        a=assinatura(d)
        for k in ['contorno','iris','palpebraSuperior','palpebraInferior','nariz','centro']:
            d['frente'][k]=(np.array(d['frente'][k])*2).tolist()
        self.assertEqual(a,assinatura(d))
    def test_sol(self):
        p=root.parent.parent/'sol-v1.1'
        if not (p/'bruta.json').exists():p=root/'exemplos/Sol/v1.1'
        if not (p/'bruta.json').exists():self.skipTest('Sol externa ausente')
        d=json.loads((p/'DNA.json').read_text())
        v,r=ajustar(d,json.loads((p/'bruta.json').read_text()))
        self.assertTrue(np.all(np.diff(np.array(r['frente'])[:,0])<0))
        self.assertTrue(np.all(np.abs(r['perfilFinal'])<np.abs(r['perfilInicial'])))
        self.assertLess(erro_borda(d,v),.31)
        d['ajuste']['globo'][3]=8
        with self.assertRaises(ValueError):ajustar(d,json.loads((p/'bruta.json').read_text()))
if __name__=='__main__':unittest.main()
