# Editorial 燒穿後露出的頁面截圖

| 檔案 | 說明 |
|------|------|
| `about-preview.webp` | `http://localhost:5191/about` 的 1440×900 截圖。只用在「發射期間」燒穿的洞裡；開始自燃後會偷偷載入真的 about 頁（iframe），之後洞裡看到的都是真頁面 |

about 頁改版、或用 `VITE_EDITORIAL_NEXT_URL` 換了下一頁網址時，重新截一張圖並更新 `src/editorial/main.ts` 的 `revealImage` 設定（cyber.html 也共用這張圖，見 `src/cyber/main.ts`）（建議 1440×900、webp）。
