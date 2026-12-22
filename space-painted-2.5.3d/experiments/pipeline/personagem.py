"""Pintura Espacial 3D. Caminhos de entrada relativos ao Studio."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
MANUAL = ROOT / 'experiments/README.md'
ROUTES = ('maya', 'sora', 'masculino', 'mechas')
STEPS = ('referencias', 'marcos', 'volume', 'rosto', 'extremos', 'pintura',
         'camadas', 'movimento', 'entrega')


def stamp(path):
    path = path.resolve()
    if not path.is_file() or not path.stat().st_size:
        raise ValueError(f'Arquivo ausente ou vazio em {path}')
    with path.open('rb') as f:
        digest = hashlib.file_digest(f, 'sha256').hexdigest()
    return dict(arquivo=os.path.relpath(path, ROOT), sha256=digest)


def save(path, state):
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False) as f:
        json.dump(state, f, indent=2, ensure_ascii=False)
        f.write('\n')
    os.replace(f.name, path)


def show(state):
    done = state['historico']
    print('Rota', state['rota'], '·', len(done), '/', len(STEPS))
    if done:
        print('Última revisão', done[-1]['nota'])
    if len(done) == len(STEPS):
        print('Revisões registradas. Consulte as provas em pipeline.json.')
        return
    step = STEPS[len(done)]
    section = MANUAL.read_text().split('### ' + step + '\n')[1].split('\n##')[0]
    print('Etapa', step, section)
    print('Após conferir, execute')
    print(f'npm run personagem -- concluir {state["id"]} {step} "medidas e decisão" caminho/da/prova')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(required=True, dest='acao')
    sub.add_parser('verificar').add_argument('rota', choices=ROUTES)
    for name in ('iniciar', 'status', 'concluir', 'voltar'):
        a = sub.add_parser(name)
        a.add_argument('id')
        if name == 'iniciar':
            a.add_argument('rota', choices=ROUTES)
            a.add_argument('folhas', nargs='+', type=Path)
        if name in ('concluir','voltar'):
            a.add_argument('etapa', choices=STEPS)
        if name == 'concluir':
            a.add_argument('nota')
            a.add_argument('provas', nargs='+', type=Path)
    args = p.parse_args()
    os.chdir(ROOT)
    if args.acao == 'verificar':
        subprocess.run(['bash', 'experiments/pipeline/verificar-personagem.sh', args.rota], check=True)
        return
    if not re.fullmatch('[a-z0-9][a-z0-9_-]*', args.id):
        p.error('Use letras minúsculas, dígitos, hífen ou sublinhado no identificador.')
    folder = ROOT / 'experiments' / args.id
    path = folder / 'pipeline.json'
    if folder.is_symlink():
        p.error('Escolha uma pasta local.')
    if args.acao == 'iniciar':
        import struct
        def read_dims(file_path):
            try:
                import cv2
                im = cv2.imread(str(file_path))
                if im is not None:
                    return int(im.shape[1]), int(im.shape[0])
            except ImportError:
                pass
            data = file_path.read_bytes()
            if data[:8] == b'\x89PNG\r\n\x1a\n':
                w, h = struct.unpack('>II', data[16:24])
                return w, h
            if data[:2] == b'\xff\xd8':
                idx = 2
                while idx + 9 < len(data):
                    if data[idx] != 0xFF:
                        idx += 1
                        continue
                    marker = data[idx + 1]
                    if marker in (0xC0, 0xC1, 0xC2, 0xC3):
                        h, w = struct.unpack('>HH', data[idx + 5:idx + 9])
                        return w, h
                    seg_len = struct.unpack('>H', data[idx + 2:idx + 4])[0]
                    idx += 2 + seg_len
            if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
                if data[12:16] == b'VP8X':
                    w = 1 + int.from_bytes(data[24:27], 'little')
                    h = 1 + int.from_bytes(data[27:30], 'little')
                    return w, h
            return None

        refs = []
        for file in args.folhas:
            ref = stamp(file)
            dims = read_dims(file)
            if dims is None:
                p.error(f'Imagem ilegível {file}')
            refs.append(dict(ref, largura=dims[0], altura=dims[1]))
        folder.mkdir()
        state = dict(id=args.id, rota=args.rota, folhas=refs, historico=[])
        save(path, state)
        print(path)
    else:
        state = json.loads(path.read_text())
        history = state['historico']
        if args.acao == 'voltar':
            n = STEPS.index(args.etapa)
            if n >= len(history):
                p.error('Só é possível reabrir uma etapa concluída.')
            state['historico'] = history[:n]
            save(path, state)
        for ref in state['folhas']:
            if stamp(Path(ref['arquivo']))['sha256'] != ref['sha256']:
                p.error('A folha mudou. Restaure o arquivo original ou inicie outra versão.')
        for item in state['historico']:
            for proof in item['provas']:
                f = Path(proof['arquivo'])
                if not f.is_file() or not f.stat().st_size or stamp(f) != proof:
                    p.error(f'Prova alterada em {f}. Use voltar {args.id} {item["etapa"]}')
        if args.acao == 'concluir':
            if len(history) == len(STEPS) or args.etapa != STEPS[len(history)]:
                p.error('Etapa fora de ordem. Consulte status.')
            if not args.nota.strip() or args.nota == 'medidas e decisão':
                p.error('Descreva o resultado observado.')
            proofs = [stamp(file) for file in args.provas]
            used = {r['sha256'] for r in state['folhas']}
            used.update(r['sha256'] for item in history for r in item['provas'])
            if any(r['sha256'] in used for r in proofs) or any(f.resolve() == path for f in args.provas):
                p.error('Registre provas próprias desta etapa, distintas das entradas.')
            if args.etapa in ('marcos', 'entrega'):
                subprocess.run(['node', 'scripts/verify-no-burla.mjs'], check=True)
            history.append(dict(etapa=args.etapa, nota=args.nota, provas=proofs))
            save(path, state)
    show(state)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error))
