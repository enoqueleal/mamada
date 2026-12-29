// Novidades de cada versão, da mais nova para a mais antiga. A primeira é sempre a VERSION de sw.js
// (o teste tests/unit/releases.test.mjs confere). Frases curtas, para quem usa o app, sem nomes internos,
// em português (pt) e em inglês (en).
// minor: true = só ajustes pequenos; aparece no histórico, mas não abre a folha sozinha.
// Nunca renomeie nem apague uma versão já publicada: quem a viu por último teria a folha aberta com notas antigas.
export const RELEASES=[
  {version:'mamadas-v2-23',date:'2026-12-29',minor:true,items:{
    pt:['Novidades não abre mais sozinha com notas antigas.'],
    en:['What\'s new no longer opens by itself with old notes.']}},
  {version:'mamadas-v2-22',date:'2026-12-29',minor:true,items:{
    pt:['Ajuste nas estatísticas de uso, que continuam sem nenhum dado pessoal.'],
    en:['A small change to usage statistics, which still contain no personal data.']}},
  {version:'mamadas-v2-21',date:'2026-12-29',minor:true,items:{
    pt:['Correção nas estatísticas de uso.'],
    en:['A fix to usage statistics.']}},
  {version:'mamadas-v2-20',date:'2026-12-29',minor:true,items:{
    pt:['Ajuste nas estatísticas de uso.'],
    en:['A change to usage statistics.']}},
  {version:'mamadas-v2-19',date:'2026-12-11',items:{
    pt:['O app agora também funciona em inglês. Para trocar o idioma, abra Ajustes → Idioma.',
      'Em Ajustes → Unidades, dá para usar onças, libras e polegadas no lugar de ml, kg e cm.'],
    en:['Baby Evolution is now available in English. To change the language, open Settings → Language.',
      'In Settings → Units, you can use ounces, pounds and inches instead of ml, kg and cm.']}},
  {version:'mamadas-v2-18',date:'2026-12-10',items:{
    pt:['Curvas da OMS no Crescimento: veja o peso, o comprimento e o perímetro da cabeça do bebê sobre as curvas de meninas ou meninos, com o percentil de cada medida.',
      'A lista de medidas do Crescimento agora aparece logo ao abrir.',
      'Novidades no menu: depois de cada atualização, o app conta o que mudou.'],
    en:['WHO growth charts in Growth: see your baby\'s weight, length and head circumference on the charts for girls or boys, with the percentile of each measurement.',
      'The list of measurements in Growth now shows up as soon as you open it.',
      'What\'s new in the menu: after each update, the app tells you what changed.']}},
  {version:'mamadas-v2-17',date:'2026-12-10',minor:true,items:{
    pt:['Os tipos de mensagem em "Enviar opinião" ficaram em duas linhas, mais fáceis de ler.'],
    en:['The message types in "Send feedback" now sit on two rows, easier to read.']}},
  {version:'mamadas-v2-16',date:'2026-12-10',items:{
    pt:['Enviar opinião, no menu: conte um elogio, um problema ou uma ideia.',
      'De vez em quando, depois de salvar uma mamada, o app pergunta como está sendo usá-lo. Dá para desligar em Ajustes.'],
    en:['Send feedback, in the menu: share praise, a problem or an idea.',
      'Now and then, after you save a feed, the app asks how it\'s working for you. You can turn this off in Settings.']}},
  {version:'mamadas-v2-15',date:'2026-12-09',minor:true,items:{
    pt:['Novo e-mail de contato na página de privacidade: contato@babyevolution.app.'],
    en:['New contact email on the privacy page: contato@babyevolution.app.']}},
  {version:'mamadas-v2-14',date:'2026-12-09',items:{
    pt:['O app tem um endereço novo: web.babyevolution.app.'],
    en:['The app has a new address: web.babyevolution.app.']}},
  {version:'mamadas-v2-13',date:'2026-12-09',items:{
    pt:['O Diário de Mamadas agora se chama Baby Evolution.'],
    en:['The app is now called Baby Evolution.']}},
  {version:'mamadas-v2-12',date:'2026-12-09',minor:true,items:{
    pt:['Ao tocar num dia do gráfico, a lista mostra as mamadas daquele dia.'],
    en:['When you tap a day on the chart, the list shows that day\'s feeds.']}},
  {version:'mamadas-v2-11',date:'2026-12-09',items:{
    pt:['Toque num dia do gráfico de 7 dias para ver o resumo daquele dia.'],
    en:['Tap a day on the 7-day chart to see that day\'s summary.']}},
  {version:'mamadas-v2-10',date:'2026-12-09',items:{
    pt:['Crescimento, no menu: registre o peso, o comprimento e o perímetro da cabeça do bebê.'],
    en:['Growth, in the menu: log your baby\'s weight, length and head circumference.']}},
];
