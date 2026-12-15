# Canon Fodder

![Canon Fodder banner: a fishing hook above an obsidian shard and an open book](DOCS/canon-fodder.png)

*Eleven agents blarf about a line you sent your claw three nights ago. You fish out the good bit, tweak it, and now lukewarm soup is illegal on Thursdays.*

[Guía en español](DOCS/INICIO.md) · [Walk through a decision](DOCS/WALKTHROUGH.md) · [Run recurring shifts](DOCS/SHIFTS.md) · [Action matrix](DOCS/MATRIX.md) · [Project history](DOCS/HISTORY.md)

## A note from the creator

> [!IMPORTANT]
> **Canon Fodder is a tool for people who actually want to write their worlds. It is not a world generator.**
>
> You bring the ideas, challenge what comes back, develop the parts you find interesting, and decide what becomes canon. The agents can produce proposals while you are away, but they cannot make those creative decisions for you.

I built this while developing my own indie RPG. I wanted somewhere to throw an idea I was already fascinated by, let a few agents bounce it around, and occasionally come back to a detail or a question I hadn't thought of. A lot of what comes back is fodder. Sometimes there's something genuinely interesting in there. It's up to me to recognize it and do something with it.

The other half of the problem was much less exciting and arguably more important: **keeping my own lore organized.** When you've been developing a world for months, remembering what was actually established, what was merely suggested, and what has since changed becomes a job in itself. I wanted the things I had personally confirmed to reach the parts of the project that needed them, without having to explain the same piece of my world over and over.

That's why Canon Fodder has layers of proposals, inferences and author-approved canon; a room of specialists working on recurring shifts; and a review process that leaves the final word to you.

It's an interactive process. You keep feeding it, questioning it, correcting it and making decisions. You have to be immersed in the work. That's precisely what makes it useful to me, rather than an attempt to replace the work itself.

I'm sharing it because other developers, authors and tabletop worldbuilders might find that process useful too.

— Mono

## What actually happens?

Give the room something you've been thinking about:

> The ferry delivers tomorrow's letters at low tide.

**Meridian** puts the mail slot below the high-water line. **Briar** pictures a postmaster drying envelopes on a warm plate. **Spindle** asks what happens if a player withholds a warning until the river rises.

None of that is canon yet.

Maybe the tide rule interests you. Maybe the postmaster doesn't fit the setting. Maybe the quest idea needs another week of thought. You can take the rule, change it into something that feels right for your world, approve that statement and leave the other two ideas open.

The approved statement can then inform subsequent work. Each claim has its own review history, so a promising suggestion doesn't quietly turn into an established fact simply because an agent repeats it.

## What counts as true?

| Layer | What belongs there | Example |
| --- | --- | --- |
| **03 · Proposals** | Ideas, seeds and competing possibilities | Put the mail slot on the lower landing. |
| **02 · Inference** | A precise implication supported by a source | If the mail slot is on the lower landing, would readers have to wait for the tide to fall? |
| **01 · Canon** | The exact statement approved by the author after review | At high tide the river covers the mail slot. Readers must wait until the water falls. |

Domain peers check feasibility. Prism checks the craft. Quill checks continuity and evidence. If the evidence changes, review reopens. Only the author takes the [final step](DOCS/WALKTHROUGH.md#make-the-decision).

Agents can explore. They can organize what is known, surface contradictions and suggest what to do next. **They cannot approve their own canon.**

## Try a shift

Requires **Node.js 24 or later**. There are no dependencies to install.

The offline demo runs in a temporary folder using prewritten contributions and a simulated author decision. It lets you see how the process works before connecting any models or using it on your own project.

```sh
git clone https://github.com/monoet/canon-fodder.git
cd canon-fodder
node lore.mjs demo
```

To start a world of your own:

```sh
node lore.mjs init
node lore.mjs seed bells "The bells ring only when someone leaves town."
node lore.mjs shift bells --window dawn --roles baton,meridian,briar,spindle
node lore.mjs status bells
```

Open `vault/` in Obsidian or a text editor. Edit `World.md` to describe the tone, language and subjects of your world, including anything you want to reserve for yourself.

In `Shifts/bells/`, you'll find four assignments. Run the following command with one of the printed assignment IDs to retrieve its prompt and supporting evidence:

```sh
node lore.mjs prompt bells ORDER
```

By default, a shift **writes assignments**. A person, a file-capable assistant or the [included local model adapter](DOCS/SHIFTS.md#use-a-local-model) supplies the replies.

Nothing runs in the background until you arrange a schedule. No model account, Obsidian plugin or database is required.

## Meet the room

Eleven roles, eleven ways of looking at the same problem. One assistant can take these roles in sequence, or you can distribute them among different people or models.

| Role | Specialty | The question they bring |
| --- | --- | --- |
| [Baton](agents/baton.md) | Coordination | Which decision will unblock the others? |
| [Meridian](agents/meridian.md) | Geography and travel | Can someone actually get there and back? |
| [Briar](agents/briar.md) | NPCs, creatures and factions | What makes a living thing take a risk? |
| [Spindle](agents/spindle.md) | Quests and arcs | What changes if the player walks away? |
| [Reed](agents/reed.md) | Dialogue | What is this speaker trying to get from the listener? |
| [Tinker](agents/tinker.md) | Objects and rewards | Who needed this object before the player did? |
| [Gauge](agents/gauge.md) | Rules and playtesting | What happens the second time we try this? |
| [Prism](agents/prism.md) | Craft and references | Which detail makes this world distinctive? |
| [Quill](agents/quill.md) | Archive and review | Can we trace this statement to its source? |
| [Kestrel](agents/kestrel.md) | Process audit | Are we repeating ourselves? |
| [Beacon](agents/beacon.md) | Production notes | What can we show without revealing a secret? |

## Born in a working vault

Canon Fodder started life as Obsidian Claw, a private agents' room built while I was developing an indie RPG.

It grew out of the problems I encountered trying to make that project: ideas I wanted to revisit later, details scattered across a growing vault, and the need to distinguish something I had actually decided from something an assistant had merely suggested.

The [project history](DOCS/HISTORY.md) includes three original experiments: a weekly action matrix, a 271-record discovery index, and a review process that kept canon in the hands of the author.

## Under the hood

```sh
node lore.mjs matrix --window dusk --roles meridian,spindle
node lore.mjs check
node --test
```

The [weekly matrix](routing/weekly_matrix.json) assigns work across dawn, midday, dusk and night. It connects 11 roles to 63 actions, with fallback tasks, handoff limits and a quiet period.

Read [how the schedule works](DOCS/SHIFTS.md) and [how to extend the project](CONTRIBUTING.md).

## Your files, your ideas

The default `vault/` is ignored by Git. Canon Fodder makes no network requests on its own. A writer you connect receives the thread and world context needed for its assignment; use a provider you trust with that material.

The world you're making is yours. Keep it that way.

---

Created by [monoet](https://github.com/monoet). [MIT License](LICENSE).
