import json
d=json.load(open('anterior.json'))
a=d['ajuste']
a['globo']=[76,411,139,48,33,34,-.265]
a['curvaNasal']=[[425,203],[436,208],[448,215],[457,221],[465,226],[471,229],[477,231.2],[483,231.8],[488,230.9],[493,228.3],[498,223],[504,215],[515,206.6]]
a['cortes'][2]=[483,231.8]
json.dump(d,open('DNA.json','w'),ensure_ascii=False,indent=1)
