"""Roteamento por exigências de construção, independente do nome e do estilo."""
import math

def ficha():
    return dict(palpebra_com_borda=None,arestas_guiadas=None,secoes_continuas=None,
                assimetria_estrutural=None,aberturas_reais=None,
                evidencias=dict(olhos='',nariz='',mandibula=''))

def decidir(d):
    q=d.get('decisao') or {}
    falta=[k for k in ficha() if k!='evidencias' and type(q.get(k)) is not bool]
    ev=q.get('evidencias',{})
    for k in ficha()['evidencias']:
        if not isinstance(ev.get(k),str) or len(ev[k].strip())<12:
            falta.append('evidencias.'+k)
    if falta:raise ValueError('Releia a referência e preencha decisao • '+', '.join(falta))
    if q['assimetria_estrutural'] or q['aberturas_reais']:
        raise ValueError('Fora das duas rotas espelhadas. Projete malha específica para a assimetria ou cavidade antes de gerar.')
    if q['palpebra_com_borda'] or q['arestas_guiadas']:
        return 'contornos','Preservar a borda da pálpebra ou os traçados que precisam coincidir com arestas.'
    if q['secoes_continuas']:
        return 'aneis','Seções transversais contínuas descrevem os volumes e os relevos locais.'
    raise ValueError('Sem técnica adequada demonstrada. Revise as exigências e proponha outra construção.')

def molde():
    def campos(nomes):return {k:[] for k in nomes.split()}
    return dict(frente=campos('contorno palpebraSuperior palpebraInferior iris nariz labio centro inferior orelha'),
        profundidade=dict(corte=None,**campos('tangente face posterior arcos dorso asas labios orelha helice pescoco dobrasOlho tracos amostras dobrasOrelha borda submento garganta temporal eixo esclera testa posteriorY raiz olho centroOrelha furos excluir potencias')))

def conferir(p,d):
    f,z=d['frente'],d['profundidade']
    if d.get('construcao')=='contornos-secionais':
        if not (p/'escultura.py').is_file():raise ValueError('Falta escultura.py da receita por seções de orelha')
        campos_necessarios=molde()['frente']
        for k in campos_necessarios:
            if not f.get(k):raise ValueError('Falta frente.'+k)
        for k in ('face','posterior','tangente','pescoco','pinceladas_X_Y_raioX_raioY_Z','secoesOrelha_X_topo_base_Z_relevo'):
            if not z.get(k):raise ValueError('Falta profundidade.'+k)
    else:
        conferir_padrao(f,z)
    conferir_comum(p,d,f,z)

def conferir_padrao(f,z):
    d={'frente':f,'profundidade':z}
    for grupo,campos in molde().items():
        for k in campos:
            if not d[grupo].get(k):raise ValueError(f'Contornos • falta {grupo}.{k}')
    def igual(*seq):
        if len(set(map(len,seq)))!=1:raise ValueError('Confira contagens de contorno, garganta e orelha')
    igual(f['contorno'],z['tangente'])
    igual(z['orelha'],z['helice'],z['borda'])
    igual(f['contorno'][z['corte']+1:],z['submento'],z['garganta'])
def conferir_comum(p,d,f,z):
    if len(f['contorno'])!=len(z['tangente']):raise ValueError('Confira a curva temporal')
    a,b=f['palpebraSuperior'],f['palpebraInferior']
    if a[0]!=b[0] or a[-1]!=b[-1]:raise ValueError('As duas pálpebras devem compartilhar os cantos')
    if not (p/'tinta.js').is_file():raise ValueError('Forneça tinta.js para as ilhas UV de contornos')
    if len(d['rig'])!=5 or len(d['sombra'])!=4:raise ValueError('Confira rig e sombra')
    if d.get('barba') and not (p/'barba.js').is_file():raise ValueError('Falta barba.js')
