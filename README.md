# Divyansh Sood — 3D Room Portfolio

Live: https://divyanshsood22.github.io/

A luxury apartment you walk inside — first person, roamable. Drag to look, WASD to walk, click things: everything does something. Kairo greets you at the door and the cat lives by my Discord status. Landscape/desktop only; portrait phones are asked to rotate.

![The room](docs/room.jpg)

## What's in the room

| Object | Opens |
| --- | --- |
| Gaming setup | Game I'm playing right now, with its real logo |
| Record player | Song I'm currently listening to |
| Laptop on the sofa | Coding + GitHub activity |
| Bookshelf | Projects I've shipped |
| Corkboard | Experience |
| Paper stack | Resume (always the latest PDF) |
| Piggy bank | Sponsor via UPI |
| TV | What I'm watching / Watchfolio |
| Framed photo | About + socials |
| Cat | Do not disturb |

## Live presence

The room reacts to my real Discord presence, polled every 30 seconds via [statusbadges.me](https://statusbadges.me/): the vinyl spins while music plays, the setup glows in-game, and the cat sits awake online, works at the desk on Do Not Disturb, watches the city when idle, and sleeps on the sofa when I'm offline. Game logos resolve through Discord's app-icon CDN. GitHub contributions come from the public contributions API.

## Stack

React + TypeScript + Vite, three.js via React Three Fiber and drei, Motion for panel animation. The room is built from primitives with procedural canvas textures — no external 3D models.

## Run locally

```bash
npm install
npm run dev
```

## Deployment

Pushing to `main` builds the site and deploys it to GitHub Pages via `.github/workflows/deploy.yml`.
