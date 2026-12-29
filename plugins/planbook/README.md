# Planbook

Run a project in Pi Roam from its milestones, features and issues. Each issue is done by an agent session, and one page shows what is finished, what is running and what waits for you.

Status: 0.1.0, the first version for local trial. It isn't published to npm or the plugin directory yet.

## The page

- **Left**: your projects, each with the number of issues that need you.
- **Middle**: the current project's plan in five tabs: Board, Overview, Milestones, Features and Issues. It opens on the board.
- **Right**: the sessions, grouped into Waiting for you, Running and Finished, for this project or for all of them. Select one to open its normal chat beside the plan. It keeps running when you close the chat.

## What it does

- **Board**: issues in four columns: To do, In progress, To check and Closed. A card moves by itself when its session hands the issue in, and the cards that need you come first. You can start an issue, open its session or close it from the card. When several issues are in To check, you can close them all at once after confirming the list.
- The board and the overview start with three numbers: waiting for you, running and closed.
- Milestones are Now, Next or Later. They hold features, and features hold requirements and issues. A bug can stand on its own.
- Progress adds up from issues and requirements. A feature is done when all its issues are closed and all its requirements are confirmed.
- Start an issue in a new session, with a model you choose, or give it to a session the project already has.
- When a session finishes, it hands the issue in with a report and the issue moves to To check. Close it, or say what is wrong and send it back.
- Each issue keeps its current and past sessions.
- **Plan by chat**: open the project assistant and talk to it to create and change milestones, features, requirements and issues, or to start an issue.
- Only a person can close an issue, confirm a requirement, complete a milestone or delete something. Agents have no tools for these.

## How it differs from To do

[pi-roam-todo](https://github.com/damtzi/pi-roam-todo) is a to-do list in the coding page's sidebar. Each item can also start a session and links to its latest one. Planbook adds:

- Separate projects with milestones, features and requirements, and progress that adds up from them.
- A status for each issue, with handing in, checking and sending back, and a record of all its sessions.
- Agent tools that read and change the plan, so you can plan by talking.
- The session list on the right.

If one list is all you need, To do is lighter.

## Install

Planbook needs Pi Roam 1.10.0 or a later 1.x version.

On Pi Roam's Plugins page, add a plugin and enter the full path of this folder, or use the command line:

```sh
pi-roam plugin install /path/to/pi-roam-plugins/plugins/planbook
```

Then open **Planbook** from the left side of the coding page. After you change the code, apply the change on the Plugins page.

## Limits

- Planbook is in English only. The parts Pi Roam draws, such as the session chat, follow Pi Roam's language setting.
- The whole Pi shares one plan. People who can edit everything on the Pi see every project's plan; others see none of it.
- There can be at most 2000 each of milestones, features, requirements and issues, across all projects.
- “Waiting for you” is inferred: the issue is in progress and its session has stopped. A session held up by a permission request during a run still shows as running.
- Agents change the plan and start issues without a confirmation. Every session in a project has these tools; their instructions say to start an issue only when you ask.
- Sessions share the project folder. No worktrees are created, so issues worked on at the same time can change the same file.
- If you delete the issue with the highest number, the next new issue gets that number again.
- Cards can't be dragged; a card's column follows its issue's status. The moving bar on a card only means that its session is working, not how far it is.
- Planbook doesn't assign issues by itself, merge code or sync with GitHub, and it has no Gantt chart, time tracking or iterations.

## Development

Install the dependencies in the repository's root, and run the other commands in this folder:

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```
