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
    id: 'star-battle-ultime-stelle',
    title: 'Star Battle: le ultime stelle',
    description: 'Lo schema è quasi finito: trova dove vanno le ultime 1, 2 o 3 stelle.',
    icon: '🌟',
    path: 'apps/star-battle-ultime-stelle/',
    status: 'ready'
  },
  {
    id: 'hashi-errori',
    title: 'Hashi: trova gli errori',
    description: 'Osserva uno schema Hashi già disegnato, con un solo ponte tra le isole, e individua cosa non rispetta le regole.',
    icon: '🌉',
    path: 'apps/hashi-errori/',
    status: 'ready'
  },
  {
    id: 'hashi-errori-2-ponti',
    title: 'Hashi (2 ponti): trova gli errori',
    description: 'Come l\'altro Hashi, ma tra due isole ci può essere anche un ponte doppio: individua cosa non rispetta le regole.',
    icon: '🏝️',
    path: 'apps/hashi-errori-2-ponti/',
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
