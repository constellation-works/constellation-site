---
type: guide
summary: How to turn a recurring review comment into a rule two repositories can share.
---

# Didn’t we fix this already?

Your command prints a progress message before its JSON output. It looks fine in a terminal. The script reading the output stops at the first word.

## The second review

Imagine you maintain two command-line tools. In the first, you ask the coding agent to send progress messages to the error stream. It moves the message, adds a test and hands you a working command.

A week later, the other tool breaks in exactly the same way. You find yourself searching old reviews for the explanation you gave the first agent.

You could paste it into both repositories. The next time the rule changes, who remembers to edit both copies?

## One rule, two projects

Try writing the correction once. In JSON mode, reserve standard output for one valid JSON value. Keep the reason beside the rule so the next person understands who depends on it.

Canon keeps that standard in Git. Each project adopts a particular version and keeps a copy with its code. Before editing a file, an agent can ask Canon which rules apply to it.

Now add a check that runs the command with progress enabled and parses the output as JSON. You supply the test. Canon can run the checks you attach to the standard.

## Who decides?

Suppose the second tool also streams a series of records. One JSON value would be the wrong requirement for that mode. The agent can flag the gap. You can narrow the rule or document a local exception.

The useful part of the next review is deciding what the tool promises its users. A [worker](https://constellation-works.com/story/#worker) can look up the rule and run the check.

## Try one correction

Pick a review comment you’ve written twice. [Start a canon](/#quick-start), write down the reason for that correction and [adopt the standard in one repository](/usage/). Ask an agent which rule applies before it edits the file.

[How we handed over more of the review work →](https://constellation-works.com/story/#orchestrated)
