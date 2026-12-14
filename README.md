# Ramifold

Local planning tree for software projects with an AI chat per node. Ramifold runs on your computer, keeps its data in your project folder and uses Claude Code for the AI features.

Supported systems: Linux (Ubuntu 24.04 LTS) and macOS (current and previous major version).

## Prerequisites

- **Node.js 24 or newer**, with npm (check with `node --version`).
- **Claude Code v2.1.248 or newer**, installed and signed in (subscription login or API key; check with `claude --version`). Without it, Ramifold starts, but the AI features do not work.
- **A browser**: Chrome or Chromium, Firefox or Safari (current or previous major version), window at least 1280 pixels wide.

## Install

One command; replace `<x.y.z>` with the version of the [release](https://github.com/MarloNET/Ramifold/releases) you want:

```sh
npm install -g https://github.com/MarloNET/Ramifold/releases/download/v<x.y.z>/ramifold-<x.y.z>.tgz
```

## Start

One command:

```sh
ramifold [folder]
```

`folder` is your project folder; without it, Ramifold uses the current folder. The terminal then shows the local address, for example:

```text
Ramifold is running for /home/you/my-project
Open http://127.0.0.1:6420 in your browser.
```

Open this address in your browser. Stop Ramifold with Ctrl+C.

Option: `--port <n>` (or the environment variable `PORT`) chooses another port; the default is 6420.

## Uninstall

```sh
npm uninstall -g ramifold
```

Your plans stay in the `.ramifold/` folder of each project folder.

## Licenses

Third-party components shipped with Ramifold and their licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
