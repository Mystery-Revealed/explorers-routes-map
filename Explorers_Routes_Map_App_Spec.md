# "Explorers' Routes Map" — App Specification
### Unit 2 Interactive App · *Common Build Standards apply (Pattern B — Standalone Widget)*

## 1. At a Glance
| **TEKS** | 7.2B, 7.1B (1519, 1718) | **Type** | Map + timeline-slider widget — single HTML, Pages, Wix |
|---|---|---|---|
| **Interaction** | Drag a timeline slider (1519 → 1821); routes and settlements draw themselves onto a Texas/Gulf map as the years pass; click any route or marker for a story card |

## 2. Content Inventory (slider events → story cards)
**1519 — Alonso Álvarez de Pineda:** first to map the Texas Gulf coast; a coastline appears on the map of the world. **1528–1536 — Cabeza de Vaca:** shipwreck at Galveston Island; eight years and a walking route arcing west to Mexico (link: "play his journey" → the game). **1541 — Coronado** crosses the Panhandle chasing golden-city rumors (rumors Cabeza de Vaca's tale helped start). **1685 — La Salle:** France's wrong turn — meant for the Mississippi, lands at **Matagorda Bay**, builds **Fort St. Louis**; the colony fails but wakes Spain up. **1690 — San Francisco de los Tejas:** Massanet's first East Texas mission, Spain's answer. **1716–1721 — the mission wave** returns east (Hidalgo, Margil). **1718 — San Antonio founded** (mission + presidio on the river; the future Alamo). **1721–1821 — Spanish Texas:** ranches, roads (El Camino Real), and the vaquero century, until Mexican independence in **1821**.

Each card: who · what · why it mattered, in three short sentences (Fable voice). Legend toggles: Spanish routes (red-gold), French (blue), settlements (⛪/🏰).

## 3. Build Notes
Data: `{events:[{year, type:'route'|'marker', path/point, title, card, color}]}`; slider reveals cumulatively so the "race for Texas" builds visually — the app's whole argument. Higgsfield: one parchment Gulf-of-Mexico base map + 4–5 small scene vignettes (Pineda's ship, the wreck, Fort St. Louis, a mission, 1718 San Antonio). Fable cards → Sonnet build (SVG paths animate on slider) → Pages → Wix. Pairs with Claim the Land as the study half.
