import json
d=json.load(open('DNA.json'))
a=d['ajuste']
a['globo']=[78,377,143,47,35,35,-.24]
a['curvaNasal']=[[405,222],[416,226],[424,230],[434,237],[440,242],[446,246],[452,248.5],[458,249],[464,247.7],[470,243.5],[476,235],[485,226],[494,223]]
a['cortes'][2]=[458,249]
json.dump(d,open('DNA.json','w'),ensure_ascii=False,indent=1)
