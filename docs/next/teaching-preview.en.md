# GeoDa Next 0.1 Teaching Preview

[简体中文](teaching-preview.md)

## Start a session

On an Apple Silicon Mac, open **GeoDa Next 0.1 Teaching Preview.app**. This local build is ad hoc signed and has not been notarized. For the Web version, run the following command from the unpacked folder and open [the local site](http://127.0.0.1:4173/) in Chrome with WebGPU enabled.

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory Web
```

The browser loads resources on demand. Before going offline, choose **Download for offline use** on the start screen or in **File**. Keep the server running and the tab open until **Ready for offline use** appears. Reopen the same address in the same browser profile. If you clear site storage, download again. Save your projects separately. Online basemaps and links to the books need an internet connection.

1. Start with the folder button **Open**. In **Connect to Data Source**, choose **Sample Data** and select **Guerry**. Expect 85 observations. Click **Table** to open the attribute table. Select Paris on the map and find key `75` in the table. Press Escape to clear the selection.
2. Open **Histogram** and choose `Litercy`. Select a bar and check the highlighted features on the map. Open **Scatter Plot** to choose a separate pair of variables. Use the **Map** menu to make a classified map. Double-click a legend entry to open **Legend Options**. Change **Color scheme** and verify that the selection stays intact.
3. To keep your work, use **File → Save Project** and choose a new name. Close the current project with **File → Close** before switching. Open **File → Open Project** or use **Open → File → Browse** to load an included project.
4. Open `Chicago.gda`. The two layers contain 77 community areas and 1,412 carjackings. The 207 selected November events span 55 areas. Change the selection, save a new project and open that copy on the other platform. Check both layers, the selection and table sort order. For a classic XML project, drop or browse for it under **Open → File** and supply the requested GeoJSON and weights files. A classic XML project and a GeoDa Next database can both have the extension `.gda`.

## Language, windows and tables

- Choose English or 简体中文 in **Open → Textbook**. In a project use **Preferences → System → Language → Apply**. Open Preferences with Command-comma on macOS or **File → Preferences** on the Web. **Classic HD** is the default for the 25 toolbar buttons. The other icon choices are **Original PNG** and **Modern**. These settings stay on this device.
- Right-click a result or use its **Options** button. Open maps in separate windows to compare them side by side. Conditional maps show multiple panels. In the main map, drag the legend header to move it or its divider to resize it.
- Double-click a table cell or press F2. Enter commits the value and Escape cancels. Use **Edit Variable Properties** to preview a type conversion. **Preferences → Data** sets the displayed decimal places for real columns with automatic precision. The default is six. A per-column setting takes priority. Editing still uses the original value.
- To preserve field types when exporting, enable **Create CSVT when saving CSV file**. **Save As** offers a per-export override. Extract the ZIP and keep the CSV, CSVT and any projection file together. Use a project file to preserve analysis windows and selections.
- Open **Help → Classroom Exercises** on desktop or [Classroom Exercises](http://127.0.0.1:4173/classroom.html) on the local server. The bilingual workbook covers both volumes in 33 chapters. Search by method, dataset or chapter. Try a task before revealing its check, then mark it complete. Progress belongs to the browser profile and site.

## Work with linked views and tables

Use **Shift+F10** on a focused window control for the context menu. Navigate with the arrow keys and press Escape to dismiss it. **Reopen** on the main result brings back a closed linked map. Use **Choose Intervals** for histograms, **Hinge** for box plots and **Smoother** for scatter plots or matrices.

- **Windows.** A layer can retain up to 16 configured analysis windows. Each map has its own classification and background. Multivariate plots, clustering and heat maps can restore automatically when the necessary fields exist and the layer has at most 1,000 rows and 32 input variables. Confirm larger jobs in their windows.
- **Time.** In Time Editor select an existing group and choose **Edit group…**. In a time scatter plot X starts fixed and Y follows the player. Picking a year fixes that axis. Use **Time Variable Options** to synchronize axes or keep a fixed scale.
- **Editing.** Shift+F2 opens the edit dialog. Control or Command plus Delete sets a missing value. Renaming a field updates dependencies. Resolve dependent time groups and plots before deleting a field or converting it to text.
- **Preview.** Calculator, Merge and Spatial Join show up to 100 rows per page. Use **Find key** and inspect changed, cleared and filled values before applying. **Select page** selects that page. Applying writes the entire result. Paging preserves random draws.
- **Undo.** Variable edits have a separate history from selections. Each layer keeps up to 20 edits subject to memory limits. Reopening or adding analysis fields clears edit history.

## Bundled projects

Open one project at a time. Start with a copy if you plan to save changes.

| Project | What to try |
| --- | --- |
| `Guerry-Teaching.gda` | Brush the connectivity histogram. Compare the same observations in PCA, K-Means and K-Medians. |
| `Ceara-Co-location.gda` | Compare the two unique-value maps with the co-location map. Both indicators equal one for 17 municipalities. |
| `Ceara-Cartogram.gda` | Compare the housing cartogram and its linked map. Use **Improve Cartogram** to refine the layout. |
| `Ceara-Map-Movie.gda` | Check frame 21 and the value 0.536. Toggle **Cumulative** to change which observations are selected. |
| `Ceara-Rates.gda` | Compare raw rates with empirical Bayes smoothing. Use **Save Rates** for values and **Save Categories** for class IDs. |
| `Oaxaca-Histogram.gda` | Inspect the seven intervals and statistics for `ppov_20`. |
| `Oaxaca-Linked.gda` | Compare the elevation map with the nine categories of `CATMAX20`. The first two groups contain 99 observations. |
| `Oaxaca-Correlations.gda` | Reorder the four matrix variables. Check all 12 off-diagonal plots. |
| `Oaxaca-Averages.gda` | Compare `pfood_20` for the 121 municipalities in Region 8 with the rest. |
| `ItalyBanks-HDBSCAN.gda` | Compare seven clusters with [Figure 20.18](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#implementation-25). Select group 5 to see 19 Sicilian banks. |
| `Oaxaca-Local-Moran.gda` | Compare the significance and cluster maps. Select High-High to find 40 areas. |
| `Oaxaca-Conditional-Moran.gda` | Select a panel heading and check the linked selection. The example starts with 999 permutations. |
| `Oaxaca-Compare-Moran.gda` | Inspect overlap and cross-tabulate the two local statistics. |
| `Oaxaca-Compare-Rates.gda` | Compare local results for raw and smoothed rates. |
| `Chicago-Bivariate-Moran.gda` | Swap `ChldPvt14` and `EP_CROWD` and compare the direction of association. |
| `Chicago-Multivariate-Geary.gda` | Brush observations in parallel coordinates and locate them on the map. |
| `Chicago-Neighbor-Match.gda` | Select **2 (10)** to find ten areas with two matching neighbors. The optional linked map opens in its own window. |

Use [Volume I](https://lanselin.github.io/introbook_vol1/) for the original figures. When the optional NYC folder is present, its six additional projects and source information are listed in `NYC/source.json`.

## Reproduce selected textbook figures

**Ceará.** In **Map → Co-location Map**, select comparable integer fields. Choose **Set up Co-locations** to edit the legend. Excluded matches go to Others. Use **Open Unique Values Map** for each source and **Save Categories** for codes. In Map Movie the two existing maps follow the same selection. Frame 21 shows record 14 at 0.536. Enter a threshold and press **Go**. Ascending order includes values at or below the displayed cutoff and descending order includes values at or above it. Reopening pauses the player.

**ItalyBanks.** In HDBSCAN, toggle **Classic GeoDa tie order** to compare equal-length edges. **GeoDa legacy scores** controls branch scoring independently.

**Oaxaca.** Choose **Compare Maps → Compare Cluster Maps**. Switch to significance maps in **Map Display**. Inspect **Overlap**, then select a **Cross Table** cell and expand **Inspect selected records** for raw values, lags and p-values. Under **Save & Export**, save both sets of results to the table or export both maps with legends. The initial 999 permutations differ from the book’s 99,999.

**Chicago.** For bivariate Moran, compare both directions with six neighbors in EPSG:3435 and a 0.01 threshold. For [multivariate Local Geary](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#fig:multiLGpcp), set 99,999 permutations, run and apply a Bonferroni correction at 0.01. Among 23 positive associations, select Mutual group 2 under **Connected Cores**. For [Neighbor Match](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#local-neighbor-match-and-multivariate-local-geary), open Multivariate Local Geary as the linked map and use the same permutation count and correction. Inspect the four **Match only** sites. Switch between geographic and attribute rankings. The top six are bold. Settings above 9,999 permutations require a manual run on reopening.

**Optional NYC projects.** Use `NYC-Periods.gda` for fixed breaks across years, `NYC-Backgrounds.gda` for basemaps and `NYC-Matrix.gda`, `NYC-Scatter.gda`, `NYC-Bubble.gda` and `NYC-Space.gda` for multivariate exploration.

## Scope and automation

This preview is for small classes. Windows and Linux desktop runs, the 24-window stress test and classroom feedback are still pending. Keep backups of the input data.

Desktop MCP is opt-in. A connected client can read the active data, change selections and edit tables. Start the app from the unpacked folder with the command below. Configure the client to run Node 24 with the absolute path to `Contents/Resources/app/tools/map-mcp.mts` inside the app. A browser with WebMCP support can discover tools on the page. See `tools.json` for the desktop tool schemas and `preview.json` for package checksums.

```sh
"./GeoDa Next 0.1 Teaching Preview.app/Contents/MacOS/GeoDa Next" --map-mcp
```
