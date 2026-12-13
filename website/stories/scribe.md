---
type: guide
summary: How to give a new session the reason for an old decision without retelling the whole conversation.
---

# Why is a number stored as text?

The change looks sensible. Your coding agent wants to turn a column of order numbers into integers. You remember deciding against it. You can’t remember why.

## Somewhere in a chat

Imagine you’re reviewing an import tool. You check the code, then the tests. Every sample order number looks like a perfectly ordinary integer.

Halfway through searching old conversations, you remember the first file a supplier sent. Their labels start with zeros. Convert 0042 to a number and the warehouse can’t match it to the label on the box.

The next person to open a fresh chat will see the same tempting cleanup.

## Leave one sentence

Try a small experiment. The next time you settle a question like this, put `#scribe` on the sentence that explains why. Include the detail someone would search for, like order numbers and leading zeros.

With Scribe set up, the mark goes to your agent. When the agent records the decision, the entry keeps your original words alongside the agent’s summary. You can check for marks that still need an entry.

## Start fresh

Open another session in the project and ask the agent to search Scribe for order numbers. Read the entry it finds. Does the reason still hold for this supplier?

If it does, you have a test case. Give the importer 0042 and check that all four characters reach the label. If the supplier has changed formats, revisit the decision.

You’ve handed a [worker](https://constellation-works.com/story/#worker) the job of finding the old reasoning. You still decide what to do with it.

## Try the handoff

[Set up Scribe](/#quick-start) and [mark one decision](/guide/marks/) you expect to explain again. Check that it was recorded. Then start a new chat and see whether the agent can find it from the words you’d naturally use.

[How we learned which reminders are worth keeping →](https://constellation-works.com/story/#orchestrated)
