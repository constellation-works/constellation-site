---
type: guide
summary: How shared engineering standards give the work of many agents a shape you can recognize.
---

# Who tends the garden?

I plant the seeds. An idea for a feature here, a better way to do something there. My coding agents take over, and soon I can see green shoots everywhere.

## Then I step back

For a while I look at each plant as it comes up. It’s doing exactly what I hoped it would. So I plant more.

By the time I’ve planted a whole field, I can barely walk through it. Bushes have grown across the paths. Weeds have taken over the beds. I know what I wanted to grow in each spot. You’d have a hard time telling by looking at it.

That’s what it feels like to build a large piece of software with many agents. Each has its own habits. I can follow the reasoning behind every individual change and still lose my way in the codebase.

## Where the paths go

Take something as ordinary as finding out why we built a feature. One agent might put the explanation in a README. Another might tuck it into the design. A third might leave it in the conversation where we made the decision.

In Orbit, we give each feature a folder. The overview comes first. The design explains how it works. Decisions have a place of their own. Once you’ve found your way around one feature, you know where to look in the next.

A garden takes shape when you decide what belongs where, what needs room to grow and what to cut back. Those are engineering decisions too.

## What I can hand over

With Canon, we keep our standards in Git. Each repository adopts a version and keeps a copy beside the code. An agent can look up the rules that apply to the files it’s about to change.

A check can tell me whether the decisions file exists. Whether it explains the choice well enough for the next person takes judgment. I want to spend my review time on that question.

## Start with one path

Find two features that made you hunt for the same information in different places. Decide where you’d want to find it a third time.

[Start a canon](/#quick-start) and [adopt one standard](/usage/). On the next feature, see whether a [worker](https://constellation-works.com/story/#worker) can find its way without asking you.

[How we learned to delegate across projects →](https://constellation-works.com/story/#orchestrated)
