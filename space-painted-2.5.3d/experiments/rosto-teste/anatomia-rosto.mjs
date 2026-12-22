// Marcos anatômicos únicos do busto feminino 3D (mm, ZERO imagem de referência)
// Convenção:
//   Y = 0 na ponta do queixo | Y = +194 no topo do crânio | Y = -70 na base clavicular/ombros
//   +Z = frente do rosto | -Z = occipital / nuca
//   +X = lado direito | -X = lado esquerdo
export const FACE_META = {
  // Pivô da cabeça (atlanto-occipital)
  headPivot: [0.0, 44.0, -24.0],
  // Pivô da mandíbula (ATM) para abertura natural da boca e fala
  jawPivot: [0.0, 74.0, -8.0],
  // Centros dos olhos amendoados (encaixados com profundidade suave nas órbitas)
  eyeLeft:  [-29.0, 88.5, 42.0],
  eyeRight: [ 29.0, 88.5, 42.0],
  eyeRadius: 11.2,
  eyeHalfW: 16.5,
  // Linha central da boca e largura labial delicada
  mouthY: 36.5,
  lipHalfW: 20.5,
  browY: 110.0,
}
