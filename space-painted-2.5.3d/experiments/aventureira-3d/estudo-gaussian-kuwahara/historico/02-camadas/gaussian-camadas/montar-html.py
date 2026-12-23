from pathlib import Path
h=Path(__file__).resolve().parent
h.joinpath('Aventureira-camadas-gaussianas.html').write_text(h.joinpath('template.html').read_text().replace('__DATA__',h.joinpath('camadas.b64').read_text()).replace('__META__',h.joinpath('meta.json').read_text()).replace('__JS__',h.joinpath('viewer.js').read_text()))
