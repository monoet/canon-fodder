# Before Canon Fodder: the Obsidian Claw experiments

Canon Fodder grew out of Obsidian Claw, a private working vault for an indie RPG. Most of the original writing runs used early MiniMax models. I built most of the recurring agent loops and the tooling around them with Claude and Codex. Those were the tools I used to build and run the original system; Canon Fodder does not require any of them.

These three artifacts explain what survived the rewrite and what stayed in the private project. The examples below are reconstructed with fictional data. No original lore, vault screenshots, or logs are included.

![Three artifacts from the Obsidian Claw stage: scheduling by shift, a searchable index of 271 content records, and a human decision before canon](history.svg)

## 1. A shift had a job

A weekly action matrix assigned agents different work at dawn, midday, dusk, and night. Geography could take the lead when a route needed defining; quest design could pick up the consequences next. Status work had its own slots, so a check-in didn't need to produce another lore proposal.

I also built a local **Matrix Control** prototype. It let me review a schedule diff and validate a slot against the action registry before saving the YAML and regenerating the Markdown view. The UI stayed on a historical branch. In Canon Fodder the same scheduling idea lives in the [action matrix](MATRIX.md) and runs through the CLI.

**The lesson:** a clock tick is not evidence that an agent did useful work. Early scheduling handlers could report a run without calling a model. Canon Fodder makes a pending assignment explicit and records a reply separately.

## 2. A vault became a place to look for ideas again

The original **Content Quarry** indexed **271 records**: 106 characters, 84 bestiary entries, 22 items, 6 equipment entries, 23 dialogue records, 12 quests, and 18 locations. It organized records by domain and kept region as a tag. It also tracked source, authority, and editorial promise separately. An idea could be worth revisiting without being true in the world.

For example, a draft creature with a strong encounter hook could turn up beside a geography note for the same region without either being upgraded to canon. The Quarry was a discovery tool, not an import list. Its counts describe one historical export, not model output, shipped game content, or a feature bundled with Canon Fodder.

## 3. One claim could become canon without taking the whole pitch with it

The original vault kept proposals, inferences, and approved canon separate. Canon Fodder preserves that boundary and makes it easy to try with a fresh example:

| Layer | Example |
| --- | --- |
| Proposal | Put a ferry's mail slot below the high-water line. |
| Inference | At high tide, the landing is covered; readers have to wait. |
| Canon | The author approves only the tide rule. The postmaster and quest remain open. |

A reviewer can test feasibility or flag a continuity problem. The author still decides. In Canon Fodder a change to the evidence reopens review, so an older approval cannot silently bless a different claim.

[Try the offline demo](../README.md#try-a-shift) for the full seed-to-decision example, or [walk through a decision](WALKTHROUGH.md) at your own pace.
