# 跳島大作戰

[直接玩](https://scozirge.github.io/island-rally/) · [第十三週課堂入口](https://scozirge.github.io/classroom/#thirteenth-course)

單機課堂遊戲，共 10 關。玩家是藍色星星旗。電腦控制紅三角、紫菱形和橘方塊，各隊也會互相搶地。第一次派兵前，所有隊伍都會等你。

## 開始玩

- **Windows**　解開 `Builds/IslandRally-Win64.zip`，保留整個資料夾，雙擊 `IslandRally.exe`。不用安裝 Unity 或 Node.js。
- **瀏覽器**　已安裝 Node.js 18 以上的 Windows 電腦可解開 `Builds/IslandRally-WebGL.zip`，雙擊 `START.cmd`。本機開發時可執行 `npm start`，再開啟[遊戲](http://127.0.0.1:18139/)。
- **手機或平板**　要讓同一個 Wi-Fi 裡的裝置各自遊玩，可在專案目錄執行 `npm start -- --lan`，或在解開的網頁版資料夾執行 `node serve.cjs --lan`。用手機開啟視窗列出的區網網址。每台裝置各玩一局。

## 課堂玩法

1. 從藍色地盤拖到其他地盤，也可以先點起點再點終點。再點起點或點海面可取消。
2. 起點留 1 顆，其他小球一同出發。拖到自己的地盤能增援。打到對方的數字歸零後，再多 1 顆就能換旗。
3. 有旗的地盤會自動增加小球，最多 99 顆。沒有旗的沙地不會增加。對手都失去地盤，也沒有在路上的小球時就過關。

左上角可直接選任一關。右上角可以重來或暫停，暫停後可以關閉音效。切到其他分頁會暫停對戰。通關和下次要玩的關卡存在本機，重新開啟時從該關開局。Windows 版與各瀏覽器分別保存。

兩人共用一台電腦時，可以一人找出能拿下的地盤、留意對手動向，另一人決定出發時機並拖曳，過關後交換。

| 關卡 | 據點數 | 對手數 | 可以一起想的問題 |
| --- | --- | --- | --- |
| 1～3 | 4、5、6 | 1 | 哪塊地最容易先拿下？ |
| 4 | 7 | 1 | 對手一開始有兩塊地，先搶哪一邊？ |
| 5～7 | 8、9、10 | 2 | 對手出發後，哪裡會變空？ |
| 8～10 | 11、12、14 | 3 | 該先增援，還是趁別隊交手時擴張？ |

## 維護

使用 Unity 6000.3.11f1，建置網頁版需要 WebGL Build Support。首次執行 `npm run setup:unity` 會從同儲存庫的 `together-home/unity-game` 沿用課堂專案設定，套用獨立的遊戲識別碼。以 Unity Hub 開啟 `unity-game`，進入 `Assets/Island/Play.unity` 可在編輯器試玩。編輯器若安裝在其他位置，可設定 `UNITY_EDITOR` 指向 Unity.exe。

- `npm run build` 產生 `Builds/UnityWeb` 與 WebGL 壓縮包。
- `npm run build:win` 產生 `Builds/Windows` 與 Win64 壓縮包。
- 公開站使用 `scozirge/scozirge.github.io` 的 `main` 分支。將 `Builds/UnityWeb/index.html` 與該頁引用的 `Build/` 檔案原樣放進 `island-rally/`，保留既有雜湊檔案。從 `hatchbeasts` 建置課程目錄，發布後確認第十三週入口、遊戲載入和操作。可將 `ISLAND_URL` 設為公開遊戲網址執行瀏覽器測試。
- `npm test` 以 .NET 9 SDK 測試規則和 2,000 場策略模擬。勝場僅用於比較版本與關卡配置，不能推估孩子實際的通關率。
- 執行 `npm ci` 安裝測試工具。開啟本機網頁服務後，執行 `npm run test:web` 會在獨立的 Chrome 瀏覽器環境測試滑鼠、觸控、各關地圖、勝敗、重試與進度保存，截圖寫到 `artifacts/test`。
- `scripts/art.cjs` 以自繪向量圖和本機字型產生圖集。修改圖示或增加中文字後，在安裝 Chrome 的 Windows 上執行 `npm run art`，再重新建置。

`Campaign.cs` 定義各關開局，`Battle.cs` 每秒模擬 20 步。玩家與電腦共用 `Send(team, from, to)`，規則可脫離 Unity 測試。`IslandGame.cs` 處理本機輸入與進度，`SeaMap.cs` 和 `BoardView.cs` 繪製海島、旗幟和小球。這一版沒有房間、配對或網路同步。
