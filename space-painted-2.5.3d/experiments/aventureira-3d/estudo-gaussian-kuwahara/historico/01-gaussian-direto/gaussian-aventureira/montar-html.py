from pathlib import Path
h=Path(__file__).resolve().parent
h.joinpath('Aventureira-gaussian-direto.html').write_text(h.joinpath('template.html').read_text().replace('__DATA__',h.joinpath('splats.b64').read_text()).replace('__JS__',h.joinpath('viewer.js').read_text()))
