<h1 align="center">EnCode DeCodex Changelog</h1>

<p align="center">
  <a href="#rc-xvii">RC XVII</a> ·
  <a href="#rc-xvi">RC XVI</a> ·
  <a href="#rc-xv">RC XV</a> ·
  <a href="#rc-xiv">RC XIV</a> ·
  <a href="#rc-xiii">RC XIII</a> ·
  <a href="#rc-xii">RC XII</a> ·
  <a href="#rc-xi">RC XI</a> ·
  <a href="#rc-x">RC X</a> ·
  <a href="#rc-ix">RC IX</a> ·
  <a href="#rc-viii">RC VIII</a> ·
  <a href="#rc-vii">RC VII</a> ·
  <a href="#rc-vi">RC VI</a> ·
  <a href="#rc-v">RC V</a> ·
  <a href="#rc-iv">RC IV</a> ·
  <a href="#rc-iii">RC III</a> ·
  <a href="#rc-ii">RC II</a> ·
  <a href="#rc-i">RC I</a>
</p>

---

## Release Summary

| Release | Title | Date | Highlights |
|---|---|---|---|
| RC XVII | EnCode | 29 Nov 2026 | Renamed EnCode DeCodex; single-file build |
| RC XVI | Polymerase II | 29 Nov 2026 | RNA polymerase II and TFIIB in Transcription; credits card; one font; bug fixes |
| RC XV | Expand | 29 Nov 2026 | Status card expands to show the full message and collapses back |
| RC XIV | Concise | 29 Nov 2026 | Structure tab in short bullet points; full screen works on every phone |
| RC XIII | Letters | 29 Nov 2026 | Sequence letters sit on their own bases; strand names at each 5′ end |
| RC XII | Ring | 29 Nov 2026 | DnaB helicase as a six-subunit ring on the lagging-strand template |
| RC XI | Spring | 29 Nov 2026 | No overlapping labels; larger, spring-driven enzyme motion |
| RC X | Hinge | 29 Nov 2026 | Enzyme parts swing on hinges, out of step, clearly visible |
| RC IX | Motion | 29 Nov 2026 | Polymerase subunits and domains move with each base added |
| RC VIII | Replisome | 29 Nov 2026 | Pol III copies, primase primes, Pol I swaps primers, ligase seals nicks, base by base |
| RC VII | Polymerase | 29 Nov 2026 | 3D DNA polymerase adds bases one by one in Replication |
| RC VI | Modes | 29 Nov 2026 | Helix, Replication, Transcription, Builder modes; strand selector; two-sided labels |
| RC V | Clarity | 29 Nov 2026 | Two views, quieter labels |
| RC IV | Accuracy | 29 Nov 2026 | Science audit fixes, RNA primers, Class 11 nucleotide facts, molecular surface textures |
| RC III | Life Cycle | 29 Nov 2026 | Lesson, focus, mutations, replication, translation, real H-bond atoms |
| RC II | Builder | 28 Nov 2026 | Three views: Normal, Molecular, Builder with real base molecules |
| RC I | 3D Revamp | 28 Nov 2026 | Full 3D rebuild, four DNA models, live transcription, sequence editor |

---

## RC XVII

**EnCode** · 29 Nov 2026

| Area | Change |
|---|---|
| Name | App renamed EnCode DeCodex, subtitle Interactive 3D DNA Simulator, across the app, credits card, page title, README and changelog |
| Credits | Role titled Concept and Science |
| README | Rewritten: summary table, six new screenshots, updated modes, controls, concepts and offline use |
| Text | Transcription steps name RNA polymerase II and TFIIB |
| Fix | Builder ignores anything other than A, T, G or C |
| Single file | `tools/build_single.py` merges HTML, CSS, JS and every 3D model into one `EnCode-DeCodex.html` that opens offline from disk (Three.js still loads from the CDN) |

---

## RC XVI

**Polymerase II** · 29 Nov 2026

| Area | Change |
|---|---|
| Transcription | RNA polymerase II (yeast, PDB 1R5U, wgDNA, CC BY 4.0) replaces the plain bubble shape |
| Parts | Split into clamp, jaw, stalk, core and TFIIB; clamp, jaw and stalk move with each ribonucleotide added |
| TFIIB | Sits in the enzyme at initiation, then leaves once the RNA chain is a few bases long |
| Placement | Enzyme rides beside the bubble, opposite the new mRNA, so the opened bases stay visible |
| Status | Initiation and elongation messages name TFIIB and RNA polymerase II |
| Credits | © beside the title opens a glass card with the team, every 3D model author and licence, and libraries; role titled Concept and Science |
| Font | IBM Plex Sans everywhere; IBM Plex Mono and Roboto removed |
| Labels | Floating labels also avoid the status card |
| Fix | Lesson could fail to open when called without a step number |
| Fix | Keyboard handler error when a key event came from the page itself |
| Size | RNA Pol II model reduced from 13.7 MB to 0.8 MB |

---

## RC XV

**Expand** · 29 Nov 2026

| Area | Change |
|---|---|
| Status card | Shows one line when collapsed; tap it to read the full message, tap again to collapse |
| Chevron | Appears only when the message is longer than one line, and flips when open |
| Memory | The open or closed choice is kept as messages change during a process |
| Access | Works with Enter or Space from the keyboard |

---

## RC XIV

**Concise** · 29 Nov 2026

| Area | Change |
|---|---|
| Structure tab | Every card rewritten as short bullet points; tables trimmed to key values |
| Full screen | Uses the browser's full screen where allowed; otherwise the 3D stage fills the window (iPhone Safari, embedded previews) |
| Exit | Tap the same button or press Esc to leave full screen |
| Buttons | Control buttons slightly smaller on narrow phones, so all of them fit on one row |

---

## RC XIII

**Letters** · 29 Nov 2026

| Area | Change |
|---|---|
| Letters | Each base carries its own letter in a small chip of its colour, so every letter is tied to its base as the helix turns |
| Columns | Side letter columns removed; the full sequence remains in the Inspect panel |
| Strand names | Strand names sit at each 5′ end (Coding 5′, Template 5′) with 3′ at the other end, coloured like their backbone |
| Selector | No header overlaps the Both / Coding / Template buttons |
| Depth | Letters on the far side of the helix fade, so the near pairs read first |
| mRNA | Transcription uses the same on-base letters |

---

## RC XII

**Ring** · 29 Nov 2026

| Area | Change |
|---|---|
| Helicase | Plain torus replaced by DnaB: a ring of six subunits in two tiers (C-terminal motor ring, N-terminal collar) |
| Position | The ring encircles the lagging-strand template at the fork and moves 5′ → 3′ along it |
| Motion | The ring turns and its subunits grip the strand in sequence, a staircase that walks round the ring |
| Text | Process steps and status line describe DnaB; Models card notes it is drawn by the app |
| Not used | The supplied eIF4E–eIF4G GLB is a translation cap-binding complex, not a helicase, so it was not used for DnaB |

---

## RC XI

**Spring** · 29 Nov 2026

| Area | Change |
|---|---|
| Labels | Overlapping labels are pushed apart on screen every frame; strand tags shortened to Leading strand and Lagging strand and anchored outward; Helicase label moved beside the fork |
| Amplitude | Subunit and domain swings raised to about 30 to 50 degrees |
| Springs | Each part follows its target through a damped spring, so it lags, overshoots slightly and settles |
| Sway | Parts also sway slightly off their main hinge axis |
| Breathing | Idle motion uses non-repeating noise instead of a single sine wave |

---

## RC X

**Hinge** · 29 Nov 2026

| Area | Change |
|---|---|
| Pivots | Each subunit and domain now swings from a hinge where it joins the enzyme core, not about its own centre |
| Amplitude | Swings raised to about 17 to 32 degrees, so part motion is visible at classroom distance |
| Timing | Parts follow one another with small delays instead of moving in lock-step |
| Idle | Every part keeps a slow independent breathing motion between cycles |
| Clamp | Beta clamp slides and twists around the DNA axis |

---

## RC IX

*Motion · 29 November 2026*

**Added**
- DNA polymerase III moves part by part: the alpha subunit closes on each incoming nucleotide and reopens to step on, the epsilon proofreading subunit swings, theta drifts with it and the beta clamp slides one step along the DNA.
- DNA polymerase I moves domain by domain: its three domains close around the DNA for each base swapped.
- Motion is timed to each base addition, so one closing and reopening matches one base added.

**Changed**
- Pol III split into four subunits (106 KB) and Pol I into three domains (1.8 MB) by `tools/prepare_enzymes.mjs`.

---

## RC VIII

*Replisome · 29 November 2026*

**Changed**
- Replication rebuilt base by base with the correct enzyme at each step:
  - Primase lays a 2-nt RNA primer at the 5′ end of the leading strand and of every Okazaki fragment (uracil in place of thymine).
  - DNA polymerase III (new 3D model, shown without its bound DNA) extends each primer one base at a time, 5′ → 3′: toward the fork on the leading strand, away from it on the lagging strand.
  - DNA polymerase I (Klenow model, moved from synthesis) then swaps each primer base for DNA, one base at a time.
  - DNA ligase seals the remaining nick; the backbone gap visibly closes.
- Backbones are drawn only between covalently joined bases, so gaps between fragments and nicks are visible until sealed.
- Process tab counts bases added to each strand and RNA primer bases left.

**Fixed**
- Every new base is verified complementary to the template base it faces; both new strands end as one continuous backbone with no RNA left.

---

## RC VII

*Polymerase · 29 November 2026*

**Added**
- DNA polymerase I (Klenow fragment) 3D model in Replication: one on the leading strand, one on the lagging strand.
- Base-by-base synthesis: each polymerase steps to the next template base and one nucleotide snaps in. The leading-strand polymerase follows the fork; the lagging-strand polymerase works away from the fork and moves to each new Okazaki fragment.
- Live counter of bases added to each new strand in the Process tab.

**Changed**
- Replication runs slightly slower (1.3 bp per second) so each addition can be followed.
- Polymerase model compressed from 13 MB to 3.2 MB (meshes merged, quantized).

---

## RC VI

*Modes · 29 November 2026*

**Changed**
- Four modes in the top bar: Helix (renamed from Normal), Replication, Transcription and Builder. Replication and Transcription start when chosen; translation follows transcription in the same mode.
- Process tab appears only in Replication and Transcription and shows that mode's steps.
- Sequence letters in two columns: coding strand on the left, template strand on the right, each headed with its strand name and direction.
- Builder sends a finished strand straight to Transcription.

**Added**
- Strand selector in Helix mode: Both, Coding or Template. A single strand is shown on its own with a letter beside every nucleotide, reading 5′ → 3′ or 3′ → 5′ down the strand.

---

## RC V

*Clarity · 29 November 2026*

**Changed**
- Two views: Normal and Builder. The Molecular view, its model and its lesson step were removed (the lesson now has nine steps).
- Sequence labels moved off the molecule: one label per base pair (e.g. A·T) in a tidy column beside the helix that follows rotation, and mRNA letters on the outer side of its backbone, so no base or label is ever hidden.
- Quieter labels: plain text with a soft shadow instead of boxed chips; 5′/3′ marks fade on the far side of the helix.
- Measurement labels sit beside their guide lines instead of over the helix.

---

## RC IV

*Accuracy · 29 November 2026*

**Fixed**
- Helix numbers: textbook (NCERT) values of 10 bp, 3.4 nm and 36° per turn shown alongside the measured 10.5 bp, 3.6 nm and 34.3° used by the 3D model; the measure label no longer pairs 10.5 bp with 3.4 nm.
- G–C stability: now credits base stacking as well as the third hydrogen bond.
- Anticodons are labelled 3′ → 5′ so each base lines up with its codon.
- Mutations and codon positions follow the reading frame from the first AUG; changes before the start codon or after the stop codon are reported as outside the gene, and a new upstream AUG is flagged.
- G–T mismatch text mentions the weak wobble pair and its repair.
- Lesson wording: tRNAs, not codons, bring amino acids.

**Added**
- RNA primers in replication: the leading strand and each Okazaki fragment start from a primer (violet) that is replaced by DNA before ligase seals the strand.
- Structure tab: nucleoside and nucleotide (N-glycosidic, phosphoester and phosphodiester bonds) and a DNA vs RNA comparison.
- Molecular surface finish: procedural surface texture with soft sheen on every part, and a rim light.

---

## RC III

*Life Cycle · 29 November 2026*

**Added**
- Lesson mode: a ten-step guided tour with camera moves (helix, backbone, base pairs, grooves, atoms, builder, replication, transcription, translation, mutations).
- Focus mode: tapping a base pair zooms in and dims the rest of the helix; tap empty space or press Esc to leave.
- Mutation tool: change any base and see the codon and amino acid change, labelled silent, missense, nonsense, stop lost or start lost; restore the original in one tap.
- Replication: helicase opens a fork, the leading strand grows continuously and the lagging strand in Okazaki fragments, DNA ligase seals them, ending with two half-old, half-new helices.
- Translation: the ribosome reads codons from the first AUG, tRNAs with anticodons bring amino acids, and the protein is released at the stop codon.
- Processes tab with steps, controls and live readouts for replication, transcription and translation, including anticodons and the protein sequence.
- Builder hydrogen bonds now run between the real donor hydrogens and acceptor atoms (A·N6–H···O4·T, A·N1···H–N3·T, and the three G–C bonds), marked blue and red.
- mRNA in transcription uses real base molecules, including uracil.

**Changed**
- Base molecules are prepared offline (`tools/prepare_bases.py`): real size, oriented to their pairing edge, glycosidic hydrogen removed.

---

## RC II

*Builder · 28 November 2026*

**Changed**
- Reduced to three views: Normal (base-pair helix), Molecular (atomic model) and Builder.
- Base-Pair Model renamed Normal view; Atomic Model renamed Molecular view.
- Minimal interface: round Material 3 style icon buttons on frosted glass in a side rail (bottom row on phones), with tooltips instead of text labels.
- Base letters and the colour key are now off by default and toggled from the rail; controls that do not apply to a view are hidden.
- Builder uses round A, T, G, C buttons and shorter prompts.

**Added**
- Builder view: attach adenine, thymine, guanine and cytosine molecules (3D GLB) one pair at a time on a ghost helix.
- Builder backbone taken from the realistic DNA fragment model: its beaded sugar–phosphate strands are bent onto the B-DNA path and grow with each nucleotide.
- Complementary pairs lock in with animated hydrogen bonds; mismatches bounce off with the reason (purine–purine too wide, pyrimidine–pyrimidine too narrow, A–C and G–T wrong hydrogen-bond pattern).
- Builder stats (pairs, G–C count, H-bonds, mismatches), Auto-pair, Undo, Clear and keyboard input (A, T, G, C, U).
- Send a built strand of 6 or more pairs to the Normal view for transcription.
- Element-coloured base molecules with carbon tinted by base.

**Removed**
- Cartoon and Ball & Stick views and their models.

---

## RC I

*3D Revamp · 28 November 2026*

**Changed**
- Rebuilt the app from a 2D canvas drawing into a Three.js 3D scene with orbit, zoom and pan.
- Split the single `index.html` into `index.html`, `css/style.css` and `js/app.js`.
- New split-screen layout for laptop, tablet and smart panel; stacked layout on phones.
- Typography moved to IBM Plex Sans with Roboto fallback; emoji icons replaced with line icons.

**Added**
- Base-Pair Model generated from the sequence with B-DNA geometry: 10.5 bp per turn, 0.34 nm rise, 2 nm diameter, major and minor grooves.
- Purines drawn as fused double rings and pyrimidines as single rings, with dashed hydrogen bonds (2 for A–T, 3 for G–C).
- Three GLB views: Cartoon, Ball & Stick (with its rotation animation) and Atomic (coloured by element).
- Tap a base pair to inspect bases, ring type, hydrogen bonds and codon position.
- Measure overlay for pitch, diameter, rise per base pair and both grooves.
- 3D transcription: RNA polymerase opens a bubble, ribonucleotides pair with the template strand, and the mRNA is released as the DNA rewinds.
- Transcription tab with live strands, steps and codon to amino acid readout.
- Sequence editor (6 to 30 bases), random gene generator and live Chargaff composition check.
- Keyboard shortcuts and full-screen mode.

**Fixed**
- Base pairs are no longer limited to one fixed 10 bp turn.

---

<p align="center"><sub><a href="README.md">README</a> · <a href="https://decodex.stark-kodex.workers.dev">Launch the Simulator</a></sub></p>
