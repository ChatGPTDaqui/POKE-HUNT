// O espanhol da demo, em arquivo proprio: o teste de acentuacao do portugues
// (acentuacaoDaCopy) reprovaria "Agua", que em espanhol nao leva acento.
import type { TextosDaDemo } from './textos'

export const ES: TextosDaDemo = {
  professor: 'Prof. Oak',
  jaTenhoConta: 'Ya tengo cuenta',
  continuar: 'Toca para continuar',
  escrevendo: 'Mantén pulsado para acelerar',
  carregando: 'Preparando tu aventura...',
  passo: (n, total) => `Paso ${n} de ${total}`,
  salvar: 'Guardar progreso',
  somLigado: 'Sonido activado',
  somDesligado: 'Sonido desactivado',

  intro: [
    { rosto: 'sorriso', texto: '¡Hola! Soy el Profesor Oak. ¡Qué bueno que llegaste!' },
    { rosto: 'fala', texto: 'Aquí tus POKEs luchan solos. Tú eliges el equipo, el lugar y la estrategia.' },
    { rosto: 'sorriso', texto: 'Pero antes dime: ¿cómo eres?' },
  ],
  depoisDoVisual: [
    { rosto: 'surpresa', texto: '¡Qué estilo! Ahora, la elección más importante de todas...' },
  ],
  depoisDoInicial: (poke) => [
    { rosto: 'sorriso', texto: `¡A ${poke} le caes bien! Ven, tengo un regalo en el Hospital.` },
  ],

  visual: {
    titulo: '¿Quién eres?', roupa: 'Tu aspecto en el campo', foto: 'Tu foto de entrenador',
    bloqueada: 'Se consigue jugando', mais: 'Ver más fotos', confirmar: '¡Ese soy yo!',
  },
  inicial: {
    titulo: 'Elige a tu compañero', subtitulo: 'Irá contigo hasta el final. Todos evolucionan dos veces.',
    escolher: (poke) => `Elegir a ${poke}`,
    dicas: {
      charmander: 'Fuerte contra Planta y Bicho. Ataca rápido.',
      squirtle: 'Fuerte contra Fuego, Roca y Tierra. Aguanta más.',
      bulbasaur: 'Fuerte contra Agua, Roca y Tierra. Equilibrado.',
    },
    tipo: 'Tipo', stats: { hp: 'Vida', ataque: 'Ataque', velocidade: 'Velocidad' },
  },

  falas: {
    andar: () => [{ rosto: 'sorriso', texto: 'Este es el Hospital, tu base. Ese eres tú: ¡camina hasta mí!' }],
    kit: () => [{ rosto: 'sorriso', texto: '¡Muy bien! Todo entrenador empieza con un kit. Este es el tuyo.' }],
    'abrir-hunt': ({ poke }) => [
      { rosto: 'fala', texto: 'Los POKEs salvajes viven en las hunts. La primera es la Ruta 46.' },
      { rosto: 'sorriso', texto: `¡Veamos de qué es capaz ${poke}!` },
    ],
    'ligar-bot': ({ poke }) => [
      { rosto: 'surpresa', texto: `¡Victoria! ${poke} ganó EXP y tú ganaste oro.` },
      { rosto: 'fala', texto: 'Ahora el secreto de los campeones: el Bot. Lanza las Poké Balls por ti.' },
    ],
    explorar: ({ capturado }) => [
      { rosto: 'surpresa', texto: `¡${capturado} ya es tuyo! El Bot sigue capturando solo.` },
      { rosto: 'fala', texto: 'Mientras ellos luchan, el mapa es tuyo. ¡Da una vuelta!' },
    ],
    cacar: () => [
      { rosto: 'sorriso', texto: '¡Eso es! Cada captura vale oro o un lugar en tu equipo.' },
      { rosto: 'fala', texto: 'Aprovecha: ¡captura todo lo que puedas!' },
    ],
    comprar: () => [
      { rosto: 'pensa', texto: '¡Vaya, se acabaron las Poké Balls! Y quedan pocas Potions.' },
      { rosto: 'fala', texto: 'No pasa nada: la Tienda se abre desde cualquier lugar. Compra 10 de cada.' },
    ],
    rival: ({ rival }) => [
      { rosto: 'sorriso', texto: '¡Mochila llena! Ahora nada puede salir ma...' },
      { rosto: 'surpresa', texto: `¡Cuidado! ¡Un ${rival} mucho más fuerte entró en la ruta!` },
    ],
    voltar: ({ poke }) => [
      { rosto: 'pensa', texto: `${poke} se debilitó. Le pasa a todo entrenador, y no se pierde nada.` },
      { rosto: 'fala', texto: 'En el Hospital la cura es gratis, siempre que la necesites.' },
    ],
    metas: ({ poke }) => [
      { rosto: 'surpresa', texto: `¡${poke} está como nuevo! Un día vencerán a ese rival.` },
      { rosto: 'sorriso', texto: 'Ya sabes lo esencial. ¡Mira lo que viene ahora!' },
    ],
    cadastro: () => [
      { rosto: 'fala', texto: 'Falta una cosa: registrarte, para que nada de esto se pierda.' },
    ],
  },
  tarefas: {
    andar: 'Toca el suelo, o usa WASD, para caminar hasta el Profesor',
    'abrir-hunt': 'Abre Hunt y entra en la Ruta 46',
    'primeira-vitoria': 'Tu POKE lucha solo. ¡Mira la primera victoria!',
    'ligar-bot': 'Abre el Bot y activa el Auto-Catch',
    'primeira-captura': 'Espera la próxima victoria: el Bot lanzará la Poké Ball',
    explorar: 'Toca el mapa, o usa WASD, para caminar por la ruta',
    cacar: 'Captura hasta que se acaben las Poké Balls',
    comprar: 'Compra 10 Poké Balls y 10 Potions en la Tienda',
    rival: '¡Aguanta!',
    voltar: 'Toca Hospital para volver',
    enfermeira: 'Toca a la enfermera para curar a tu POKE',
    livre: 'Sigue cazando y guarda tu progreso cuando quieras',
  },
  andarNoToque: 'Toca el suelo para caminar hasta el Profesor',
  voltarParaHunt: 'Vuelve a la Ruta 46: abre Hunt y toca Entrar',
  contadorDeBolas: (n) => `Poké Balls: ${n}`,

  kit: { titulo: 'Kit de entrenador', subtitulo: 'Todo para tu primera cacería', ouro: 'Oro', pegar: 'Tomar todo' },
  captura: { titulo: '¡Capturado!', frase: (poke) => `${poke} se unió a tu colección`, continuar: '¡Genial!' },
  metas: {
    titulo: 'Tu aventura', subtitulo: 'Lo que te espera justo después de esto',
    itens: [
      { titulo: 'Primera evolución', texto: 'Con el impulso de novato, tu compañero evoluciona en las primeras cacerías.' },
      { titulo: 'El primer Lord', texto: 'El jefe de cada región. Vencer a uno abre nuevas etapas y el Mercado.' },
      { titulo: 'Cofre offline', texto: 'Tu equipo junta oro y EXP incluso con el juego cerrado.' },
      { titulo: 'Gimnasios y el Campeón', texto: 'Medallas, rarezas, shinies y duelos contra otros entrenadores.' },
    ],
    continuar: '¡Lo quiero!',
  },
  cadastro: {
    titulo: 'Guarda tu aventura', subtitulo: 'Es gratis y tarda menos de un minuto.', levando: 'Va contigo',
    poke: (nome, nivel) => `${nome} Lv ${nivel}`,
    capturas: (n) => (n === 1 ? '1 POKE capturado' : `${n} POKEs capturados`),
    treinador: (nivel) => `Entrenador Lv ${nivel}`,
    presente: 'Regalo de bienvenida', presenteItens: '500 Poké Balls, 500 Potions y 50 Revives',
    nome: 'Nombre de entrenador', nomeDica: 'De 3 a 16 letras, números o _', email: 'Correo', senha: 'Contraseña',
    senhaDica: '8 o más, con letras y números', mostrar: 'Mostrar contraseña', ocultar: 'Ocultar contraseña',
    enviar: 'Guardar y continuar', enviando: 'Creando tu cuenta...', salvando: 'Guardando tu progreso...',
    agoraNao: 'Ahora no', falhou: 'Tu cuenta se creó, pero el progreso aún no se guardó.',
    tentarDeNovo: 'Reintentar', seguir: 'Entrar de todos modos',
  },
  boasVindas: (nome) => [
    { rosto: 'sorriso', texto: `¡Listo, ${nome}! Todo guardado, y tu regalo ya está en la Mochila.` },
    { rosto: 'fala', texto: 'Sigue la Aventura del Novato, justo encima de los botones. Cada meta da un premio.' },
    { rosto: 'surpresa', texto: 'Y tu impulso de EXP está activo. ¡De vuelta a la cacería!' },
  ],
}
