import { describe, expect, it } from 'vitest'
import en from './dicionarios/en'
import es from './dicionarios/es'
import { criarTradutor } from './tradutor'

// Frases do Log e do balão como elas chegam à tela, já montadas.
const FRASES = [
  'Ekans desmaiou!',
  'Ekans desmaiou! Squirtle entrou em campo.',
  'Rattata [COMUM] capturado! Foi para a mochila.',
  'Rattata [COMUM] capturado! Foi para a equipe.',
  'mochila',
  'equipe',
  'Atk Fís diminuído — −33% (0,67x)',
  'Atk Esp aumentado — +50% (1,5x)',
  'Def diminuído — −33% (0,67x)',
  'Def Esp aumentado — +50% (1,5x)',
  'Vel diminuído — −33% (0,67x)',
  'Precisão diminuído — −25% (0,75x)',
  'Evasão aumentado — +33% (1,33x)',
  'Ekans entrou em campo!',
  'Ekans foi retirado da equipe.',
  'Ekans está preso e não pode sair de campo agora.',
  'Ekans não está mais na sua equipe.',
  'Ekans subiu para o nível 5!',
  'Nova habilidade desbloqueada: Bite!',
  'Auto-pot usou Potion.',
  'Usou Potion.',
  'Item encontrado: Potion',
  'Rattata [COMUM] derrotado! +3 EXP, +10 ouro',
  'Rattata [COMUM] capturado e vendido pelo bot: +10 ouro.',
  'A captura falhou!',
  'Origem: Growl (Hoothoot)',
  'acaba em 14s',
]
const PORTUGUES = /mochila(?!\w)|desmaiou|diminuíd|aumentad|Atk Fís|capturado|derrotado|entrou em|retirado|subiu|habilidade|encontrado|\bUsou|\busou|falhou|Origem|acaba em|Precisão|Evasão/

describe.each([['en', en], ['es', es]] as const)('Log e balão em %s', (idioma, dic) => {
  const t = criarTradutor(dic)
  it('não sobra português', () => {
    const sobras = FRASES.map((f) => t.traduzir(f) ?? f).filter((s) => (idioma === 'es' ? /desmaiou|diminuído|Foi para|entrou em|subiu|habilidade|Usou|usou|falhou|Origem|acaba em|Precisão|Evasão|^mochila$|^equipe$/ : PORTUGUES).test(s))
    expect(sobras).toEqual([])
  })
})
