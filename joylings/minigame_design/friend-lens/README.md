# 朋友放大鏡

上台同學輪流使用同一支房主手機，每人最多五題。第二輪從第一輪有答案的「姓名＋題目」平均輪流抽，每組只考一次。

[開啟網頁遊戲](https://scozirge.github.io/friend-lens/) · [第十二週課程](https://scozirge.github.io/classroom/#twelfth-course)

## 上課方式

1. 房主手機按「我要上台」開房。台下按「我在台下」，選同一個房號就會看到「等房主出題」。如果房主已經出題，就會直接看到那一題。房主也能點房號分享邀請連結。
2. 上台同學選名字，按「開始 5 題」。兩輪的台下同學送出後都能看到題目、自己選的選項，以及「等待 昕倫 公布答案」的提示。本人選好就能按「一起揭曉」，台下零票或只有部分人答題也可以。畫面顯示答案、答對率，以及有人選的選項占比。台下會在自己的選項旁看到「你選的」。沒人投票時顯示「尚無猜答」。可以按「下一題」或「換人」，答完五題會回到「換誰上台？」。
3. 第一輪有人選過答案，就能按「驗收成果」，確認題數後按「開始驗收」。每次從各位有答案的同學各抽一題，再繼續輪抽。例如四位同學各答了 5、5、5、4 題，驗收共 19 題。每台台下裝置每題一票，其他同學也可以用房主的「同機作答」。驗收沿用第一輪的答案，房主直接按「公布結果」，即使零票也能公布，再按「下一題」或「收卷」。兩輪都以猜對人數超過實際投票人數的一半為準，顯示該輪的鼓勵語和短暫彩紙特效。
4. 收卷後按「公布結果」，全班會看到同一張「同學對你的了解度」表，每位同學一列，並列課程前和課程後的百分比。「看結語」會先顯示第一句，三秒後再淡入第二句。每台裝置各自按「回到主頁」離開。房主回主頁時會清除已結束課程的作答紀錄，下次開新房會有九位預設學生及保留的自訂名字。
5. 課程前和課程後各自加總每位上台同學收到的台下票，用答對票數除以實際猜答票數。第一題兩票都猜對、第二題一票猜錯，表格會顯示「67%」「答對 2/3 票」。房主點學生姓名，就能核對每題的答案、答對票數和答錯票數。連線票按匿名裝置計算。同機作答只列出可猜這題的其他同學。沒投的票不進分母，整輪零票會顯示「尚無猜答」。

一個人也可以從「我要上台」開始。多人共用一台裝置時，在每題按「同機作答」，讓各位同學依名字投票。房主與台下的進度會保存在各自的瀏覽器，使用原網址重新整理可接回。同一瀏覽器從另一個分頁接回已開的房間時，新分頁接手，原分頁回到身分選擇。接回時會逐題核對題目和選項。舊題會從現行題庫補抽，保留名單、房號及仍在題庫裡的作答紀錄。

房主可在「誰上台？」畫面從「課程設定」選「移除學生」，核對名字後按「確認移除」。該同學的題目、收到的猜答及具名選票會一併移除。其他同學已揭曉的題目會保留當時各選項的總票數。第一輪提前換人時，有正解的題目會在開始驗收時結算。之後可以用「新增」把同學加回名單。

要讓整班從第一輪重新開始，在房主手機依序選「課程設定」→「進階設定」→「清除作答紀錄」，輸入「清除全部作答」並按「確認清除」。這會清除本次課程兩輪的答案、投票和成績，保留目前的學生名單、房號和座位。

本課程有 18 道指定題目，每題有 3 到 6 個選項。上台手機、台下電腦及第二輪驗收都會將姓名帶入題目。清單以 A 上台為例，每次打包都從遊戲題庫產生。[完整題目與選項](https://scozirge.github.io/friend-lens/questions.html) · [遊戲題庫](unity-game/Assets/Resources/questions.txt)

## 既有多人連線試作

舊版各自持裝置的開房流程可從 [多人連線入口](http://127.0.0.1:18136/?mode=online) 開啟，既有六位房號邀請連結也會進入這個流程。

1. 輸入暱稱，按「開房間」。朋友用六位房號或邀請連結加入，兩人就能開始。每房設定上限為 24 個同時連線的座位，含房主。
2. 房主選第一位主角。每個人看到主角的名字、題目與這題的選項。點選後按「送出選擇」，主角在送出前也可以換一題。
3. 全員送出就自動揭曉。每個人都看見主角的答案，以及各選項得了幾張台下票、占幾％。猜錯也能繼續玩。
4. 房主按「下一位上台」。預設依進房順序輪流，也能選自願上台的人。

例如「A 如果有更多時間，會想要學什麼？」可以選「樂器、程式、畫畫、運動」。A 選「畫畫」，揭曉時就會看到有多少朋友猜中。

途中進房的朋友從下一題加入作答。有人離線時，已送出的票會保留。主角送出後，房主可提前揭曉，依實際台下票數計算。若有人離線而需要重新開始，房主也可選「重新出題」。百分比用最大餘數法分配到整數，合計 100％。

## 開啟網頁遊戲

使用專案既有的 Unity 6000.3.11f1（含 WebGL Build Support）、Photon Fusion 2 與 Node.js。在本目錄執行以下命令。

```powershell
npm run build:unity
npm start
```

電腦可開啟[遊戲首頁](http://127.0.0.1:18136/)。手機連到同一個網路後，使用啟動視窗顯示的「同一個 Wi-Fi」網址。若要從外網載入，把整個 `Builds/UnityWeb` 放上支援 HTTPS 的靜態網站。

正式版與第十二週課程目錄放在 `scozirge/scozirge.github.io` 的 `main` 分支。發布到 `friend-lens/` 時，複製本版 `index.html` 引用的腳本、樣式與四個 Unity 建置檔，以及 `.wasm.gz`、`.data.gz`、`questions.html` 和 `ThirdPartyLicenses/`。保留已發布的雜湊檔名，開著的分頁仍可載入原版本資源。

建置也會產生 `Builds/FriendLens-Web.zip` 試玩包。完整解壓縮後，在安裝 Node.js 18 以上的 Windows 電腦雙擊 `START.cmd`，就會啟動服務並開啟房主手機模擬版。

建置程式會從相鄰的 `together-home` 複用 Unity 專案設定，從 `puzzle-party` 複用已設定好的 Photon SDK。若 Unity 安裝在別處，先把 `UNITY_EDITOR` 指向該版本的 `Unity.exe`。也可先執行 `npm run setup:unity`，再以 Unity Hub 開啟 `unity-game`。WebGL 的遊戲、問答規則、權限、計票、連線和插畫舞台都由 Unity C# 執行，網頁範本提供繁中表單、觸控和無障礙按鈕。

## 掛機與回房

- 課程沒有閒置時限。房間安靜時，台下約每 30 秒和房主確認一次進度。Fusion 容許連續 120 秒沒有收到傳輸封包。已經入房的裝置斷線後會持續重試，切回遊戲或網路恢復時會提早重試。
- 在支援的瀏覽器上，遊戲會在房內要求保持螢幕亮著。手機要使用這個功能，需以 HTTPS 開啟並讓分頁留在前景。使用區網 HTTP 試玩時，仍可在恢復連線後回房。[W3C Screen Wake Lock API](https://www.w3.org/TR/screen-wake-lock/)
- 房主的瀏覽器會在回覆收票前把本題、座位和每張票存到本機。房主刷新或重新連線時，會用同一房號恢復遊戲。房主暫離期間，其他人會等房主回來。台下只收到自己的選擇和作答人數，揭曉時才收到主角答案與票數。
- 分頁關閉後，房主用原瀏覽器回首頁按「我要上台」。台下打開原邀請連結，或在「我在台下」按「接回房間」就能回原題。原裝置送出但尚待確認的票會自動補送，同一題只計一票。
- 手機鎖屏或系統暫停分頁時，網路可能中斷。房號、座位和課程進度存在原瀏覽器，恢復時就能接回。[Photon 的 WebGL 背景連線說明](https://doc.photonengine.com/fusion/v2/troubleshooting/known-issues)

## 0.9.0 匿名台下連線實測

2026-12-10 使用獨立測試房。從公開版加入的台下裝置能直接等待、在中途加入當題，並在換人後繼續猜答。下表的秒數包含恢復後實際投票或揭曉的操作。

| 情境 | 實測結果 |
| --- | --- |
| Android 14 模擬器房主、Windows 電腦台下、手機尺寸台下同房掛機 20 分鐘 | 三端都沒有中斷或重建 WebSocket。回來後在原題投下一票，三端同步揭曉。 |
| Android 14 模擬器房主關閉螢幕 2 分鐘 | 裝置確實進入休眠，喚醒後約 2 秒完成原題揭曉。房號、題目與先前收到的票都保留。 |
| 公開站的舊課程中途升級 | 房主重新整理後回到原房原題。舊台下的一張票保留，匿名台下再投一票，兩台都看到 2 票及 50% 答對率。 |
| 手機尺寸 Chrome 的房主分頁同時停住並斷網 65 秒 | 恢復後約 11 秒完成原題揭曉，台下先送的票仍在。 |
| Android 14 模擬器當台下，公開版開飛航模式 75 秒 | 恢復網路約 16 秒後，已在原房收到揭曉並成功回答下一題。重新啟動 Chrome，再從「我在台下」按「接回房間」，剛送的選擇仍在。 |
| Windows 電腦台下送出後、房主收到前斷網 90 秒 | 恢復網路後自動補送，約 3 秒完成原題揭曉，該裝置只算一票。 |
| 全班關閉遊戲分頁 1 分鐘 | 房主重開 Android Chrome，兩台台下裝置重開原房，約 9 秒就完成原題揭曉。關閉前投的票只算一次。 |

## 0.8.1 教室連線實測

2026-12-09，兩間獨立的 Photon 教室各使用三個瀏覽器。第一間由 Android 14 模擬器上的 Chrome 開房，第二間用桌面 Chrome 模擬房主手機。每間都有一台 Windows Chrome 和一個手機尺寸的台下瀏覽器。測試透過 HTTP 進房，裝置未使用網頁螢幕喚醒鎖。

| 情境 | 實測結果 |
| --- | --- |
| 房主和台下留在原題，45 分鐘無操作 | 兩間房各三端都沒有斷線或重連。原票保留，再投一票後三端一致顯示各一票。 |
| Android 房主關閉螢幕 5 分鐘 | 系統確認已休眠。喚醒後約 1 秒在原房完成投票與揭曉，原題和已收的票仍在。 |
| 台下送票時斷網 3 分鐘 | 恢復後約 2 秒就回到原座位、補送並揭曉，選票只計一次。 |
| 房主的遊戲執行緒和網路同時中斷 10 分鐘 | 計時器實際停了 600 秒。恢復後約 10 秒接回原房並揭曉，房主答案和台下的票都保留。 |
| 所有遊戲分頁關閉 30 分鐘 | 用原瀏覽器重開原網址後約 6 秒完成同一題，房號、姓名、座位與先前的選票都保留。 |

## 驗證方式

每次建置都執行 C# 規則檢查，涵蓋題庫、抽題順序、隱藏答案、重複送出、舊題封包、斷線票、晚加入和整數百分比。

`npm run test:startup` 會在 Unity 下載前新增名字、選人並按開始，再重新載入接回。它也會在限制行內腳本的瀏覽器中進入第一題，檢查載入檔失敗時能重試，並核對題庫清單的每一題和所有選項。

首頁可用 `npm run test:handset` 跑完九人的兩輪課程。`npm run test:management` 檢查移除、取消、打字確認、重新整理和跨分頁重置。`npm run test:classroom` 用房主手機尺寸與隔離的台下瀏覽器，驗證匿名等待、途中加入、單一台下裝置驗收、斷線補票、換人、移除名單與課前課後的了解度。

`npm run test:partial-review` 會在九人名單中只讓四人上台，驗證 19 組已答題目的分配、去重與重新整理續考。

`npm run test:revealed-scores` 會在揭曉後移除一位投過錯票的同學，重開房主頁，核對最終課前、課後和逐題票數。也會從較舊的分頁接回同一題，檢查已公布的錯票。

`npm run test:idle` 預設在 Photon 教室連線 45 分鐘，讓房主手機、台下電腦與另一位台下同學停在同一題。掛機期間從測試程式記錄網路連線變化。回來後核對房號、座位、原題和已收的票，再投一張新票並從三個畫面核對揭曉結果。可用 `LENS_FREEZE_SECONDS`、`LENS_OFFLINE_SECONDS`、`LENS_EMPTY_SECONDS` 分別測試房主暫停、台下斷網與整班關分頁。`LENS_REPORT` 可指定 JSON 測試紀錄的位置。用 Android 模擬器時，將 `LENS_ANDROID_SERIAL` 指向測試裝置，`ADB_PATH` 指向 Android SDK 的 adb，`LENS_ANDROID_URL` 可設為 `http://10.0.2.2:18136/`。

2026-12-09 的五人測試完成 50 題和 225 張猜答，並核對了每位同學的課前、課後百分比。Photon 教室裡的三個瀏覽器均完成兩輪並同步顯示結語。

啟動本機遊戲後，安裝 Playwright 或將 `PLAYWRIGHT_PATH` 指向已安裝的套件。在裝有 Chrome 的電腦上執行 `npm run test:online`，以三個獨立瀏覽器環境測試實際 Photon 房間、桌機與手機尺寸、換題、刷新、待送票補送、整班關頁回房及閒置後續玩。測試紀錄在 `artifacts/browser`。

| 測試環境變數 | 調整的情境 |
| --- | --- |
| `LENS_IDLE_SECONDS` | 所有人留在房內，實際等待這段秒數才繼續作答 |
| `LENS_EMPTY_SECONDS` | 所有分頁都關閉，等待這段秒數後再用原本的瀏覽器開啟 |
| `LENS_FREEZE_SECONDS` | 桌面測試暫停房主分頁的遊戲執行緒，確認停止後才開始計時。Android 裝置測試會關閉螢幕 |
| `LENS_DROP_ON_FREEZE=1` | 在課堂掛機測試中同時中斷房主網路，恢復後核對原房與選票 |
| `LENS_MOVE_TAB=1` | 在房主的同一個瀏覽器開新分頁，接手原本的座位 |

2026-12-08 以三個隔離的 Chrome 環境連上實際 Photon 房間。三方閒置 10 分鐘期間都沒有新建 WebSocket 連線，接著完成新一題並同步揭曉。另一場測試讓所有分頁關閉 5 分 30 秒，回到原房後仍保有原題結果和各人的座位。待送票補送、房主換分頁、結束後重開房，以及 360、390、945、1365 像素寬度的操作按鈕也已驗證。實體手機鎖屏過夜與 24 人滿房仍待實測。

<details>
<summary>早期封面插畫原稿</summary>

[早期插畫原稿](unity-game/Assets/FriendLens/Editor/friends.jpg) 保存在編輯器素材中。原始生成提示如下。

> Use case: illustration-story. Original landscape 3:2 cover illustration for a Taiwanese elementary-school friendship guessing game 朋友放大鏡. No text or letters anywhere. Two charming schoolchildren with different hairstyles, a round-cheeked child with short wavy black hair in a mustard-yellow top and a child with double buns and a coral-red striped shirt, playfully peeking through one oversized dark-teal magnifying glass held between them; their delighted eyes and expressions are the focal point. Waist-up bold silhouettes, subjects grouped in center, one hand waving. Small cream stars and mint botanical shapes nearby, giant broad dusty mint sun disk behind them on warm ivory paper; extremely simple foreground and background. Handmade 1960s Taiwanese picture-book / limited-ink risograph screenprint collage with fat irregular outlines, tactile grain, slightly offset ink, solid deep pine teal, coral, mustard butter, mint and warm cream shapes. Joyful and contemporary, asymmetric composition with clear silhouettes at small sizes. Full bleed illustration, no hard frame, no border, no type, no UI, no logos.

</details>
