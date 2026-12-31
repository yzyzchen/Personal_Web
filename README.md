<div align="center">

<a href="https://yz-c.com"><img src="assets/readme/banner.svg" alt="A terminal introduces Yuzhou (Joe) Chen, machine learning and robotics engineer, next to a two-armed robot tightening a nut" width="100%"></a>

<br>

[![Website](https://img.shields.io/badge/visit-yz--c.com-ffb020?style=for-the-badge&labelColor=0b0f0c)](https://yz-c.com)
![Vanilla JS](https://img.shields.io/badge/vanilla-JS-8fe3a4?style=for-the-badge&labelColor=0b0f0c)
![No build step](https://img.shields.io/badge/build_step-none-8fe3a4?style=for-the-badge&labelColor=0b0f0c)
![No dependencies](https://img.shields.io/badge/dependencies-0-8fe3a4?style=for-the-badge&labelColor=0b0f0c)
[![MIT license](https://img.shields.io/badge/license-MIT-8fe3a4?style=for-the-badge&labelColor=0b0f0c)](LICENSE)

**A personal site you can play with.**<br>
Race a robot through a maze, move a bulky part with up to four strangers, or knock my name to pieces.

[Play](#-play) · [Styles](#-four-styles-two-languages) · [Shell](#-it-has-a-shell) · [Under the hood](#-under-the-hood) · [Run it](#-run-it-locally)

</div>

---

## 🕹 Play

<div align="center">
<img src="assets/readme/mppi.gif" alt="A small robot weaves between obstacles toward a moving goal, with its sampled rollouts fanned out ahead of it" width="100%">
<br>
<sub><b>MPPI, live.</b> 56 rollouts over a 1.3 s horizon, replanned as you move the goal. Right-click to drop obstacles in its way.</sub>
</div>

<br>

<table>
<tr>
<td width="50%" valign="top">
<img src="assets/readme/maze.gif" alt="A player and a robot race through a maze that is only visible around them" width="100%">
<br><br>
<b>Maze race.</b> You against an MPPI robot. Neither of you can see further than a few cells, and every maze is new. On <i>hard</i>, your map fades behind you.
</td>
<td width="50%" valign="top">
<img src="assets/readme/haul.gif" alt="Three visitors pull a T-shaped part through two narrow doors together" width="100%">
<br><br>
<b>Get it through the doors.</b> One part, narrow doors, one to five visitors pulling at once. Going straight for the exit does not work.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="assets/readme/together.gif" alt="Two visitors each drive one hand of the same robot, tightening nuts, inserting shafts and lifting a bumper" width="100%">
<br><br>
<b>One robot, two visitors.</b> Drive the teleoperated robot by yourself, or share it. You each get one hand, and the bumper takes both.
</td>
<td width="50%" valign="top">
<img src="assets/readme/letters.gif" alt="Letters are knocked out of the name and a robot arm puts them back" width="100%">
<br><br>
<b>Letters with physics.</b> Knock the name to pieces, and a robot arm comes in to put the letters back. The section titles work too.
</td>
</tr>
</table>

| Also on the page | What it does |
| :-- | :-- |
| 🔩 **Bimanual assembly** | Two arms tighten a nut, insert a shaft and lift a bumper on a moving line |
| 🔎 **Ask this page** | Two BM25 retrieval agents, a planner, and a guardrail that refuses to delete anything |
| 🛒 **Grocery patrol** | A mobile robot finds expired food and removes it. You choose what expires |
| 🧊 **Deformable block** | Push on a 3D point cloud, and set its stiffness, Poisson's ratio and density |
| 🌫 **Portrait from noise** | A flow-matching-style portrait with a time-step slider |
| ⚡ **Speculative intro** | A small model drafts the introduction, and a large one accepts or corrects it |
| 🏆 **Leaderboards** | Fastest runs, alone and as a team. Sign yours or stay anonymous, and change your mind later |
| 📝 **Guestbook** | Leave a note, signed or not |
| ❤️ **Likes** | Every like is a nut the robot tightens. It uses thread-locker, so there is no taking it back |

> [!NOTE]
> The toys illustrate ideas. They are simplified, partly scripted, and are not any employer's systems.

## 🎨 Four styles, two languages

<div align="center">
<img src="assets/readme/styles.webp" alt="The same page in the Terminal, Paper, Blueprint and Pop styles" width="100%">
<br>
<sub><b>Terminal</b> · <b>Paper</b> · <b>Blueprint</b> · <b>Pop</b>, each in light and dark, in English and 中文</sub>
</div>

## 💻 It has a shell

Press <kbd>/</kbd> in the Terminal style.

```console
joe@yz-c:~$ help                 # everything it knows
joe@yz-c:~$ ls projects          # list the projects
joe@yz-c:~$ grep MPPI            # search the page
joe@yz-c:~$ run maze             # start a game or a demo
joe@yz-c:~$ guestbook            # leave a note
joe@yz-c:~$ who                  # see who else is here
joe@yz-c:~$ style blueprint      # change the look
joe@yz-c:~$ sudo hire joe        # try it
```

Right-click almost anything for more. On a phone, double-tap a figure.

## 🔧 Under the hood

Plain HTML, CSS and JavaScript. No framework, no bundler, no packages.

```mermaid
flowchart LR
  subgraph B["Your browser"]
    P["Page<br/>HTML · CSS · JS"]
    F["Live figures<br/>canvas simulations"]
    P --- F
  end
  G["GitHub Pages"] -->|static files| P
  P <-->|likes · visits| W["Cloudflare Worker + D1"]
  F <-->|cursors · shared games · leaderboards| R["Cloudflare Durable Objects"]
```

The page is still complete when a server is out of reach: anything that needs it stays hidden.

<details>
<summary><b>What each file does</b></summary>
<br>

| File | Role |
| :-- | :-- |
| `index.html` · `style.css` | The page and its four styles |
| `planner.js` | Fig. 1, the MPPI planner |
| `toys.js` | The other live figures and the robot simulation |
| `intro.js` | The portrait and the speculative-decoding intro |
| `letters.js` | Letters that can be knocked loose, for any element with `data-letters` |
| `terminal.js` | The Terminal style's prompt, status bar and shell |
| `menu.js` | The right-click and double-tap menu |
| `maze.js` | Maze generator, limited view, and the MPPI racer that plans on a partial map |
| `haul.js` | Physics and levels of the hauling puzzle |
| `arena.js` | Draws both games and reads the controls |
| `guest.js` | Leaderboards, guestbook, and signing, browser side only |
| `together.js` | Other visitors' cursors and the shared robot, browser side only |
| `like.js` · `visits.js` · `likes/` | Likes and visit counts, with their Worker |
| `i18n.js` | English and Chinese |
| `main.js` · `fun.js` | Navigation, theme, and button effects |

</details>

<details>
<summary><b>Small things that matter</b></summary>
<br>

- **Reduced motion** is respected: figures become still frames.
- **No accounts.** Visitors appear to each other as random robot parts, such as *Gyro* or *Bolt*, and cursors can be switched off.
- **One authoritative world.** The shared robot and the hauling puzzle are simulated on the server at about 30 Hz and sent out at about 15 Hz. Browsers blend between frames.
- **Runs are checked.** The server hands out the maze and replays the finished run against its walls and speed limit before it counts.
- **A robot that commits.** Plain MPPI averages left and right turns into a standstill at dead ends, so a few of its samples steer along the shortest known way.
- **A puzzle with a proof.** Every hauling level was picked by a search over position and angle. It has a way through with room to spare, and pulling straight for the exit never made it in testing.
- **Cursors survive layout changes.** Positions are sent relative to a block of the page, so they line up across screen sizes, languages and styles.

</details>

## 🚀 Run it locally

```bash
git clone https://github.com/yzyzchen/Personal_Web.git
cd Personal_Web
python3 -m http.server 8000
```

Open <http://localhost:8000>. The games run without a server. Likes, visits, multiplayer, leaderboards and the guestbook need theirs, and stay hidden without them. The server for multiplayer, leaderboards and the guestbook is not part of this repository.

## 📚 Credit

The hauling puzzle is inspired by Dreyer, Haluts, Korman, Gov, Fonio and Feinerman, "Comparing cooperative geometric puzzle solving in ants versus humans", *PNAS* 122(1), 2025.

## 📫 Say hi

<div align="center">

[![Website](https://img.shields.io/badge/yz--c.com-0b0f0c?style=for-the-badge&logo=googlechrome&logoColor=8fe3a4)](https://yz-c.com)
[![GitHub](https://img.shields.io/badge/yzyzchen-0b0f0c?style=for-the-badge&logo=github&logoColor=8fe3a4)](https://github.com/yzyzchen)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0b0f0c?style=for-the-badge&logoColor=8fe3a4)](https://www.linkedin.com/in/yzcc/)
[![ORCID](https://img.shields.io/badge/ORCID-0b0f0c?style=for-the-badge&logo=orcid&logoColor=8fe3a4)](https://orcid.org/0009-0009-0819-3533)

Code under the [MIT license](LICENSE) © Yuzhou Chen

</div>
