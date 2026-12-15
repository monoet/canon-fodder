![Canon Fodder. Eleven agents blarf about a line you sent your claw three nights ago. You fish out the good bit, tweak it, and now lukewarm soup is illegal on Thursdays.](DOCS/canon-fodder.png)

[Guía en español](DOCS/INICIO.md) · [Walk through a decision](DOCS/WALKTHROUGH.md) · [Run recurring shifts](DOCS/SHIFTS.md) · [Action matrix](DOCS/MATRIX.md) · [Project history](DOCS/HISTORY.md)

**Canon Fodder is a recurring writers’ room for game designers, authors and tabletop groups.** Give it a sentence. Each shift, specialists pick up the same thread, test it from different angles and leave notes for the next reader. You choose which claims become facts in your world.

> The ferry delivers tomorrow’s letters at low tide.

**Meridian** puts the mail slot below the high-water line. **Briar** pictures a postmaster drying envelopes on a warm plate. **Spindle** asks what happens if a player withholds a warning until the river rises.

You could accept the tide rule and keep the postmaster and the quest open. Each claim has its own review history.

## Try a shift

Use **Node.js 24 or later**. There are no dependencies to install. The demo runs offline in a temporary folder with prewritten contributions and a simulated author decision.

```sh
git clone https://github.com/monoet/canon-fodder.git
cd canon-fodder
node lore.mjs demo
```

To start your own world, run these commands in the repository folder.

```sh
node lore.mjs init
node lore.mjs seed bells "The bells ring only when someone leaves town."
node lore.mjs shift bells --window dawn --roles baton,meridian,briar,spindle
node lore.mjs status bells
```

Open `vault/` in Obsidian or a text editor. Edit `World.md` to set the tone, language and subjects you want to reserve. In `Shifts/bells/` you’ll find four assignments. Run `node lore.mjs prompt bells ORDER` with one of the printed IDs to get the assignment and its evidence together.

By default a shift **writes assignments**. A person, a file-capable assistant or the [included local model adapter](DOCS/SHIFTS.md#use-a-local-model) supplies the replies. Nothing runs in the background until you arrange a schedule. No model account, Obsidian plugin or database is required.

## What counts as true?

| Layer | What belongs there | Example |
| --- | --- | --- |
| **03 · Proposals** | A seed, a possibility or a competing design | Put the mail slot on the lower landing. |
| **02 · Inference** | One precise implication with a source | If we use that landing, would readers have to wait for the tide to fall? |
| **01 · Canon** | The exact statement the author approved after review | At high tide the river covers the mail slot. Readers must wait until the water falls. |

Domain peers check feasibility. Prism checks the craft. Quill checks continuity and evidence. A change to the evidence reopens review. Only the author takes the [final step](DOCS/WALKTHROUGH.md#make-the-decision).

## Meet the room

One assistant can take these roles in sequence. You can also split them among people or models.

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

## Built from a working vault

Canon Fodder grew out of Obsidian Claw, a private agents’ room for an indie RPG. See the [three original experiments](DOCS/HISTORY.md): a weekly action matrix, a 271-record discovery index, and a review process that left canon up to the author.

## Under the hood

```sh
node lore.mjs matrix --window dusk --roles meridian,spindle
node lore.mjs check
node --test
```

The [weekly matrix](routing/weekly_matrix.json) assigns work across dawn, midday, dusk and night. It connects 11 roles to 63 actions, with fallback tasks, limits on handoffs and a quiet period. See [how the schedule works](DOCS/SHIFTS.md) and [how to extend it](CONTRIBUTING.md).

## Your files

The default `vault/` is ignored by Git. Canon Fodder makes no network requests on its own. A writer you connect receives the thread and world context. Use a provider you trust with that material.

Created by [monoet](https://github.com/monoet). [MIT License](LICENSE).
