# Studio Threenary · Atlas

[**Atlas**](atlas/) é o motor principal de personagens 3D do Studio Threenary. O DNA define proporções, postura e volumes. O gerador recalcula a malha e as articulações e permite exportar o resultado em GLB.

![Nara em três vistas](atlas/nara/Nara.jpg)

## Começar

Com Node.js 22, rode na raiz do repositório

```sh
cd atlas
npm ci
npm run build
```

Abra `bases/Corpo.html` para editar um personagem ou `nara/Nara.html` para testar a personagem vestida. Os visualizadores compilados funcionam offline com WebGL 2.

[Guia do Atlas](atlas/README.md) · [Perfis de DNA](atlas/bases/dna/) · [Nara](atlas/nara/LEIA-ME.md) · [Studio e estudos anteriores](space-painted-2.5.3d/)
