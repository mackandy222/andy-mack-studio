# 100X by Andy Mack

[Editorial standard](studio/editorial.md) · Live production loads this guide after the independent answers and evidence review. Personal scripts and performance records stay private.

A personal AI agent harness. Run a question through independent research sessions, check which sources appear and produce a draft video script. The evidence stays alongside the draft for review.

## Research Exchange\n\n[Reciprocal review pilot](exchange/) with seven-day follow-up and printable draft papers. Run the independent tests with Node 24 using `node exchange/test.mjs`.\n\n## Habit studio

Run the following command and open [the local app](http://127.0.0.1:8765/).

    python3 -m studio.habits

Choose one action you want to practise. Tie it to a familiar routine, rehearse it and celebrate immediately. If it feels too difficult, shrink it. The seven-day view counts practice days for the current plan. Changes start a new view. Plans and check-ins stay in browser storage. Clear local site data to remove them. Notes and AI replies disappear on reload.

The optional coach can suggest a habit or turn an idea into a small experiment. Only a button press sends the current goal, routine, action and obstacle to the signed-in Codex CLI. Experiment drafting also includes the note. Usage limits apply. Keep the server on loopback and use a clean CLI profile. Copy the fallback prompt if Codex is unavailable, or open studio/habits.html directly for offline use.

Based on BJ Fogg’s [Behaviour Model](https://www.behaviormodel.org/) and [Tiny Habits](https://www.tinyhabits.com/welcome). The four starter plans are examples you can edit.

## Try the research workflow locally

Python 3.10+ and the standard library are enough for the offline demo. From the repository root run

    python3 -m studio
    python3 -m unittest discover -s tests -v

Open the printed path to read the brief. The demo uses fictional answers and skips generation.

## Run an experiment

Copy examples/demo into a separate folder. Edit experiment.json and replace pilot.json with one summary per question in the same order for offline playback. Use an experiment you own. Run either command with your folder.

    python3 -m studio --experiment ../my-experiment
    python3 -m studio --experiment ../my-experiment --live

Live mode uses a signed-in Codex CLI supporting ephemeral sessions and web search. It sends questions and draft inputs to your configured provider and consumes your allowance. Use a clean CLI profile without personal instructions or sensitive integrations. Each question starts a fresh session in its own temporary directory. Sessions can share provider settings. A critic reviews the usable answers and a producer drafts a script. Nothing is published automatically.

## Project map

- studio/agents.py runs the CLI and builds research prompts.
- studio/workflow.py records results, handles unavailable answers and coordinates reviews.
- studio/scoring.py detects literal brand mentions and domain links.
- examples/demo contains fictional inputs.
- tests runs offline checks with a simulated agent.

Outputs go to runs/ beside the selected experiment. Keep confidential experiments outside this repository. Inspect the sources yourself before publishing. A link does not establish a recommendation, successful retrieval or model training.

## Building another workflow

The first workflow measures how AI discovers sources. To reuse it for another topic, supply a new experiment folder. To test a different model, pass an adapter to studio.run as ask. It takes a prompt and an optional search boolean and returns a string. The workflow sends the brand to the review and production stages only.

The aim of 100X is to measure useful outcomes per hour. The name is an ambition, not a measured productivity claim.
