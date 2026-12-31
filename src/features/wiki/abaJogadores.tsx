// A aba "Jogadores" da Wiki (PH-507) — tudo que envolve outra pessoa.
//
// COBERTURA QUE NAO EXISTIA. Mercado, Troca, Social, amizades, chat, Ranking e
// Hall da Fama nao tinham uma linha na Wiki. O Mercado e a MAIOR superficie de
// UI do jogo (11 arquivos, medido em `docs/19`) e a unica mencao a ele em toda a
// Wiki era uma linha na lista de icones do menu.
//
// ISSO IMPORTA MAIS AQUI QUE NAS OUTRAS ABAS, e por um motivo que nao e de
// completude: as regras do mercado envolvem o OURO DO JOGADOR saindo do bolso
// dele antes de a negociacao fechar (escrow). Quem nao sabe disso ve o saldo
// cair ao criar uma ordem e conclui que perdeu dinheiro. Explicar escrow nao e
// enfeite — e a diferenca entre uma mecanica e um bug aparente.
//
// SEM NUMERO DE ANTI-ABUSO AQUI. `docs/` e privado de proposito e documenta os
// limiares do servidor (janela de claim, amostra minima do piso); a Wiki e
// PUBLICA — ela vai no bundle do cliente. O que entra aqui e a regra que o
// jogador precisa pra jogar, nunca o numero que ele precisaria pra burlar.
import { WikiCard } from './WikiCard'
import { TOPICOS_DO_PVP } from '@/features/pvp/topicosDoPvp'
import {
  DESAFIOS_POR_DIA, FAIXAS_DE_GINASIO, MANDATO_EM_DIAS, MAXIMO_DA_MESMA_ESPECIE, REPASSE_DO_LIDER,
  TAMANHO_DA_EQUIPE_DE_GINASIO, TIPOS_DE_GINASIO,
} from '@/data/ginasios'

const fmt = new Intl.NumberFormat('pt-BR')
const PRIMEIRA = FAIXAS_DE_GINASIO[0], ULTIMA = FAIXAS_DE_GINASIO[FAIXAS_DE_GINASIO.length - 1]

export function JogadoresTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="PvP: Arena e amistoso">
        <ul className="flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          {TOPICOS_DO_PVP.map((t) => (
            <li key={t.titulo}><b>{t.titulo}</b> — <span>{t.texto}</span></li>
          ))}
          <li>Itens seguráveis não valem no PvP.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Ginásios">
        {`São ${TIPOS_DE_GINASIO.length} tipos em ${FAIXAS_DE_GINASIO.length} ligas, do nível ${FAIXAS_DE_GINASIO[0].nivel} ao ${FAIXAS_DE_GINASIO[FAIXAS_DE_GINASIO.length - 1].nivel}. Abra na aba Ginásios da tela Hunt.`}
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>{`Você desafia com ${TAMANHO_DA_EQUIPE_DE_GINASIO} POKEs, no máximo ${MAXIMO_DA_MESMA_ESPECIE} da mesma espécie. A luta é automática.`}</li>
          <li>{`São ${DESAFIOS_POR_DIA} desafios por dia. A taxa dobra a cada liga e não volta: de ${fmt.format(PRIMEIRA.taxa)} a ${fmt.format(ULTIMA.taxa)} de ouro pela insígnia, e de ${fmt.format(PRIMEIRA.taxaDestronar)} a ${fmt.format(ULTIMA.taxaDestronar)} para destronar.`}</li>
          <li>
            <b>Duelo pela insígnia</b> — vença a equipe do ginásio para ganhar a insígnia daquele tipo e liga.
          </li>
          <li>
            <b>Duelo para destronar</b> — vença a equipe do líder atual para tomar o lugar dele.
          </li>
          <li>Para destronar, os 6 POKEs precisam ser do tipo do ginásio e estar no nível dele ou acima. Pela insígnia, qualquer equipe serve.</li>
          <li>No fim do mandato, assume quem venceu o líder no menor tempo. Só conta o tempo de luta: a abertura e a troca de POKE ficam de fora.</li>
          <li>{`O mandato de líder dura até ${MANDATO_EM_DIAS} dias. Quem perde para um líder jogador deixa ${Math.round(REPASSE_DO_LIDER * 100)}% da taxa para ele.`}</li>
          <li>Os POKEs da defesa ficam trancados enquanto defendem, e itens seguráveis não valem.</li>
        </ul>
      </WikiCard>

      <WikiCard title="O Mercado tem dois modelos, e a diferença é o que se negocia">
        Item e POKE não são a mesma coisa, então o Mercado trata os dois de formas diferentes:
        <ul className="mt-[.4em] flex flex-col gap-[.35em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>
            <b>Item — livro de ofertas.</b> Uma Poke Ball é igual a outra, então existe "melhor preço" e as
            filas de compra e venda se cruzam. <b>Quem executa paga o preço da ordem que já estava no
            livro</b>, nunca o seu: se você compra com limite alto e existe venda mais barata, você paga a mais
            barata e recebe o troco na hora.
          </li>
          <li>
            <b>POKE — anúncio.</b> Cada POKE é único (IV, raridade, shiny, nível), e não existe
            "melhor preço" entre coisas diferentes. Você escolhe entre três modos: preço fixo, Somente
            Lance ou leilão, em ouro ou diamante.
          </li>
        </ul>
        <div className="mt-[.5em]">
          Venda em ouro paga uma taxa de 5%, descontada de quem vende. Venda em diamante não tem taxa.
        </div>
      </WikiCard>

      <WikiCard title="Anunciar tira do seu inventário AGORA — e isso não é bug">
        Criar ordem de venda tira o item da sua Mochila na hora. Criar ordem de compra tira o ouro na hora.
        Anunciar um POKE faz ele <b>sair da Mochila e da Equipe</b> — ele não aparece mais na Loja e não pode
        ser vendido pro sistema enquanto está anunciado.
        <br />
        <br />
        Isso se chama <b>escrow</b>, e é o que impede duas ordens de venda do mesmo estoque venderem o dobro do
        que existe — ou dez ofertas com o mesmo ouro serem todas aceitas. <b>Cancelar devolve tudo</b>, por
        qualquer caminho de saída: cancelamento, recusa, expiração.
      </WikiCard>

      <WikiCard title="Modo Somente Lance">
        Um anúncio de POKE pode subir <b>sem preço</b>, aceitando só lances. Quem se interessa manda uma
        oferta, e o valor dela sai do bolso do ofertante <b>na hora</b> — mesmo escrow do resto.
        <br />
        <br />
        Você pode ter <b>uma oferta pendente por anúncio</b>: mandar outra <b>substitui</b> a anterior em vez
        de empilhar. Se você tentar e receber um aviso, é isso — não é falha.
      </WikiCard>

      <WikiCard title="Leilão de POKE">
        No leilão você define o lance inicial, o aumento mínimo e o prazo de 6, 12 ou 24 horas. No fim do prazo o
        maior lance leva, sem precisar da sua confirmação, e não dá para retirar o POKE depois do primeiro lance. Quem
        é superado recebe o valor de volta na hora.
      </WikiCard>

      <WikiCard title="Troca — cara a cara, com confirmação dos dois lados">
        Além do Mercado existe a <b>Troca direta</b>: você convida outro jogador (pelo Ranking, pelo perfil ou
        pelo chat), os dois põem o que vão dar na mesa, e a troca só acontece quando <b>os dois confirmam</b>.
        Mexer na mesa depois de confirmar derruba a confirmação — de propósito, pra ninguém trocar o conteúdo
        no último segundo.
        <br />
        <br />
        Dá para convidar pelo nome na própria tela Troca, por um amigo online, pelo Ranking, pelo perfil ou pelo chat. O convite aparece em qualquer tela de quem recebe.
        <br />
        <br />
        Toque num POKE da mesa para ver a ficha inteira dele: raridade, shiny, IVs, natureza, golpes e item segurado. O POKE que segura um item leva o item junto.
        <br />
        <br />
        A mesa fecha sozinha depois de 15 minutos sem ninguém mexer, e tudo volta para o dono. Confirmar com o outro lado vazio é dar de presente: não aceite promessa de receber depois.
      </WikiCard>

      <WikiCard title="Social — mensagens e amizades">
        A tela <b>Social</b> é o lugar único pra olhar quando alguém interage com você: um fio de conversa por
        contato, com quem está online e o painel de amigos. Pedido de amizade chega como{' '}
        <b>mensagem com dois botões</b>, e não numa tela separada de pedidos.
        <br />
        <br />
        Mensagem pode vir com <b>item anexado</b>, e a coleta é <b>explícita</b>: você clica pra receber. Não é
        esquecimento — item caindo no inventário em silêncio é indistinguível de save mudando sozinho. E
        mensagem com anexo não coletado <b>não deixa ser excluída</b> antes de você pegar o que veio.
      </WikiCard>

      <WikiCard title="Comércio e Recados">
        A aba <b>Comércio</b> do chat é entre jogadores, para anunciar, vender e combinar trocas. Os anúncios não somem
        com o tempo nem ao fechar o jogo. A aba <b>Recados</b> traz os avisos da equipe do jogo.
      </WikiCard>

      <WikiCard title="Chat Mundo">
        O chat tem uma aba para a conversa e outra para as <b>Capturas</b>. Quando alguém captura um shiny, todos
        os jogadores são avisados.
        <br />
        <br />
        Um canal só, para todos os jogadores, em tempo real. Dá pra <b>anexar um POKE seu</b> na mensagem, e o
        que vai é um <b>retrato</b> dele — os atributos do momento em que você postou. Se ele evoluir, subir de
        nível ou for vendido depois, a mensagem antiga continua mostrando como ele era, e isso é intencional:
        um link vivo mostraria outro bicho para quem rolasse o histórico.
      </WikiCard>

      <WikiCard title="Ranking, Perfil e Hall da Fama">
        <b>Ranking</b> tem três frentes: <b>Treinadores</b>, <b>Pokémon</b> (por vários critérios, não só um
        placar geral) e o <b>Hall da Fama</b>. Tudo vem do servidor — seu jogo só enxerga o próprio save, e é
        por isso que a tela precisa de conexão pra mostrar algo.
        <br />
        <br />
        Do Ranking você chega ao <b>perfil público</b> de qualquer jogador, e de lá pode <b>pedir amizade</b> ou{' '}
        <b>convidar pra trocar</b> — é o caminho normal de achar com quem negociar.
        <br />
        <br />
        <b>Hall da Fama</b> registra quem venceu o Campeão Lance e <b>quando</b>. A data guardada é sempre a da
        primeira vitória: vencer de novo não reescreve nada.
      </WikiCard>

      <WikiCard title="Seu nome de treinador é único">
        Não existem dois treinadores com o mesmo nome no jogo. Ele é o que aparece no Ranking, no chat, no
        Social e nos seus anúncios do Mercado — é sua identidade pública, e é por ela que outro jogador te
        acha.
      </WikiCard>
    </div>
  )
}
