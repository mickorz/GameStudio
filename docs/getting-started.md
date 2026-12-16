# Getting Started

From zero to a first successful run.

## Prerequisites

- Git (clone the repo)
- Node.js 18+ and npm (only needed for web game projects under `GameLibrary/`; reading docs and research packages has no dependency)

## Install

```bash
git clone https://github.com/mickorz/GameStudio.git
cd GameStudio
```

No root-level install: dependencies are installed per sub-project.

## Verify

```bash
ls GameLibrary game-research docs
```

Seeing `GameLibrary/` (game projects), `game-research/` (research packages) and `docs/` (these docs) means the clone is complete.

## First Run

Take `GameLibrary/脆皮捏捏` (a Three.js + Vite 3D casual game) as an example:

```bash
cd GameLibrary/脆皮捏捏
npm install
npm run dev
```

Open the local address printed in the terminal (default `http://localhost:5173`); seeing the game scene means it works.

## Next Steps

- Configuration: [configuration.md](configuration.md)
- Common tasks: [how-to-guides.md](how-to-guides.md)
