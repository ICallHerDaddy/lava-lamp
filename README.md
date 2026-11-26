# Lava Lamp

A theme mod for the Claude desktop and mobile apps. It draws a slow, blurry lava lamp behind the conversation, seen through a halftone dot screen on a matte black wall. The lava's color follows your local time of day, fading over 30 minutes into each new color:

| Fully in at | Color |
| --- | --- |
| 6:00 am | Baby blue |
| 11:00 am | Green |
| 5:00 pm | Orange |
| 7:30 pm | Purple |
| 12:00 am | Blue |

The mod switches the app to dark mode while it's on. Terminals and editors don't draw themes, so it only shows in the desktop and mobile apps.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install lava-lamp --marketplace ICallHerDaddy/lava-lamp
```

Answer `y` to add the marketplace, then press Enter to pick the user scope.

From a shell:

```
claude plugin install lava-lamp --marketplace ICallHerDaddy/lava-lamp
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `ICallHerDaddy/lava-lamp`, then **Add plugin**.

## Changing the colors

The colors and switch times are in the `PHASES` list at the top of `hooks/register.tsx`.
