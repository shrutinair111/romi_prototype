# Decisions worth explaining

**Tokens before screens.** The stylesheet had 33 font sizes, 27 spacing values and 16 radii. It now has 7, 7 and 4, in `src/tokens.css`. Tradeoff: a few elements moved by a pixel or two.

**Date options are radios.** The old table had three Lock buttons for the same dates. Now you choose an option and one button names it. Tradeoff: locking a second choice takes one more click, which is fair for a decision that affects everyone.

**The organizer sees tiers, never money.** Low, average or high comes from `priceTier()` in `src/data.js`. The "1 budget over" warning is gone, because in a group of five it points at someone. Romi ranks that package lower instead. Tradeoff: the organizer loses the specific reason.

**The private note is anonymous by default.** The preview the traveler sees and the heading the organizer reads come from one function, `concernText()`, so they cannot drift apart. Tradeoff: the organizer may have to follow up without knowing who wrote. In a small group, someone may still guess.

**Romi does not recommend an answer to a private note.** Ranking dates is arithmetic. Whether to leave someone behind is not. Both options have the same visual weight.

**An approval belongs to one offer.** It is stored with the exact package and dates it was given for. Change either and it no longer counts.

**States are previewed with `?state=`.** There is no backend to fail, so faking random errors would be dishonest. The parameter changes what a screen reads, never what is stored.

**Suggestions are a formula.** Dates are scored by who is free, who is a maybe, then cost. The interface says so, and says it runs on sample data.

**Budget categories set the total, not the other way round only.** Moving one category leaves the other three alone and changes the total. The range at the top still scales everything. The alternative was to keep the total fixed and shrink the others, but then bars you didn't touch would move. The math is in `src/budget.js`, and the parts always add up.

**Sending a private note ends the task.** The page changes to "Alex has your note", with Done, a way to update dates, and a way to take it back. Saying the dates don't work also changes that answer to "can't go", and taking the note back restores the old one.
