<p align="center">
  <img src="assets/banner.png" alt="EnCode DeCodex, Interactive 3D DNA Simulator" width="100%">
</p>

<h1 align="center">EnCode DeCodex</h1>

<p align="center"><i>Interactive 3D DNA Simulator</i></p>

<p align="center"><b><a href="https://decodex.stark-kodex.workers.dev">Launch the Simulator</a></b></p>

<p align="center">
  <a href="#about">About</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#modes">Modes</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#offline-use">Offline Use</a> ·
  <a href="#technology">Technology</a> ·
  <a href="#credits">Credits</a> ·
  <a href="#releases">Releases</a> ·
  <a href="#license">License</a>
</p>

---

## About

EnCode DeCodex is an interactive 3D DNA simulator for biology classrooms. It turns any coding sequence into a B-form double helix and lets students watch it copied, read and built, with real enzyme and molecule models moving part by part.

| Mode | What it teaches |
|---|---|
| Helix | Structure: antiparallel strands, A–T and G–C pairing, purines and pyrimidines, grooves, dimensions |
| Replication | DnaB helicase, primase, DNA polymerase III, Okazaki fragments, DNA polymerase I, ligase |
| Transcription | RNA polymerase II and TFIIB make mRNA; the ribosome then translates it into protein |
| Builder | Students pair real base molecules by hand; only complementary pairs lock in |

It runs in any modern browser on phones, tablets, laptops and classroom smart panels, or offline from a single HTML file.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="assets/screenshots/screen-1.jpg" alt="Helix mode with letters on each base and a selected A–T pair"><br><sub><b>1 · Helix</b> · letters on every base, pair details and mutation tool</sub></td>
    <td width="50%"><img src="assets/screenshots/screen-2.jpg" alt="Replication with DnaB helicase, primase and DNA polymerase III"><br><sub><b>2 · Replication</b> · DnaB ring, primase and Pol III at the fork</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/screen-3.jpg" alt="Transcription with RNA polymerase II and TFIIB"><br><sub><b>3 · Transcription</b> · RNA polymerase II with TFIIB opens the bubble</sub></td>
    <td width="50%"><img src="assets/screenshots/screen-4.jpg" alt="Translation at the ribosome"><br><sub><b>4 · Translation</b> · ribosome reads the mRNA from AUG</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/screen-5.jpg" alt="Builder mode with ten base pairs and their hydrogen bonds"><br><sub><b>5 · Builder</b> · real molecules, real hydrogen-bond atoms</sub></td>
    <td width="50%"><img src="assets/screenshots/screen-6.jpg" alt="Credits card"><br><sub><b>6 · Credits</b> · team and every 3D model author</sub></td>
  </tr>
</table>

## Modes

| Mode | What You See | Tap to Explore |
|---|---|---|
| Helix | Double helix from your sequence: 10.5 bp per turn, 0.34 nm rise, 2 nm diameter; each base carries its own letter; strand names at the 5′ ends | Focus and mutate a pair (silent, missense, nonsense); measure pitch and grooves; show Both, Coding or Template strand |
| Replication | DnaB helicase (six-subunit ring) unzips the lagging-strand template; primase lays RNA primers; DNA polymerase III adds bases one by one, its α, ε, θ and β-clamp subunits moving with each base; Okazaki fragments; DNA polymerase I swaps primers for DNA; ligase seals each nick | Play, pause and replay; follow each step in the Process tab |
| Transcription | RNA polymerase II with TFIIB binds and opens the helix; TFIIB leaves; clamp, jaw and stalk move as each ribonucleotide is added; mRNA with real uracil molecules | Play, pause, then Translate: ribosome, tRNA anticodons (3′→5′), codons from the first AUG and the growing protein |
| Builder | Real base molecules attached pair by pair on a sugar–phosphate backbone, with donor and acceptor atoms of each hydrogen bond | Choose each nucleotide and its partner; mismatches (including G–T wobble) explained; send the strand to Transcription |

**Concepts:** Nucleosides and Nucleotides · N-glycosidic and Phosphodiester Bonds · DNA vs RNA · B-DNA Dimensions · Antiparallel Strands · A–T and G–C Pairing · Hydrogen Bonds · Purines and Pyrimidines · Chargaff's Rules · Major and Minor Grooves · Semi-conservative Replication · Helicase, Primase, DNA Polymerases, Ligase · Leading and Lagging Strands · Okazaki Fragments · RNA Polymerase II and TFIIB · Coding and Template Strands · Codons and Anticodons · Translation · Point Mutations

## Controls

| Control | Function |
|---|---|
| Mode bar or keys 1–4 | Helix, Replication, Transcription, Builder |
| Both · Coding · Template | Show both strands or one strand on its own |
| Drag, pinch, scroll | Rotate, zoom and pan |
| Tap a base pair | Focus on it, read its details, mutate it |
| Round buttons | Lesson, rotate, letters, hydrogen bonds, measure, play, colour key, reset, full screen |
| Status card | One line by default; tap to read the full message |
| Lesson | Nine-step guided tour; arrows step through, Esc closes |
| © beside the title | Credits: team, every 3D model author and licence |
| Sequence editor | Build a new helix from 6 to 30 bases, or generate a random gene |
| Keys | Space rotate · L letters · H hydrogen bonds · D measure · T play · K colour key · R reset · F full screen · Esc close · A T G C and U (undo) in Builder |

## Offline Use

`dist/EnCode-DeCodex.html` holds the whole app (layout, styles, code and every 3D model) in one file. Open it in a browser from a phone, a laptop or a USB stick. Three.js and the font load from the internet on first use. Rebuild it after changes with `python3 tools/build_single.py`.

## Technology

HTML · CSS · JavaScript · Three.js · glTF · Cloudflare Pages

<details>
<summary><b>Project files</b></summary>

| File | Contents |
|---|---|
| `index.html` | Layout, panels and model credits |
| `css/style.css` | Theme and responsive layout for phone, tablet and smart panel |
| `js/app.js` | Scene, helix, modes, processes, lesson, Builder logic, picking |
| `models/base-adenine.glb` · `base-thymine.glb` | Builder base molecules (CC BY 4.0) |
| `models/base-guanine.glb` · `base-cytosine.glb` | Builder base molecules (CC BY-NC 4.0) |
| `models/base-uracil.glb` | Uracil, made from the thymine model (CC BY 4.0) |
| `models/bases.json` | Hydrogen-bond donor and acceptor atoms of each base |
| `tools/prepare_bases.py` | Finds the atoms, orients each base to its pairing edge, builds uracil |
| `models/backbone-fragment.glb` | Builder backbone strands, stored straightened |
| `models/dna-pol3.glb` | DNA polymerase III (protein only) for Replication |
| `models/dna-pol1.glb` | DNA polymerase I (Klenow fragment) for primer replacement |
| `tools/strip_pol3_dna.mjs` | Removes the bound DNA from the Pol III model |
| `tools/prepare_enzymes.mjs` | Splits Pol III into subunits and Pol I into domains so they can move |
| `models/rna-pol2.glb` | RNA polymerase II and TFIIB for Transcription |
| `tools/split_by_colour.mjs` · `tools/prepare_rnap2.mjs` | Split RNA Pol II into clamp, jaw, stalk, core and TFIIB |
| `tools/extract_backbone.py` | Extracts and straightens the backbone from the fragment model |
| `tools/build_single.py` | Merges everything into one offline file, `dist/EnCode-DeCodex.html` |
| `dist/EnCode-DeCodex.html` | Single-file build: HTML, CSS, JS and all models in one page |
| `assets/` | Banner and screenshots |

</details>

## Credits

| Contributor | Role |
|---|---|
| Aditya Sai Prasad, M.Sc Agri Entomology (ASRB NET) | Concept and Science |
| Anthropic Claude Opus 5.5 | Development |
| OpenAI Astra 6 | Image Generation |
| Perplexity Sonar 2 | Scientific Reasoning |

<details>
<summary><b>3D models</b></summary>

| Asset | Model | Creator | Licence |
|---|---|---|---|
| `base-adenine.glb` | [Adenine](https://sketchfab.com/3d-models/adenine-507fb58dd8ce466287e16a3c5d80d318) | [Edumol](https://sketchfab.com/edumol) | CC BY 4.0 |
| `base-thymine.glb` · `base-uracil.glb` | [Thymine](https://skfb.ly/VMU6) | [Edumol](https://sketchfab.com/edumol) | CC BY 4.0 |
| `base-guanine.glb` | [Guanine Molecule – 3D Structural Model](https://sketchfab.com/3d-models/guanine-molecule-3d-structural-model-eec3eacdf5a5450b9f79a460fbb97f4a) | [NaraXR](https://sketchfab.com/naratech) | CC BY-NC 4.0 |
| `base-cytosine.glb` | [Cytosine Molecule – DNA/RNA Base (3D Model)](https://skfb.ly/pvBtS) | [NaraXR](https://sketchfab.com/naratech) | CC BY-NC 4.0 |
| `dna-pol3.glb` | [DNA pol III polymerization mode](https://skfb.ly/osXsR) | [cmenorsalvan](https://sketchfab.com/cmenorsalvan) | CC BY 4.0 |
| `dna-pol1.glb` | [DNA pol I (Klenow). E. coli.](https://skfb.ly/6VTVV) | [cmenorsalvan](https://sketchfab.com/cmenorsalvan) | CC BY 4.0 |
| `rna-pol2.glb` | [RNA Pol II & TFIIB (yeast)](https://skfb.ly/6TIF8) | [wgDNA](https://sketchfab.com/wgurley) | CC BY 4.0 |
| `backbone-fragment.glb` | [Professional realistic DNA Fragment 3D model](https://sketchfab.com/3d-models/professional-realistic-dna-fragment-3d-model-17cb3bb0472049f8aa0eda9c60db9cf5) | [Eclipse-studios](https://sketchfab.com/Eclipse-studios) | CC BY 4.0 |

Models were compressed (mesh quantization, textures removed), recentred, rescaled and recoloured by element. Uracil was made from the thymine model by replacing its methyl group with a hydrogen. The bound DNA was removed from the Pol III model (`tools/strip_pol3_dna.mjs`); Pol III was split into its subunits, Pol I into three domains and RNA Pol II into clamp, jaw, stalk, core and TFIIB so their parts can move (`tools/prepare_enzymes.mjs`, `tools/prepare_rnap2.mjs`). Only the two backbone strands were taken from the DNA fragment model; they are straightened by `tools/extract_backbone.py` and bent onto the builder helix in the app. Licences: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The guanine and cytosine models are for non-commercial use only; they are not covered by the GPL-3.0 code licence.

</details>

<details>
<summary><b>Libraries and fonts</b></summary>

| Component | Licence |
|---|---|
| Three.js r170 | MIT |
| IBM Plex Sans | SIL OFL 1.1 |

</details>

## Releases

| Release | Title | Date |
|---|---|---|
| [RC XVII](CHANGELOG.md#rc-xvii) | EnCode | 29 Nov 2026 |
| [RC XVI](CHANGELOG.md#rc-xvi) | Polymerase II | 29 Nov 2026 |
| [RC XV](CHANGELOG.md#rc-xv) | Expand | 29 Nov 2026 |
| [RC XIV](CHANGELOG.md#rc-xiv) | Concise | 29 Nov 2026 |
| [RC XIII](CHANGELOG.md#rc-xiii) | Letters | 29 Nov 2026 |
| [RC XII](CHANGELOG.md#rc-xii) | Ring | 29 Nov 2026 |
| [RC XI](CHANGELOG.md#rc-xi) | Spring | 29 Nov 2026 |
| [RC X](CHANGELOG.md#rc-x) | Hinge | 29 Nov 2026 |
| [RC IX](CHANGELOG.md#rc-ix) | Motion | 29 Nov 2026 |
| [RC VIII](CHANGELOG.md#rc-viii) | Replisome | 29 Nov 2026 |
| [RC VII](CHANGELOG.md#rc-vii) | Polymerase | 29 Nov 2026 |
| [RC VI](CHANGELOG.md#rc-vi) | Modes | 29 Nov 2026 |
| [RC V](CHANGELOG.md#rc-v) | Clarity | 29 Nov 2026 |
| [RC IV](CHANGELOG.md#rc-iv) | Accuracy | 29 Nov 2026 |
| [RC III](CHANGELOG.md#rc-iii) | Life Cycle | 29 Nov 2026 |
| [RC II](CHANGELOG.md#rc-ii) | Builder | 28 Nov 2026 |
| [RC I](CHANGELOG.md#rc-i) | 3D Revamp | 28 Nov 2026 |

## License

Code distributed under the GNU General Public License v3.0 (GPL-3.0). 3D models keep their own Creative Commons licences (see Credits).

---

<p align="center"><sub><a href="https://github.com/Dray-Ashcroft/DecodeX">GitHub</a> · <a href="https://codeberg.org/Dray-Ashcroft/DecodeX">Codeberg</a> | Hosted on Cloudflare Pages</sub></p>
