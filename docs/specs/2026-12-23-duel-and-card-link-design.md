# Duel mode and take-home card: design

Date: 23/12/2026. Adds to `2026-11-24-scout-combine-design.md`; the solo run does not change.

## Why

A solo aim test gives the queue nothing to cheer for. The duel is for the crowd: two fans, one button each, about a minute, and the score live on the second monitor. The card link lets a fan leave the booth with the scouting card on their phone.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| Two players at the same time, one key each, contesting the same robots | New rules and a new screen, but it is short, loud and easy to watch | **Chosen** |
| Two players taking turns at the solo run | No new rules, but over 4 minutes and the crowd waits | Rejected: the brief says under 3 minutes |
| Beat the recorded champion | Works alone, but there is no rival standing next to you | Rejected for now |

## Duel rules

Two seats: seat 0 is BLUE (key `A`), seat 1 is GOLD (key `L`). No tags, no typing, nothing personal.

1. **Join.** On the attract screen `A` or `L` opens the duel with that seat ready. When both are ready the match starts. 12 s without a second player: back to attract.
2. **Quick Draw, 5 rounds.** Wait for the green diamond (1-3 s, random). First valid press wins 1 point. A press before the signal, or under 100 ms after it, gives the point to the rival. No press for 2 s: no point.
3. **Steal, 30 s.** One robot at a time, same physics as Last Hit (`src/drills/lasthit.ts`: line at 30 hp, shot lands after 350 ms, allied drones in a steady rhythm). Whoever lands the shot under the line gets the point. An early shot takes 30 hp off, which can set up the rival, and then that seat reloads for 800 ms. If the drones finish the robot, nobody scores.
   - *Changed 23/12/2026:* one shot per player per robot; an early shot does no damage. Three kinds of robot, so the bar has to be read.
4. **Sudden death** if level: Quick Draw rounds until someone wins a point.
   - *Changed 23/12/2026:* at most five rounds, then the duel ends level. Two players hammering their keys could play for ever.
5. **Result.** Winner, score and win streak ("winner stays on"). After 1.5 s, pressing a key means ready; both ready starts a rematch. 15 s without both: back to attract, streak forgotten.
   - *Changed 23/12/2026:* keys count after 2.5 s, not 1.5: leftover presses started a rematch by accident.

Same-frame presses are settled by the order the browser delivered them. 15 s with no press from anyone during play: back to attract. Duels are not saved and don't enter the solo leaderboard.

## Second monitor

While a duel is live the board shows a big scoreline instead of the table (`LiveMsg` type `duel` in `src/live.ts`). If no duel message arrives for 60 s, the table comes back by itself.

## Take-home card

The scouting card shows a QR code. It opens `card.html` on the public site with the result in the part of the link after `#`, which browsers don't send to the server. The booth PC stays offline: the code is generated locally and the phone uses its own connection. The link holds only three letters and the numbers on the card. It is not signed, so it is a souvenir and not proof of a score.

## Changed after the test round of 23/12/2026

- One shot per robot and per seat, in Steal and in the solo Last Hit: an early shot does no damage and there is no reload. Mashing the key used to pay.
- Quick Draw: both early within 250 ms means no point for either. The result of a round stays 1.5 s.
- Rule cards last 4 s, the result guard is 2.5 s, and an idle duel shows a countdown for its last 7 s.
- On touch screens each player taps their own half. The card link is refused when scores and measurements don't match.

## Pass criteria (written before measuring)

- Duel bots, 400 matches per pairing: equal bots, each seat wins 45-55%; sharp beats average, and average beats casual, in more than 65%.
- Median match length from both ready to result: under 75 s.
- The solo balance table and all existing tests don't change.
- The QR decodes to the exact link from a screenshot of the card at 1280x720 and 1920x1080.
