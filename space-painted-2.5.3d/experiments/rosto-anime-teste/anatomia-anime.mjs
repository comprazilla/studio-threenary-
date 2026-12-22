// Marcos anatômicos únicos do busto anime 3D (estilo VRoid / Genshin / Sora — mm, ZERO imagem)
// Convenção:
//   Y = 0 na ponta delicada do queixo anime | Y = +182 no topo do crânio redondo | Y = -58 na base clavicular
//   +Z = frente do rosto | -Z = occipital / nuca
//   +X = lado direito | -X = lado esquerdo
export const FACE_META = {
  // Pivô da cabeça (atlanto-occipital)
  headPivot: [0.0, 32.0, -20.0],
  // Pivô da mandíbula para abertura limpa de fala/sorriso anime
  jawPivot: [0.0, 62.0, -6.0],
  // Olhos anime proporcionais ao rosto Loomis (~22% da largura da cabeça cada!)
  eyeLeft:  [-30.6, 70.6, 42.0],
  eyeRight: [ 30.6, 70.6, 42.0],
  eyeHalfW: 15.0,
  // Boca pequena, limpa e fofa logo abaixo do nariz delicado
  mouthY: 28.5,
  lipHalfW: 15.0,
  browY: 92.5,
}
