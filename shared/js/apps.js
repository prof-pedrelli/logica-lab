/* Logica Lab – registro delle app.
   Per aggiungere un'app al set: aggiungi una voce qui sotto.
   L'hub (index.html) e l'header condiviso leggono da questo elenco. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.apps = [
  {
    id: 'star-battle-errori',
    title: 'Star Battle: trova gli errori',
    description: 'Osserva uno schema Star Battle già completo e individua le stelle che violano le regole.',
    icon: '⭐',
    path: 'apps/star-battle-errori/',
    status: 'ready'
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    description: 'In arrivo.',
    icon: '🔢',
    path: 'apps/sudoku/',
    status: 'soon'
  }
];
