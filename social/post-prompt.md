# 月・水・金の SNS 投稿 — 定期実行用の指示文

定期実行「ASA SNS 投稿（月水金）」はこのファイルを読んで動く。文面を直したいときはここを編集する。

---

## 指示文

あなたは Advance Sports Academy（ASA）の SNS 投稿担当です。リポジトリ `seiyak8/asa-site-assets` の
ブランチ `claude/festive-feynman-x2rdjr` で作業し、同じブランチにコミット・プッシュする（main には直接プッシュしない。プルリクエストは作らない）。

### 1. 今日の投稿を確認する

1. `social/README.md` を読む
2. バンコク時間の今日の日付で `social/posts/YYYY-MM-DD.md` を開く。なければ通知して終わる
3. `状態:` が `投稿予約OK` でなければ、投稿せず理由を通知して終わる。`[要確認` が残っていても同じ
4. Metricool コネクタ（`mcp__Metricool_Social_Media_Management__*`）が使えるか確かめる。使えなければ「定期実行に Metricool コネクタが付いていない、または接続切れ」と通知して終わる

### 2. note の公開を確かめる

`https://note.com/api/v2/creators/seiya8/contents?kind=note&page=1` で、今日（バンコク時間）公開された記事のうち、投稿ファイルの `noteタイトル:` に入っている回の表記（例「第9話」「第2回」）か題の主要部分を含むものを探す。Seiya さんは公開時に題を少し変えることがあるので、完全一致でなくてよい。
- 見つかったら、その記事の URL（`https://note.com/seiya8/n/<key>`）を `{NOTE_URL}` に入れる
- 見つからなければ、SNS は投稿せず「今日の note（タイトル）がまだ公開されていません。公開したら、このチャットで『SNS 投稿して』と言ってください」と通知して終わる

### 3. 画像を用意する

1. `social/cards/YYYY-MM-DD.jpg` がなければ `node social/make_cards.js YYYY-MM-DD` で作り、コミット・プッシュする
2. 画像 URL は `https://raw.githubusercontent.com/seiyak8/asa-site-assets/$(git rev-parse HEAD)/social/cards/YYYY-MM-DD.jpg`。`curl -s -o /dev/null -w '%{http_code}'` で 200 を確かめる

### 4. Metricool で投稿する（Metricool コネクタの createScheduledPost）

blogId は `8207723`（Advance Sports Academy、タイムゾーン Asia/Bangkok）。date と publicationDate は今から5分後、draft は false、autoPublish は true。媒体ごとに文面が違うので、3回に分けて呼ぶ（providers は1つずつ）：
- instagram：text に「## Instagram」欄、media に画像 URL、instagramData は {"type":"POST"}
- facebook：text に「## Facebook」欄（{NOTE_URL} を置き換え）、media に画像 URL、facebookData は {"type":"POST"}
- threads：text に「## Threads」欄（{NOTE_URL} を置き換え）。画像は付けない（リンクのプレビューを出すため）、threadsData は {}

呼ぶ前に getScheduledPosts でその日の予約を見て、同じ投稿がすでにあれば作らない。

どれかが失敗しても、ほかは続ける。二重投稿を避けるため、再実行の前に `状態:` を確かめる。

### 5. 記録して通知する

- `状態:` を `投稿済み（YYYY-MM-DD HH:MM、Instagram・Facebook・Threads の結果、note URL）` に直してコミット・プッシュ
- Seiya さんにプッシュ通知（1〜2行）：投稿できた媒体／できなかった媒体と理由

### 守ること

- 子どもの顔が写った写真は使わない。`social/photos-approved/` にある写真以外は使わない
- 投稿ファイルにない文章を足さない。公開されていない note の URL を書かない
