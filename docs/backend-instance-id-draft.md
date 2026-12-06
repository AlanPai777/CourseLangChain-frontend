# 後端草案：程序啟動 id 與串流開頭事件

狀態：草案，前端尚未使用。給後端（CourseLangChain）排程用。

## 要解決的問題

前端把課表存在瀏覽器，後端的課表只在記憶體裡。前端要分清楚「後端重啟後課表變空」和「助理在對話中清空課表」：前者要把瀏覽器的課表套回去，後者要照後端寫回瀏覽器。

目前前端用兩個訊號判斷：串流有沒有收到 `SPECIAL_END_TOKEN`，以及提問前套回有沒有成功。有一條路徑兩個訊號都失靈：

1. 使用者送出問題，瀏覽器還沒收到任何位元組時，連線被重設（例如前端 nginx 重啟）。
2. Chrome 自動重送同一個 `GET /api/ask`，EventSource 收不到 error。
3. 重送的請求落在剛重啟的新程序，課表是空的；問題重跑後正常結束。
4. 前端以為差異來自助理，把空課表寫回瀏覽器，保存的課表就沒了。

pK 在本地 harness 重現過。正式環境要在瀏覽器收到第一個位元組之前，前端 nginx 這一層的連線被重設才會遇到。如果只有後端重啟，代理通常回 502，前端會走錯誤路徑，課表不受影響。

## 後端要提供的東西

### 1. `instance_id`

- 程序啟動時產生一次，例如 `uuid4().hex`，同一個程序內不變。
- 加在下列回應的最上層：
  - `GET /api/schedule`、`POST /api/schedule`、`DELETE /api/schedule`
  - `POST /api/schedule/apply`
  - `GET /api/health`

```json
{
  "session_id": "…",
  "courses": [],
  "total_credits": 0,
  "instance_id": "3f2c9a1e0b7d4c55a1e2f3b4c5d6e7f8"
}
```

### 2. 串流開頭事件

`GET /api/ask` 一開始、做任何 LLM 或工具呼叫之前，先送一個側通道事件：

```
data: {"type": "session", "instance_id": "3f2c9a1e…", "session_id": "…"}
```

- 它讓瀏覽器盡早收到位元組。收到之後連線若再斷，EventSource 會走 error，不會整題被自動重送。
- 前端可以比對這個 id 和基準 id，不同就代表後端換過程序。
- `/api/ask` 的回應標頭要加 `X-Accel-Buffering: no`。nginx 預設會緩衝上游回應，這個事件可能停在 nginx 的緩衝區，一直到後面的資料湊滿或串流結束才送出；瀏覽器沒收到位元組，上面那條自動重送的路徑就還在。
  - 這個標頭由 nginx 讀取並關掉這個回應的緩衝，不需要動 nginx 設定。要改成在 gateway 的 `location /api/ask` 設 `proxy_buffering off;` 也可以，效果相同。
  - 建議一併加 `Cache-Control: no-cache`。
- 舊前端遇到不認得的 `type` 會直接略過（`Chat.vue` 已經這樣處理），所以先上後端不會壞。

### 3.（選用）課表變更事件

`my_schedule_tool` 改了課表時送一個事件：

```
data: {"type": "schedule_changed", "action": "add" | "remove" | "clear", "course_ids": ["1151000219571"]}
```

前端可以改成只在收到 `clear` 時，才接受對話結束後的空課表。

## 前端預計的用法

### 基準 instance_id 從哪裡取得

基準存在 scheduleStore 的記憶體，不存瀏覽器：每個分頁各自一份，重新整理就重新取得。

- **只在前後端課表確認一致的時候更新**，取自那一次課表回應的 `instance_id`：
  - `syncOnLoad` 完成：前後端相同、套回成功或清空成功。
  - `restoreIfLost` 確認後端有課，或套回成功。
  - 加課、刪課、套用方案、清空、再試一次成功。
  - `refresh` 或 `reconcile` 完成，而且已經處理過 id 改變。
- **串流的 `session` 事件只拿來比對，不更新基準**；否則重啟後的新 id 會直接變成基準，就偵測不到改變了。
- **還沒有基準時**（頁面載入時連不上後端），對話結束一律走 reconcile，不走 refresh。

### 偵測到 id 改變時

1. 不管是 `session` 事件或 refresh 拿到的課表回應，id 和基準不同，就視為後端重啟。
2. **先把 `restorePending` 設為 true，再呼叫 reconcile。** 順序不能反：`reconcileNow` 在開頭就讀出旗標（`wasPending`），決定後端有課時要不要把保存的課裡後端沒有的移進暫時保留。
   - 先 reconcile 再設旗標的話，新程序上助理剛加的課會被當成正常結果，保存的課就從瀏覽器消失了。
   - 這和 pK 第三輪 (1) 是同一個漏洞。
3. reconcile 完成後才更新基準。

這樣也涵蓋「串流正常結束之後、refresh 之前」那一瞬間的重啟：refresh 拿到的 id 會和送出前的基準不同。
