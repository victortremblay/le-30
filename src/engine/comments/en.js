// Comments — neutral English. Teasing, never mean.
import {
  enoughPunish, punishRate, enoughTurns, exactRate, overRate, theoryHit, theoryExact, hasP, selfOut,
} from './common.js';

export default [
  // --- Turn start
  { id: 'ts.go', moment: 'turnStart', when: () => true,
    text: (c) => `Your turn, ${c.thrower.name}. Shake those dice like you mean it!` },
  { id: 'ts.new', moment: 'turnStart', when: (c) => c.thrower.stats.turns === 0,
    text: (c) => `${c.thrower.name}'s first recorded turn. Welcome to the table!` },
  { id: 'ts.best', moment: 'turnStart', when: (c) => c.thrower.stats.bestTotal !== null,
    text: (c) => `${c.thrower.name}'s personal best: ${c.thrower.stats.bestTotal}. Time to beat it!` },
  { id: 'ts.avg', moment: 'turnStart', when: (c) => enoughTurns(c.thrower.stats),
    text: (c, h) => `On average, ${c.thrower.name} rolls ${h.num(c.thrower.stats.avgTotal, 1)}. No pressure, but we're watching.` },
  { id: 'ts.over', moment: 'turnStart', when: (c) => enoughTurns(c.thrower.stats) && c.thrower.stats.over30 > 0,
    text: (c, h) => `${c.thrower.name} goes over 30 in ${h.pct(overRate(c.thrower.stats))} of turns. Everyone else, brace yourselves.` },
  { id: 'ts.sniper', moment: 'turnStart', when: (c) => c.thrower.stats.exact30 >= 2,
    text: (c) => `${c.thrower.name} has hit exactly 30 ${c.thrower.stats.exact30} times. A true sharpshooter.` },

  // --- After a roll
  { id: 'r.good', moment: 'rolling', when: (c) => hasP(c) && c.pReach >= 0.8 && c.pReach <= 0.995 && c.remaining > 0,
    text: (c, h) => `${c.total} with ${c.remaining} ${h.plural(c.remaining, 'die', 'dice')} to go: looking good for ${c.thrower.name}.` },
  { id: 'r.mid', moment: 'rolling', when: (c) => hasP(c) && c.pReach >= 0.25 && c.pReach < 0.8,
    text: (c, h) => `${h.pct(c.pReach)} chance of reaching 30. Not won, not lost.` },
  { id: 'r.sure', moment: 'rolling', when: (c) => hasP(c) && c.pReach > 0.995 && c.remaining > 0,
    text: () => `30 is in the bag. The only question is how far over it goes…` },
  { id: 'r.last', moment: 'rolling', when: (c) => c.remaining === 1,
    text: () => `One last die. Everybody hold your breath.` },
  { id: 'r.many', moment: 'rolling', when: (c) => c.remaining >= 4,
    text: (c) => `Still ${c.remaining} dice to go. Plenty of time for a snack.` },

  // --- Looking bad
  { id: 'b.ouch', moment: 'badShape', when: (c) => hasP(c) && c.pReach >= 0.005 && c.pReach < 0.25,
    text: (c, h) => `Ouch. ${h.pct(c.pReach)} chance of reaching 30… this is not going well for ${c.thrower.name}.` },
  { id: 'b.impossible', moment: 'badShape', when: (c) => hasP(c) && c.pReach === 0,
    text: (c) => `Reaching 30 is now mathematically impossible. ${c.thrower.name}, damage control!` },
  { id: 'b.grim', moment: 'badShape', when: (c) => hasP(c) && c.pReach < 0.25,
    text: (c) => `Things are looking a little grim, ${c.thrower.name}.` },
  { id: 'b.avg', moment: 'badShape', when: (c) => hasP(c) && c.pReach < 0.25 && enoughTurns(c.thrower.stats),
    text: (c, h) => `Don't panic: on average, ${c.thrower.name} ends at ${h.num(c.thrower.stats.avgTotal, 1)}. Oh. OK, maybe panic a little.` },

  // --- Exactly 30
  { id: 'e.clean', moment: 'exact30', when: () => true,
    text: (c) => `Exactly 30! ${c.thrower.name} walks away without a scratch. Clean, clean, clean.` },
  { id: 'e.count', moment: 'exact30', when: (c) => c.thrower.stats.exact30 >= 1,
    text: (c) => `Another perfect 30 for ${c.thrower.name}! That makes ${c.thrower.stats.exact30 + 1}. Suspicious…` },
  { id: 'e.rare', moment: 'exact30', when: (c) => enoughTurns(c.thrower.stats) && exactRate(c.thrower.stats) < 0.15,
    text: (c, h) => `Exactly 30! That only happens to ${c.thrower.name} ${h.pct(exactRate(c.thrower.stats))} of the time. Take a picture.` },
  { id: 'e.theory', moment: 'exact30', when: () => true,
    text: (c, h) => `Exactly 30! Even with perfect play, that only happens about ${h.pct(theoryExact())} of the time.` },

  // --- Punishment starts
  { id: 'p.success', moment: 'punishStart', when: (c) => enoughPunish(c.thrower.stats),
    text: (c, h) => `${h.pct(punishRate(c.thrower.stats))} of the time, ${c.thrower.name} managed to make someone lose points!` },
  { id: 'p.inverse', moment: 'punishStart', when: (c) => c.victim && enoughPunish(c.thrower.stats) && punishRate(c.thrower.stats) < 0.5,
    text: (c, h) => `${h.pct(1 - punishRate(c.thrower.stats))} of the time, ${c.thrower.name}'s punishment misses… ${c.victim.name} can breathe.` },
  { id: 'p.theory', moment: 'punishStart', when: (c) => enoughPunish(c.thrower.stats),
    text: (c, h) => `In theory, at least one ${c.face} shows up on 6 dice ${h.pct(theoryHit())} of the time. For ${c.thrower.name}, it's ${h.pct(punishRate(c.thrower.stats))}.` },
  { id: 'p.victim', moment: 'punishStart', when: (c) => c.victim && c.victim.stats.damageTaken > 0,
    text: (c, h) => `${c.victim.name} has already taken ${c.victim.stats.damageTaken} punishment ${h.plural(c.victim.stats.damageTaken, 'point', 'points')}. You get used to it.` },
  { id: 'p.aim', moment: 'punishStart', when: (c) => !!c.victim,
    text: (c) => `${c.thrower.name} is hunting for ${c.face}s. ${c.victim.name}, fingers crossed!` },
  { id: 'p.hunt', moment: 'punishStart', when: () => true,
    text: (c) => `The ${c.face} hunt is on! Every ${c.face} is worth ${c.face} punishment points.` },
  { id: 'p.fresh', moment: 'punishStart', when: (c) => !enoughPunish(c.thrower.stats),
    text: (c) => `Not enough punishments yet to judge ${c.thrower.name}. Clean slate!` },
  { id: 'p.odds', moment: 'punishStart', when: () => true,
    text: () => `In theory, at least one target die shows up 2 times out of 3. No pressure.` },

  // --- Taking all 6 back
  { id: 'rp.again', moment: 'punishReprise', when: () => true,
    text: (c) => `All ${c.face}s! ${c.thrower.name} picks up all 6 dice and keeps going. Ouch.` },
  { id: 'rp.victim', moment: 'punishReprise', when: (c) => !!c.victim,
    text: (c) => `Back to 6 dice. ${c.victim.name}, this is really not your night.` },
  { id: 'rp.ambulance', moment: 'punishReprise', when: () => true,
    text: () => `It keeps going! Can someone call an ambulance?` },

  // --- Punishment ends
  { id: 'pe.zero', moment: 'punishEnd', when: (c) => c.damage === 0,
    text: (c) => `Nothing at all! ${c.thrower.name} comes back empty-handed.${c.victim ? ` ${c.victim.name} got lucky.` : ''}` },
  { id: 'pe.ouch', moment: 'punishEnd', when: (c) => c.damage >= 15,
    text: (c) => `${c.damage} punishment points. Ouch. That's going to leave a mark.` },
  { id: 'pe.record', moment: 'punishEnd', when: (c) => c.thrower.stats.biggestHit > 0 && c.damage > c.thrower.stats.biggestHit,
    text: (c) => `New record for ${c.thrower.name}: ${c.damage} points! The old one was ${c.thrower.stats.biggestHit}.` },
  { id: 'pe.express', moment: 'punishEnd', when: (c) => c.damage > 0,
    text: (c, h) => `${c.damage} ${h.plural(c.damage, 'point', 'points')} delivered. Express shipping!` },
  { id: 'pe.small', moment: 'punishEnd', when: (c) => c.damage > 0 && c.damage < 6,
    text: (c) => `${c.damage} little ${c.damage === 1 ? 'point' : 'points'}. Better than nothing, I guess.` },

  // --- Elimination
  { id: 'el.bye', moment: 'elimination', when: (c) => !!c.victim && !selfOut(c),
    text: (c) => `Bye bye, ${c.victim.name}! You're on snack duty now.` },
  { id: 'el.self', moment: 'elimination', when: (c) => selfOut(c),
    text: (c) => `${c.thrower.name} just knocked themselves out. Nothing to be proud of.` },
  { id: 'el.rip', moment: 'elimination', when: (c) => !!c.victim,
    text: (c) => `Rest in peace, ${c.victim.name}. Your points will not be forgotten.` },
  { id: 'el.couch', moment: 'elimination', when: (c) => !!c.victim,
    text: (c) => `${c.victim.name} joins the couch of the eliminated. There's room, don't worry.` },
  { id: 'el.killer', moment: 'elimination', when: (c) => !!c.victim && !selfOut(c) && c.thrower.stats.eliminationsCaused >= 3,
    text: (c) => `${c.thrower.name} has now knocked out ${c.thrower.stats.eliminationsCaused} players. Keep your distance.` },
];
