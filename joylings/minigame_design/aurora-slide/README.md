# 極光滑行｜聖誕送禮

十關單人益智遊戲。讓聖誕老公公駕雪橇停在收禮人的小屋。善用企鵝、北極熊和雪兔幫雪橇停在剛好的位置。滑過小屋或讓同伴停在小屋都不算送到。

## 開始玩

[第十四週課程](https://scozirge.github.io/classroom/#fourteenth-course) · [開始遊戲](https://scozirge.github.io/aurora-slide/) · [老師答案版](https://scozirge.github.io/aurora-slide/?tip=true)

- 可以直接用瀏覽器開啟 `index.html`。遊玩時不需要安裝套件或連網。
- 執行 `npm start` 會在本機開啟 [遊戲](http://127.0.0.1:18133/) 和 [老師答案版](http://127.0.0.1:18133/?tip=true)。
- 執行 `npm run build` 可產生單一檔案 `dist/極光滑行.html`。複製這個檔案到教室電腦即可離線使用。`dist/h5/` 是分檔版本。
- 在網址加上 `?tip=true` 可看起點的最短解，棋盤下方的路線會用綠色標出已完成的相同步驟。偏離最短解時，按「重來」可回到起點。
- 進度、分數與各關最佳步數保存在該瀏覽器的 `aurora-slide-v2`，音效開關另存。不同瀏覽器、網址或本機檔案的進度可能各自獨立。老師版與相同來源的一般版共用進度。
- 第一次讀取 `aurora-slide-v1` 時，沿用總分、目前關卡和前六關符合新上限的最佳成績。進行中的前六關若仍能繼續或已過關，可沿用原走法。第七至十關換了地圖，要從該關起點再玩，不會扣分。舊存檔保留。

## 操作與計分

點角色，再點箭頭或沿路的圓點。也可以直接朝想走的方向滑動角色。鍵盤用數字鍵選角色，方向鍵或 WASD 移動，Z 或退格鍵退一步。

| 鍵 | 角色 | 走法 |
|---|---|---|
| 1 | 雪橇 | 沿直線滑到樹、同伴或邊界前停下，停在小屋就過關。 |
| 2 | 企鵝 | 和雪橇一樣直線滑行，能幫雪橇擋住去路。 |
| 3 | 北極熊 | 一次只走 1 格，可以停在空地上。 |
| 4 | 雪兔 | 一次跳 2 格，可越過樹或同伴，落點不能有樹或其他角色。 |

- 左上角點關卡可選第 1～10 關。
- 中央顯示已走步數與上限。點這裡可查看最少步數、報步挑戰。
- 右上角可退一步、重來或點「⋯」查看分數、最佳步數、玩法與音效。

- 滑一次、走一格或跳兩格都算一步，沒有移動就不計步。雪橇和同伴共用步數。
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
| 7 | 9 × 9 | 雪橇、企鵝、北極熊 | 8 | 9 |
| 8 | 9 × 9 | 雪橇、企鵝、雪兔 | 8 | 9 |
| 9 | 10 × 10 | 雪橇、企鵝、北極熊、雪兔 | 9 | 10 |
| 10 | 10 × 10 | 雪橇、企鵝、北極熊、雪兔 | 10 | 10 |

前五關可以比最少步數多走 2 步，第六至九關可多走 1 步。第十關只有一條 10 步的過關路線。各關可以自由選擇。

- 第 1～3 關先觀察樹和邊界，練習預測停點。
- 第 4～6 關讓企鵝移到合適的位置，幫雪橇停下。
- 第 7 關讓北極熊走到小屋旁，接住折返的雪橇。
- 第 8 關用雪兔改變企鵝的停點，再跳過樹幫雪橇轉彎。
- 第 9 關三位同伴一起幫忙。最短走法要讓雪兔跳過北極熊。
- 第 10 關要讓雪兔跳過樹，還要讓北極熊先後在兩處擋住雪橇。

## 維護與驗證

- `levels.js` 保存十張固定地圖、最少步數、上限及解法。`game.js` 處理各角色的移動、步數、計分與讀檔。`app.js` 處理輸入及畫面。
- `npm test` 另用廣度優先搜尋檢驗十題最短解。每題的最短操作序列都只有一種，固定任何一位在場同伴時，當關都無法在一般上限內完成。第八和第十關另檢查雪兔若無法越過障礙，就無法在步數內通關。實際兒童難度仍需試玩。
- `npm run test:browser` 使用 Playwright 和 Chrome，啟動獨立的本機測試伺服器與新瀏覽器環境。若 Playwright 未安裝在專案內，可用 `PLAYWRIGHT_PATH` 指向既有模組。可用 `CHROME_PATH` 指定瀏覽器。測試涵蓋滑動、鍵盤、十關、計分、進度、橫直向排版、答案版及單檔離線遊玩。

## 課堂發布

執行 `npm test`、`npm run test:browser` 和 `npm run build`。將 `dist/h5/` 的內容放入 `scozirge/scozirge.github.io` 的 `main` 分支 `aurora-slide/`。由 [Hatchbeasts](../hatchbeasts/README.md) 建置課堂目錄，保留站上其他遊戲。上線後從目錄首個遊戲按鈕與第十四週課程卡確認能進入遊戲，另行驗證老師答案版。

## 顯示與美術

以 1600 × 1200 和 800 × 600 為主要測試尺寸。一般模式利用視窗剩餘高度縮放棋盤，不需要捲動。瀏覽器測試會用這兩種尺寸分別完成十關，並檢查常見筆電尺寸、手機橫放及直放。另以 Chrome 模擬 CPU 降速 4 倍測試一般操作，並未實測特定舊筆電的幀率。

聖誕老公公、雪橇、同伴、房屋、松樹與操作圖示均為 `art.js` 的原創 SVG。遊戲閒置時沒有循環動畫。遊戲本體和離線單檔不載入背景圖片。

### 舊版背景留存

舊版的 [assets/aurora.webp](assets/aurora.webp) 用內建 imagegen 產生，以 cwebp 壓縮為 WebP。以下為原始提示詞。

```text
Use case: illustration-story
Asset type: wide 16:9 full-bleed winter landscape background plate for a children's ice sliding puzzle game.
Paint an ORIGINAL enchanting alpine winter night in a polished hand-painted 2D storybook game style, clear rounded graphic silhouettes, soft stylized gouache texture. Wide panoramic view across a serene flat blue frozen lake. Deep midnight indigo sky with tiny star glints and sweeping translucent turquoise and mint aurora ribbons streaming diagonally across the top third. Layered snowy mountains in pale periwinkle and deep forest at the distant horizon. Rich snow-covered pine boughs, soft drifts and dark blue spruces frame the far left and right edges and bottom corners. One tiny inviting snowy red log cabin with golden window light on the far right bank at about 92% of the width. A few small warm lantern glints on the left, delicate scattered snowflakes. Magical, cozy, crisp and cinematic, with saturated cool blues, midnight teal, soft purple shadows and very small warm accents.
Composition: the outer margins of the image will be the most visible. Keep the entire middle half calm and simple, open vista, blue water reflecting the sky with broad horizontal brush streaks. NO central subject or island, no characters, no animals, no big moon, no text, numbers, grid, UI, puzzle board, borders, logo or watermark. Background painting only.
```
