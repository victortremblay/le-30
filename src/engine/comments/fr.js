// Commentaires — français québécois. Taquin, jamais méchant.
import {
  enoughPunish, punishRate, enoughTurns, exactRate, overRate, theoryHit, theoryExact, hasP, selfOut,
} from './common.js';

export default [
  // --- Début du tour
  { id: 'ts.go', moment: 'turnStart', when: () => true,
    text: (c) => `À toi, ${c.thrower.name}. Brasse-moi ça comme du monde !` },
  { id: 'ts.new', moment: 'turnStart', when: (c) => c.thrower.stats.turns === 0,
    text: (c) => `Premier tour de ${c.thrower.name} dans les statistiques. Bienvenue dans la gang !` },
  { id: 'ts.best', moment: 'turnStart', when: (c) => c.thrower.stats.bestTotal !== null,
    text: (c) => `Record personnel de ${c.thrower.name} : ${c.thrower.stats.bestTotal}. C'est le temps de le battre !` },
  { id: 'ts.avg', moment: 'turnStart', when: (c) => enoughTurns(c.thrower.stats),
    text: (c, h) => `En moyenne, ${c.thrower.name} fait ${h.num(c.thrower.stats.avgTotal, 1)}. Pas de pression, mais on te regarde.` },
  { id: 'ts.over', moment: 'turnStart', when: (c) => enoughTurns(c.thrower.stats) && c.thrower.stats.over30 > 0,
    text: (c, h) => `${c.thrower.name} dépasse 30 dans ${h.pct(overRate(c.thrower.stats))} de ses tours. Les autres, attachez vos tuques.` },
  { id: 'ts.sniper', moment: 'turnStart', when: (c) => c.thrower.stats.exact30 >= 2,
    text: (c) => `${c.thrower.name} a déjà fait ${c.thrower.stats.exact30} fois 30 pile. Un vrai tireur d'élite.` },

  // --- Après un lancer
  { id: 'r.good', moment: 'rolling', when: (c) => hasP(c) && c.pReach >= 0.8 && c.pReach <= 0.995 && c.remaining > 0,
    text: (c, h) => `${c.total} avec ${c.remaining} ${h.plural(c.remaining, 'dé', 'dés')} à lancer : ça sent bon pour ${c.thrower.name}.` },
  { id: 'r.mid', moment: 'rolling', when: (c) => hasP(c) && c.pReach >= 0.25 && c.pReach < 0.8,
    text: (c, h) => `${h.pct(c.pReach)} de chances d'atteindre 30. C'est pas gagné, mais c'est pas perdu.` },
  { id: 'r.sure', moment: 'rolling', when: (c) => hasP(c) && c.pReach > 0.995 && c.remaining > 0,
    text: () => `30 est dans la poche. Reste à voir de combien ça va déborder…` },
  { id: 'r.last', moment: 'rolling', when: (c) => c.remaining === 1,
    text: () => `Un dernier dé. Tout le monde retient son souffle.` },
  { id: 'r.many', moment: 'rolling', when: (c) => c.remaining >= 4,
    text: (c) => `Encore ${c.remaining} dés. On a le temps d'aller se chercher une liqueur.` },

  // --- Ça s'annonce mal
  { id: 'b.ayoye', moment: 'badShape', when: (c) => hasP(c) && c.pReach >= 0.005 && c.pReach < 0.25,
    text: (c, h) => `Ayoye. ${h.pct(c.pReach)} de chances d'atteindre 30… ça s'annonce mal pour ${c.thrower.name}.` },
  { id: 'b.impossible', moment: 'badShape', when: (c) => hasP(c) && c.pReach === 0,
    text: (c) => `30, c'est mathématiquement impossible. ${c.thrower.name}, limite les dégâts !` },
  { id: 'b.paschaud', moment: 'badShape', when: (c) => hasP(c) && c.pReach < 0.25,
    text: (c) => `C'est pas chaud, chaud, ton affaire, ${c.thrower.name}.` },
  { id: 'b.avg', moment: 'badShape', when: (c) => hasP(c) && c.pReach < 0.25 && enoughTurns(c.thrower.stats),
    text: (c, h) => `Pas de panique : en moyenne, ${c.thrower.name} finit à ${h.num(c.thrower.stats.avgTotal, 1)}. Ah. C'est ça, la panique.` },

  // --- 30 pile
  { id: 'e.clean', moment: 'exact30', when: () => true,
    text: (c) => `30 pile ! ${c.thrower.name} s'en sort sans une égratignure. Propre, propre, propre.` },
  { id: 'e.count', moment: 'exact30', when: (c) => c.thrower.stats.exact30 >= 1,
    text: (c) => `Encore un 30 pile pour ${c.thrower.name} ! Ça fait ${c.thrower.stats.exact30 + 1}. On commence à se poser des questions…` },
  { id: 'e.rare', moment: 'exact30', when: (c) => enoughTurns(c.thrower.stats) && exactRate(c.thrower.stats) < 0.15,
    text: (c, h) => `30 pile ! Ça arrive à ${c.thrower.name} seulement ${h.pct(exactRate(c.thrower.stats))} du temps. Prends une photo.` },
  { id: 'e.theory', moment: 'exact30', when: () => true,
    text: (c, h) => `30 pile ! Même en jouant parfaitement, on réussit ça environ ${h.pct(theoryExact())} du temps.` },

  // --- Début de la punition
  { id: 'p.success', moment: 'punishStart', when: (c) => enoughPunish(c.thrower.stats),
    text: (c, h) => `${h.pct(punishRate(c.thrower.stats))} du temps, ${c.thrower.name} a réussi à faire perdre des points !` },
  { id: 'p.inverse', moment: 'punishStart', when: (c) => c.victim && enoughPunish(c.thrower.stats) && punishRate(c.thrower.stats) < 0.5,
    text: (c, h) => `${h.pct(1 - punishRate(c.thrower.stats))} du temps, ${c.thrower.name} rate sa punition… ${c.victim.name} peut respirer.` },
  { id: 'p.theory', moment: 'punishStart', when: (c) => enoughPunish(c.thrower.stats),
    text: (c, h) => `En théorie, on sort au moins un ${c.face} avec 6 dés ${h.pct(theoryHit())} du temps. Pour ${c.thrower.name}, c'est ${h.pct(punishRate(c.thrower.stats))}.` },
  { id: 'p.victim', moment: 'punishStart', when: (c) => c.victim && c.victim.stats.damageTaken > 0,
    text: (c, h) => `${c.victim.name} a déjà encaissé ${c.victim.stats.damageTaken} ${h.plural(c.victim.stats.damageTaken, 'point', 'points')} de punition. L'habitude, ça se prend.` },
  { id: 'p.aim', moment: 'punishStart', when: (c) => !!c.victim,
    text: (c) => `${c.thrower.name} vise des ${c.face}. ${c.victim.name}, croise les doigts !` },
  { id: 'p.hunt', moment: 'punishStart', when: () => true,
    text: (c) => `La chasse aux ${c.face} est ouverte ! Chaque ${c.face} vaut ${c.face} points de punition.` },
  { id: 'p.fresh', moment: 'punishStart', when: (c) => !enoughPunish(c.thrower.stats),
    text: (c) => `Pas encore assez de punitions pour juger ${c.thrower.name}. On part à neuf !` },
  { id: 'p.odds', moment: 'punishStart', when: () => true,
    text: () => `En théorie, on sort au moins un dé visé 2 fois sur 3. Pas de pression.` },

  // --- Reprise des 6 dés
  { id: 'rp.ayoye', moment: 'punishReprise', when: () => true,
    text: (c) => `Tous des ${c.face} ! ${c.thrower.name} reprend les 6 dés et continue. Ayoye.` },
  { id: 'rp.victim', moment: 'punishReprise', when: (c) => !!c.victim,
    text: (c) => `On recommence avec les 6 dés. ${c.victim.name}, c'est vraiment pas ta soirée.` },
  { id: 'rp.ambulance', moment: 'punishReprise', when: () => true,
    text: () => `Ça continue ! Quelqu'un peut appeler une ambulance ?` },

  // --- Fin de la punition
  { id: 'pe.zero', moment: 'punishEnd', when: (c) => c.damage === 0,
    text: (c) => `Rien pantoute ! ${c.thrower.name} revient bredouille.${c.victim ? ` ${c.victim.name} l'a échappé belle.` : ''}` },
  { id: 'pe.ouch', moment: 'punishEnd', when: (c) => c.damage >= 15,
    text: (c) => `${c.damage} points de punition. Ouch. Ça va laisser des marques.` },
  { id: 'pe.record', moment: 'punishEnd', when: (c) => c.thrower.stats.biggestHit > 0 && c.damage > c.thrower.stats.biggestHit,
    text: (c) => `Nouveau record pour ${c.thrower.name} : ${c.damage} points ! L'ancien était ${c.thrower.stats.biggestHit}.` },
  { id: 'pe.express', moment: 'punishEnd', when: (c) => c.damage > 0,
    text: (c, h) => `${c.damage} ${h.plural(c.damage, 'point envoyé', 'points envoyés')}. Livraison express !` },
  { id: 'pe.small', moment: 'punishEnd', when: (c) => c.damage > 0 && c.damage < 6,
    text: (c) => `${c.damage} ${c.damage === 1 ? 'petit point' : 'petits points'}. C'est mieux que rien, j'imagine.` },

  // --- Élimination
  { id: 'el.bye', moment: 'elimination', when: (c) => !!c.victim && !selfOut(c),
    text: (c) => `Bye bye ${c.victim.name} ! Tu peux aller chercher les chips.` },
  { id: 'el.self', moment: 'elimination', when: (c) => selfOut(c),
    text: (c) => `${c.thrower.name} vient de se sortir du jeu tout seul. Y'a pas de quoi être fier.` },
  { id: 'el.rip', moment: 'elimination', when: (c) => !!c.victim,
    text: (c) => `Repose en paix, ${c.victim.name}. Tes points ne seront pas oubliés.` },
  { id: 'el.couch', moment: 'elimination', when: (c) => !!c.victim,
    text: (c) => `${c.victim.name} rejoint le divan des sortis. Y'a de la place, inquiète-toi pas.` },
  { id: 'el.killer', moment: 'elimination', when: (c) => !!c.victim && !selfOut(c) && c.thrower.stats.eliminationsCaused >= 3,
    text: (c) => `${c.thrower.name} a maintenant sorti ${c.thrower.stats.eliminationsCaused} joueurs en carrière. On garde nos distances.` },
];
