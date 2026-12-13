---
type: guide
summary: How shared engineering standards let independent agents build software that fits together.
---

# Built by strangers

I can buy a bolt from one manufacturer and a nut from another. If they’re made to the same thread standard, they fit. The people who made them may never meet. I think about that a lot when I watch my agents write software.

## A common measure

Imagine trying to build a computer if everyone involved had to agree from scratch on units of measurement, electrical specifications and how the components would communicate.

One of the remarkable things about modern society is how much work we can do independently because we’ve already agreed on a few things together.

I took that for granted until I started building Orbit.

## A thousand times slower

[Orbit](https://constellation-works.com/story/#orbit) let me give a whole fleet of coding agents work at once. Each had its own way of doing things. I could review two changes, like both of them, and still have a problem when I put them together.

Suppose one agent writes a command that reports how long a task took. Another builds a report from the results. The first records a duration of 250, in milliseconds. The second reads it as seconds.

My quarter-second task now appears to take more than four minutes.

One of our engineering standards says to put the unit in the field name. The next agent sees `duration_ms`. We can settle that question once for every command we build.

## Where the pieces meet

I could keep catching variations of the same mistake in review. That would mean every new agent could work independently right up to the point where its work met somebody else’s. Then it would need me.

With Canon, we keep our standards in Git. Each project adopts a version and keeps a copy alongside the code. Agents can look up the conventions that apply to their work, and we can turn the rules a machine can verify into checks.

That’s what I want from standards in a society of agents. Two agents should be able to take very different approaches to their own problems and still build something that works together.

## Find one recurring disagreement

Look at the last few changes you reviewed. Where did one agent have to guess what another meant?

[Start a canon](/#quick-start) and [adopt one standard](/usage/) for that point of contact. The next time two agents work on either side of it, see whether you still have to translate.

[The Constellation story · When every change came back to me →](https://constellation-works.com/story/#fleet)
