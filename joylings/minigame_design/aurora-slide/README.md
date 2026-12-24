# 極光滑行｜聖誕送禮

十關單人益智遊戲。移動企鵝和北極熊，幫聖誕老公公把雪橇停在收禮人的小屋。滑過小屋或讓同伴停在小屋都不算送到。

## 開始玩

[第十四週課程](https://scozirge.github.io/classroom/#fourteenth-course) · [開始遊戲](https://scozirge.github.io/aurora-slide/) · [老師答案版](https://scozirge.github.io/aurora-slide/?tip=true)

- 可以直接用瀏覽器開啟 `index.html`。遊玩時不需要安裝套件或連網。
- 執行 `npm start` 會在本機開啟 [遊戲](http://127.0.0.1:18133/) 和 [老師答案版](http://127.0.0.1:18133/?tip=true)。
- 執行 `npm run build` 可產生單一檔案 `dist/極光滑行.html`。複製這個檔案到教室電腦即可離線使用。`dist/h5/` 是分檔版本。
- 一般版從第 1 關開始。成功送達禮物就能開啟下一關，隨時能回玩已通過的關卡。重玩舊關卡不會影響已開放的進度。
- 在網址加上 `?tip=true` 進入老師解答版，可自由選擇十關。棋盤下方會用綠色標出最短解中已完成的步驟。偏離最短解時，按「重來」可回到起點。
- 一般版的進度、分數和最佳步數存在該瀏覽器的 `aurora-slide-v8`，老師版另存於 `aurora-slide-v8-teacher`。兩版共用音效開關。
- 一般版會沿用舊存檔的總分和適用的成績。第七版十關地圖相同，第四至六版沿用前九關，更早的版本沿用前六關。若舊存檔曾經跳過未完成的關卡，會回到第一個未過關的起點，不扣分。後面的成績仍保留，依序通關後就能查看。舊存檔保留。

## 操作與計分

點角色，再點箭頭或沿路的圓點。也可以直接朝想走的方向滑動角色。鍵盤用數字鍵選角色，方向鍵或 WASD 移動，Z 或退格鍵退一步。

| 鍵 | 角色 | 走法 |
|---|---|---|
| 1 | 雪橇 | 沿直線滑到樹、同伴或邊界前停下，停在小屋就過關。 |
| 2 | 企鵝 | 和雪橇一樣直線滑行，能幫雪橇擋住去路。 |
| 3 | 北極熊 | 一次只走 1 格，可以停在空地上。 |

- 點左上角選關。小鎖表示還沒開放，打勾或星星表示已通過。
- 中央顯示已走步數與上限。點這裡可查看最少步數、報步挑戰。
- 右上角可退一步、重來或點「⋯」查看分數、最佳步數、玩法與音效。

- 滑一次或走一格都算一步，沒有移動就不計步。雪橇和同伴共用步數。
- **直接玩**可退一步、重來。步數用完仍可退回去試。成功加 1 分，失敗不扣分。
- **報步數**可在最少步數到當關上限之間選擇。開始挑戰會回到起點。出發前可以改報，出發後不能退步。在報出的步數內讓雪橇停在小屋就成功。報最少步並成功加 3 分，其餘成功加 2 分。用完仍沒到或出發後確認放棄，扣 1 分。
- 每局只結算一次，重玩可以再得分。每關最佳成績取所有成功局中最少的實際步數。選關頁的星星表示已用最少步過關。
- 兩人共用電腦時可讓一人預測停點和下一步，另一人操作雪橇和同伴，過關後交換。

## 十關設計

| 關卡 | 棋盤 | 可移動角色 | 最少步數 | 一般上限 |
|---|---|---|---:|---:|
| 1 | 6 × 6 | 雪橇 | 2 | 4 |
| 2 | 6 × 6 | 雪橇 | 3 | 5 |
| 3 | 7 × 7 | 雪橇 | 4 | 6 |
| 4 | 7 × 7 | 雪橇、企鵝 | 5 | 7 |
| 5 | 8 × 8 | 雪橇、企鵝 | 6 | 8 |
| 6 | 8 × 8 | 雪橇、企鵝 | 7 | 8 |
| 7 | 6 × 6 | 雪橇、北極熊 | 3 | 5 |
| 8 | 7 × 7 | 雪橇、北極熊 | 4 | 6 |
| 9 | 7 × 7 | 雪橇、企鵝、北極熊 | 4 | 6 |
| 10 | 8 × 8 | 雪橇、企鵝、北極熊 | 10 | 11 |

第六、十關可以比最少步數多走 1 步，其他關卡可以多走 2 步。只要過關就能解鎖下一關，無須達到最少步數。

- 第 1～3 關先觀察樹和邊界，練習預測停點。
- 第 4～6 關讓企鵝移到合適的位置，幫雪橇停下。
- 第 7 關先選好北極熊，從兩個方向中挑一個。自己決定走幾格，再點雪橇出發。
- 第 8 關北極熊要繞過樹，幫雪橇停在轉彎處。牠和雪橇各要轉一次彎。
- 第 9 關企鵝回來了。請企鵝幫雪橇轉彎，再讓北極熊幫雪橇停在小屋。
- 第 10 關的最短解只有一種。先讓企鵝幫雪橇轉彎，再讓北極熊分兩次換位置，接住滑過小屋又折返的雪橇。老師版可逐步對照。

## 維護與驗證

- `levels.js` 保存十張固定地圖、最少步數、上限及解法。`game.js` 處理各角色的移動、步數、計分與讀檔。`app.js` 處理輸入及畫面。
- `npm test` 另用廣度優先搜尋檢驗十題最短解。第九關有三種最短走法，其餘各關各有一種。固定任何一位在場同伴時，當關都無法在一般上限內完成。另驗證後四關都能剛好用完一般上限過關。實際難度仍需學生試玩。
- `npm run test:browser` 使用 Playwright 和 Chrome，啟動獨立的本機測試伺服器與新瀏覽器環境。若 Playwright 未安裝在專案內，可用 `PLAYWRIGHT_PATH` 指向既有模組。可用 `CHROME_PATH` 指定瀏覽器。測試涵蓋滑動、鍵盤、十關、計分、進度、橫直向排版、答案版及單檔離線遊玩。

## 課堂發布

執行 `npm test`、`npm run test:browser` 和 `npm run build`。將 `dist/h5/` 的內容放入 `scozirge/scozirge.github.io` 的 `main` 分支 `aurora-slide/`。由 [Hatchbeasts](../hatchbeasts/README.md) 建置課堂目錄，保留站上其他遊戲。上線後從目錄首個遊戲按鈕與第十四週課程卡確認能進入遊戲，另行驗證老師答案版。

## 顯示與美術

聖誕老人背著禮物袋。雪橇停在小屋時，每一關都顯示「成功送達禮物!」。十關全過時，會在同一個視窗顯示「十關都過了！」。

執行 `npm run looks` 開啟[造型挑選頁](http://127.0.0.1:18134/)，並產生離線檔 `dist/聖誕造型挑選.html`。可選整套或分別點圖案，再按「放到棋盤試玩」。試玩使用獨立的老師版，從第九關開始，進度只在預覽視窗中保存。候選圖案和挑選頁不會打包進學生版。

以 1600 × 1200 和 800 × 600 為主要測試尺寸。一般模式利用視窗剩餘高度縮放棋盤，不需要捲動。瀏覽器測試會用這兩種尺寸分別完成十關，並檢查常見筆電尺寸、手機橫放及直放。另以 Chrome 模擬 CPU 降速 4 倍測試一般操作，並未實測特定舊筆電的幀率。

聖誕老公公、雪橇、同伴、小屋、松樹、冰面反光與操作圖示均為 `art.js` 的原創 SVG。遊戲閒置時沒有循環動畫。公開版載入一張約 198 KiB 的靜態 WebP。離線版與造型挑選頁內嵌同一張圖。

### 聖誕山谷背景

[聖誕山谷](assets/christmas-valley.webp) 以內建 imagegen 產生，再用 `cwebp -q 88 -m 6 -sharp_yuv` 轉檔。輸入圖片僅供線條、色彩和山景氣氛參考。以下為生成提示詞。

```text
Use case: illustration-story
Asset type: wide 3:2 landscape background painting for an original children's Christmas sliding puzzle. One borderless, text-free 2D cartoon environment, edge to edge.
The provided image is a reference for the hand-inked linework, flat colors and blue mountain atmosphere only. Draw a brand new Scandinavian winter valley on Christmas Eve. No people, no animals, no lettering, logos, posters, frames, interface or grid.
Composition: The main play board will cover most of the center, so put the most charming details on BOTH OUTER EDGES, extending to the image edges. At far left and right, cozy red timber cottages have very thick snowy roofs, honey-colored windows, wreaths and tiny festive lights. Flank the outside edges with tall irregular dark teal firs laden with scalloped snow and a few warm strings of colored Christmas lights. Low snowy drifts and sprigs along the two bottom corners. Behind them, layered high indigo mountains with snow caps on either side, sloping into the distance towards the center. Center and bottom middle are a broad quiet pale blue frozen lake with a few pen strokes. TOP band is a deep ink-blue twilight sky with a slim golden crescent near the top left, a few little four-pointed golden stars and small snow dots.
Style: classic European comic-book cartoon background art, very clear simple silhouetted shapes, lightly wobbly thin dark contour lines of varied width, spare hand-drawn broken hatch marks, matte flat cel color blocks in a limited palette of dusky cobalt, petrol teal, muted arctic blue and cream snow, hot vermilion reds and warm amber accents. Cozy, magical and crisp. Avoid realistic lighting, visual noise, airbrush, watercolor, painterly texture, 3D rendering and glossy surfaces.
```

### 舊版背景留存

舊版的 [assets/aurora.webp](assets/aurora.webp) 用內建 imagegen 產生，以 cwebp 壓縮為 WebP。以下為原始提示詞。

```text
Use case: illustration-story
Asset type: wide 16:9 full-bleed winter landscape background plate for a children's ice sliding puzzle game.
Paint an ORIGINAL enchanting alpine winter night in a polished hand-painted 2D storybook game style, clear rounded graphic silhouettes, soft stylized gouache texture. Wide panoramic view across a serene flat blue frozen lake. Deep midnight indigo sky with tiny star glints and sweeping translucent turquoise and mint aurora ribbons streaming diagonally across the top third. Layered snowy mountains in pale periwinkle and deep forest at the distant horizon. Rich snow-covered pine boughs, soft drifts and dark blue spruces frame the far left and right edges and bottom corners. One tiny inviting snowy red log cabin with golden window light on the far right bank at about 92% of the width. A few small warm lantern glints on the left, delicate scattered snowflakes. Magical, cozy, crisp and cinematic, with saturated cool blues, midnight teal, soft purple shadows and very small warm accents.
Composition: the outer margins of the image will be the most visible. Keep the entire middle half calm and simple, open vista, blue water reflecting the sky with broad horizontal brush streaks. NO central subject or island, no characters, no animals, no big moon, no text, numbers, grid, UI, puzzle board, borders, logo or watermark. Background painting only.
```
