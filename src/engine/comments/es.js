// Comentarios — español neutro. Bromistas, nunca crueles.
import {
  enoughPunish, punishRate, enoughTurns, exactRate, overRate, theoryHit, theoryExact, hasP, selfOut,
} from './common.js';

export default [
  // --- Inicio del turno
  { id: 'ts.go', moment: 'turnStart', when: () => true,
    text: (c) => `Te toca, ${c.thrower.name}. ¡Agita esos dados con ganas!` },
  { id: 'ts.new', moment: 'turnStart', when: (c) => c.thrower.stats.turns === 0,
    text: (c) => `Primer turno registrado de ${c.thrower.name}. ¡Que empiece la diversión!` },
  { id: 'ts.best', moment: 'turnStart', when: (c) => c.thrower.stats.bestTotal !== null,
    text: (c) => `Récord personal de ${c.thrower.name}: ${c.thrower.stats.bestTotal}. ¡Hora de superarlo!` },
  { id: 'ts.avg', moment: 'turnStart', when: (c) => enoughTurns(c.thrower.stats),
    text: (c, h) => `En promedio, ${c.thrower.name} saca ${h.num(c.thrower.stats.avgTotal, 1)}. Sin presión, pero te estamos mirando.` },
  { id: 'ts.over', moment: 'turnStart', when: (c) => enoughTurns(c.thrower.stats) && c.thrower.stats.over30 > 0,
    text: (c, h) => `${c.thrower.name} pasa de 30 en el ${h.pct(overRate(c.thrower.stats))} de sus turnos. Los demás, agárrense.` },
  { id: 'ts.sniper', moment: 'turnStart', when: (c) => c.thrower.stats.exact30 >= 2,
    text: (c) => `${c.thrower.name} ya hizo 30 exacto ${c.thrower.stats.exact30} veces. Puntería de francotirador.` },

  // --- Después de un lanzamiento
  { id: 'r.good', moment: 'rolling', when: (c) => hasP(c) && c.pReach >= 0.8 && c.pReach <= 0.995 && c.remaining > 0,
    text: (c, h) => `${c.total} con ${c.remaining} ${h.plural(c.remaining, 'dado', 'dados')} por lanzar: pinta bien para ${c.thrower.name}.` },
  { id: 'r.mid', moment: 'rolling', when: (c) => hasP(c) && c.pReach >= 0.25 && c.pReach < 0.8,
    text: (c, h) => `${h.pct(c.pReach)} de probabilidad de llegar a 30. Ni ganado ni perdido.` },
  { id: 'r.sure', moment: 'rolling', when: (c) => hasP(c) && c.pReach > 0.995 && c.remaining > 0,
    text: () => `El 30 ya está asegurado. Falta ver por cuánto se pasa…` },
  { id: 'r.last', moment: 'rolling', when: (c) => c.remaining === 1,
    text: () => `Un último dado. Todos contienen la respiración.` },
  { id: 'r.many', moment: 'rolling', when: (c) => c.remaining >= 4,
    text: (c) => `Quedan ${c.remaining} dados. Hay tiempo para buscar algo de comer.` },

  // --- Se pone feo
  { id: 'b.ouch', moment: 'badShape', when: (c) => hasP(c) && c.pReach >= 0.005 && c.pReach < 0.25,
    text: (c, h) => `Uf. ${h.pct(c.pReach)} de probabilidad de llegar a 30… esto pinta mal para ${c.thrower.name}.` },
  { id: 'b.impossible', moment: 'badShape', when: (c) => hasP(c) && c.pReach === 0,
    text: (c) => `Llegar a 30 ya es matemáticamente imposible. ${c.thrower.name}, ¡a limitar los daños!` },
  { id: 'b.grim', moment: 'badShape', when: (c) => hasP(c) && c.pReach < 0.25,
    text: (c) => `La cosa se ve complicada, ${c.thrower.name}.` },
  { id: 'b.avg', moment: 'badShape', when: (c) => hasP(c) && c.pReach < 0.25 && enoughTurns(c.thrower.stats),
    text: (c, h) => `Tranquilidad: en promedio, ${c.thrower.name} termina en ${h.num(c.thrower.stats.avgTotal, 1)}. Ah. Bueno, un poco de pánico sí.` },

  // --- 30 exacto
  { id: 'e.clean', moment: 'exact30', when: () => true,
    text: (c) => `¡30 exacto! ${c.thrower.name} sale sin un rasguño. Limpio, limpio, limpio.` },
  { id: 'e.count', moment: 'exact30', when: (c) => c.thrower.stats.exact30 >= 1,
    text: (c) => `¡Otro 30 exacto para ${c.thrower.name}! Ya van ${c.thrower.stats.exact30 + 1}. Esto es sospechoso…` },
  { id: 'e.rare', moment: 'exact30', when: (c) => enoughTurns(c.thrower.stats) && exactRate(c.thrower.stats) < 0.15,
    text: (c, h) => `¡30 exacto! A ${c.thrower.name} le pasa solo el ${h.pct(exactRate(c.thrower.stats))} de las veces. Saquen una foto.` },
  { id: 'e.theory', moment: 'exact30', when: () => true,
    text: (c, h) => `¡30 exacto! Incluso jugando perfecto, eso pasa más o menos el ${h.pct(theoryExact())} de las veces.` },

  // --- Inicio del castigo
  { id: 'p.success', moment: 'punishStart', when: (c) => enoughPunish(c.thrower.stats),
    text: (c, h) => `El ${h.pct(punishRate(c.thrower.stats))} de las veces, ${c.thrower.name} logró hacer perder puntos.` },
  { id: 'p.inverse', moment: 'punishStart', when: (c) => c.victim && enoughPunish(c.thrower.stats) && punishRate(c.thrower.stats) < 0.5,
    text: (c, h) => `El ${h.pct(1 - punishRate(c.thrower.stats))} de las veces, el castigo de ${c.thrower.name} falla… ${c.victim.name} puede respirar.` },
  { id: 'p.theory', moment: 'punishStart', when: (c) => enoughPunish(c.thrower.stats),
    text: (c, h) => `En teoría, sale al menos un ${c.face} con 6 dados el ${h.pct(theoryHit())} de las veces. Para ${c.thrower.name}, es el ${h.pct(punishRate(c.thrower.stats))}.` },
  { id: 'p.victim', moment: 'punishStart', when: (c) => c.victim && c.victim.stats.damageTaken > 0,
    text: (c, h) => `${c.victim.name} ya recibió ${c.victim.stats.damageTaken} ${h.plural(c.victim.stats.damageTaken, 'punto', 'puntos')} de castigo. Uno se acostumbra.` },
  { id: 'p.aim', moment: 'punishStart', when: (c) => !!c.victim,
    text: (c) => `${c.thrower.name} va por los ${c.face}. ${c.victim.name}, ¡cruza los dedos!` },
  { id: 'p.hunt', moment: 'punishStart', when: () => true,
    text: (c) => `¡Empieza la cacería de ${c.face}! Cada ${c.face} vale ${c.face} puntos de castigo.` },
  { id: 'p.fresh', moment: 'punishStart', when: (c) => !enoughPunish(c.thrower.stats),
    text: (c) => `Todavía no hay suficientes castigos para juzgar a ${c.thrower.name}. ¡Borrón y cuenta nueva!` },
  { id: 'p.odds', moment: 'punishStart', when: () => true,
    text: () => `En teoría, sale al menos un dado buscado 2 de cada 3 veces. Sin presión.` },

  // --- Recupera los 6 dados
  { id: 'rp.again', moment: 'punishReprise', when: () => true,
    text: (c) => `¡Todos ${c.face}! ${c.thrower.name} recupera los 6 dados y sigue. Uf.` },
  { id: 'rp.victim', moment: 'punishReprise', when: (c) => !!c.victim,
    text: (c) => `Otra vez con los 6 dados. ${c.victim.name}, definitivamente no es tu noche.` },
  { id: 'rp.ambulance', moment: 'punishReprise', when: () => true,
    text: () => `¡Esto sigue! ¿Alguien puede llamar una ambulancia?` },

  // --- Fin del castigo
  { id: 'pe.zero', moment: 'punishEnd', when: (c) => c.damage === 0,
    text: (c) => `¡Nada de nada! ${c.thrower.name} vuelve con las manos vacías.${c.victim ? ` ${c.victim.name} se salvó por poco.` : ''}` },
  { id: 'pe.ouch', moment: 'punishEnd', when: (c) => c.damage >= 15,
    text: (c) => `${c.damage} puntos de castigo. Auch. Eso va a dejar marca.` },
  { id: 'pe.record', moment: 'punishEnd', when: (c) => c.thrower.stats.biggestHit > 0 && c.damage > c.thrower.stats.biggestHit,
    text: (c) => `¡Nuevo récord para ${c.thrower.name}: ${c.damage} puntos! El anterior era ${c.thrower.stats.biggestHit}.` },
  { id: 'pe.express', moment: 'punishEnd', when: (c) => c.damage > 0,
    text: (c, h) => `${c.damage} ${h.plural(c.damage, 'punto enviado', 'puntos enviados')}. ¡Entrega exprés!` },
  { id: 'pe.small', moment: 'punishEnd', when: (c) => c.damage > 0 && c.damage < 6,
    text: (c) => `${c.damage} ${c.damage === 1 ? 'puntito' : 'puntitos'}. Algo es algo.` },

  // --- Eliminación
  { id: 'el.bye', moment: 'elimination', when: (c) => !!c.victim && !selfOut(c),
    text: (c) => `¡Adiós, ${c.victim.name}! Ahora te encargas de los refrescos.` },
  { id: 'el.self', moment: 'elimination', when: (c) => selfOut(c),
    text: (c) => `${c.thrower.name} se acaba de sacar del juego solo. Nada de qué presumir.` },
  { id: 'el.rip', moment: 'elimination', when: (c) => !!c.victim,
    text: (c) => `Descansa en paz, ${c.victim.name}. Tus puntos no serán olvidados.` },
  { id: 'el.couch', moment: 'elimination', when: (c) => !!c.victim,
    text: (c) => `${c.victim.name} se une al sillón de los eliminados. Hay lugar para todos.` },
  { id: 'el.killer', moment: 'elimination', when: (c) => !!c.victim && !selfOut(c) && c.thrower.stats.eliminationsCaused >= 3,
    text: (c) => `${c.thrower.name} ya sacó a ${c.thrower.stats.eliminationsCaused} jugadores. Mejor guardar distancia.` },
];
