import decisao
import json, tempfile, unittest
from pathlib import Path
from fluxo import nova, validar, ROOT
from assistente import propor

class Teste(unittest.TestCase):
    def setUp(self):
        self.p=ROOT/'exemplos/Leitura'
        self.d=json.loads((self.p/'DNA.json').read_text())

    def test_vazia(self):
        with self.assertRaises(ValueError):
            validar(self.p,nova('Novo'))

    def test_olho(self):
        m=propor(self.d,self.p)
        self.assertAlmostEqual(m['abertura_na_iris'],14.27777778)
        self.assertEqual(m['desnivel'],6)
        validar(self.p,self.d)

    def test_mudanca_de_referencia(self):
        propor(self.d,self.p)
        antes=self.d['profundidade']['acabamento']['orbita']
        self.d['frente']['olho'][2][1]-=3
        self.d['profundidade']['acabamento']['orbita']=[]
        propor(self.d,self.p)
        self.assertGreater(self.d['profundidade']['acabamento']['orbita'][3],antes[3])

    def test_preserva_ajuste_manual(self):
        self.d['rig']=[450,460,.4,725,.00038]
        propor(self.d,self.p)
        self.assertEqual(self.d['rig'][4],.00038)

    def test_orelha_aberta(self):
        propor(self.d,self.p)
        self.d['profundidade']['orelha']['borda'][-1][2]+=10
        with self.assertRaisesRegex(ValueError,'Feche a orelha'):
            validar(self.p,self.d)

    def test_sem_escolha_automatica(self):
        with self.assertRaisesRegex(ValueError,'Releia'):
            decisao.decidir(nova('Nova'))

    def test_mesmo_nome_outra_exigencia(self):
        self.assertEqual(decisao.decidir(self.d)[0],'aneis')
        self.d['decisao']['arestas_guiadas']=True
        self.assertEqual(decisao.decidir(self.d)[0],'contornos')

    def test_sem_evidencia(self):
        self.d['decisao']['evidencias']['nariz']=''
        with self.assertRaisesRegex(ValueError,'nariz'):
            decisao.decidir(self.d)

    def test_fora_de_escopo(self):
        for k in ('assimetria_estrutural','aberturas_reais'):
            self.d['decisao'][k]=True
            with self.assertRaisesRegex(ValueError,'Fora'):
                decisao.decidir(self.d)
            self.d['decisao'][k]=False

    def test_inconclusivo(self):
        self.d['decisao']['secoes_continuas']=False
        with self.assertRaisesRegex(ValueError,'Sem técnica'):
            decisao.decidir(self.d)

    def test_classica(self):
        p=ROOT/'exemplos/Violeta'
        d=json.loads((p/'DNA.json').read_text())
        validar(p,d)
        d['frente']['palpebraInferior'][0][0]+=1
        with self.assertRaisesRegex(ValueError,'cantos'):
            validar(p,d)

    def test_elfa(self):
        p=ROOT/'exemplos/Elfa'
        d=json.loads((p/'DNA.json').read_text())
        self.assertEqual(decisao.decidir(d)[0],'contornos')
        validar(p,d)
        d['profundidade']['secoesOrelha_X_topo_base_Z_relevo']=[]
        with self.assertRaisesRegex(ValueError,'secoesOrelha'):
            validar(p,d)

if __name__=='__main__':unittest.main()
