// O que o jogador precisa saber do PvP. Lido pelo "?" do menu PvP e pela Wiki.
// Os numeros vem das constantes da tela, pra ajuda e regra nao divergirem.
import { PDL_POR_DIVISAO } from './divisoes'

export const LIMITE_DIARIO_DE_ATAQUES = 5

export const TOPICOS_DO_PVP: { titulo: string; texto: string }[] = [
  {
    titulo: 'Arena (ranqueado)',
    texto: `Você ataca a defesa salva de outro treinador da sua liga. A luta é automática e decidida no servidor. São ${LIMITE_DIARIO_DE_ATAQUES} ataques por dia.`,
  },
  {
    titulo: 'PDL e ligas',
    texto: `Vencer dá PDL e perder tira. A cada ${PDL_POR_DIVISAO} PDL você sobe uma divisão; abaixo de zero, desce. As ligas vão de Bronze a Mestre.`,
  },
  {
    titulo: 'Sua defesa',
    texto: 'Monte e ative um time de defesa na aba Equipe PvP. Sem ele, quem defende é o seu time de ataque ativo. Quando alguém ataca, a defesa luta sozinha, mesmo com você fora do jogo.',
  },
  {
    titulo: 'Equipe PvP',
    texto: 'Times salvos só para o PvP: a ordem dos POKEs e os golpes de cada um, inclusive de TM. Não mexem no time da hunt.',
  },
  {
    titulo: 'Temporada',
    texto: 'Cada temporada dura um mês. O Top da liga mostra quem está na frente.',
  },
  {
    titulo: 'Amistoso',
    texto: 'Convide um treinador pelo nick para um duelo que não vale PDL.',
  },
]
