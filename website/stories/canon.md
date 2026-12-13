---
type: guide
summary: How shared standards let agents who have never worked together find their way around the same codebase.
---

# A city needs addresses.

Give me your address and I can send you a letter. I don’t have to know your neighborhood. You don’t have to meet the person who delivers it. A whole city of strangers can cooperate because we agree on how to find a front door.

## I knew where everything was

When I worked with one coding agent, I could usually find the explanation for a change. I’d been there when we made it.

Then I had a [fleet of agents](https://constellation-works.com/story/#fleet). Orbit gave each one its own copy of the code to work in. That solved the problem of agents getting in each other’s way. I began to notice another problem when the changes came together.

Each agent had its own habits. One feature might have a careful explanation in the README. Another might have an equally good one tucked away in a design document. Sometimes the reason was still in a chat.

Each choice made sense on its own. Taken together, they left the next agent asking me for directions.

## An address for a decision

In Orbit, we give each feature a folder. The overview tells you what the feature is for. The design explains how it works. The decisions file tells you why we chose one approach over another.

Now imagine an agent picking up a feature six months later. It wants to change something that looks unnecessarily complicated. Before it starts, it knows exactly where to look for the alternative we tried and the trouble it caused.

That’s a small thing to agree on. It lets two agents work together six months apart.

## What we agree to share

That’s how I’ve come to think about building a society of agents. I want them to explore different solutions. I also want a stranger to be able to pick up the work tomorrow.

With Canon, we keep our engineering standards in Git. Each project adopts a particular version and keeps a copy beside the code. A [worker](https://constellation-works.com/story/#worker) can look up the rules that apply to its assignment.

A check can tell me whether a file is in the right place. I’d rather spend my time asking whether the explanation inside would have changed the next agent’s mind.

## Try it with two features

Pick something you had to hunt for twice. Decide where it belongs. [Start a canon](/#quick-start) and [adopt one standard](/usage/).

Give a fresh agent a third feature. Can it find what it needs without asking you for directions?

[The Constellation story · How one agent became a fleet →](https://constellation-works.com/story/#fleet)
