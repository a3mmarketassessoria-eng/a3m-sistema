// Cor de identificação de cada cliente nas visões gerais (estável pelo id).
const PALETA = ['#C98E7A', '#3D7A5A', '#4A7BB7', '#7A63C2', '#B88A2A', '#B4567A', '#4F8A8B', '#8A6D1F']
export function corDoCliente(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETA[h % PALETA.length]!
}
