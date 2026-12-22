import {readFile} from 'node:fs/promises'
export async function depositar(){
 const read=async path=>(await readFile(new URL(path,import.meta.url))).toString('base64')
 return {
  skin:await read('../sora-manequim/pigment.bin'),
  iris:await read('../sora-manequim/iris.bin'),
  outfit:await read('../../src/assets/images/sora_datasheet_3views_1797003051879.jpg'),
  hair:await read('../../src/assets/images/sora_hair_headsheet_3views_1797003054452.jpg')
 }
}
