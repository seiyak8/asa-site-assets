# SNS・note 週3回投稿の運用（Claude × Codex）

更新：2026-12-10
投稿日：**毎週 月・水・金**（バンコク時間 18:30 ごろ）

| 媒体 | アカウント | 投稿のしかた |
|---|---|---|
| Instagram | Advance Sports Academy（@advance_sports_academy.th） | Metricool 経由（Metricool コネクタ） |
| Facebook | Advance Sports Academy（facebook.com/advancesports.th） | 同上 |
| Threads | Advance Sports Academy | 同上 |
| note | Seiya Kojima（note.com/seiya8） | 公式 API がないため、本人が当日中に貼って公開する |

SNS は、その日の note が公開されたのを確かめてから、記事の URL を入れて Metricool で投稿する（未公開の URL を書かないため）。
note の公開確認：`https://note.com/api/v2/creators/seiya8/contents?kind=note&page=1` で、`noteタイトル:` と同じ題の記事を探す。

## 曜日ごとの中身

| 曜日 | note（小島聖矢） | SNS（ASA） |
|---|---|---|
| 月 | 柱A：連載の次の話 | 連載の紹介（代表の物語）→ note へ |
| 水 | 柱B：保護者向け（運動・習い事・体力測定） | 保護者向けのヒント → note かサイトのブログへ |
| 金 | 柱B か 柱C（海外挑戦） | ヒント、またはASAの活動・体験案内 → 体験申込へ |

## Claude と Codex の役割分担

| 担当 | Claude | Codex |
|---|---|---|
| 週の計画 | `note-content/calendar.md` から翌週の月水金の中身を決める | — |
| note の長文 | 書く（連載・柱B・柱C。`facts-kojima.md` の事実だけ） | レビュー：事実の食い違い・推測の書き足し・読みにくさ |
| SNS の短文 | 事実確認（note・サイトと食い違いがないか） | 書く：Instagram・Facebook・Threads の文面（日本語＋英語）とハッシュタグ |
| 画像 | `social/make_cards.js` で文字カードを作り、コミット・プッシュして GitHub の raw URL を得る | 見出しの文言（カードに載せる1〜2行）を提案 |
| 投稿 | Metricool（コネクタ）で3媒体に投稿 | — |

ひとつの原稿を、書いた側と違う方が必ず確認する。どちらかの指摘が残ったまま投稿しない。

## ファイル

- `social/posts/YYYY-MM-DD.md` … その日の投稿一式（note の原稿名、各 SNS の文面、画像、状態）
- `social/cards/YYYY-MM-DD.jpg` … 投稿用の画像（1080×1350、文字だけのカード）
- `social/make_cards.js` … 投稿ファイルの「カード」欄から画像を作る（`node social/make_cards.js YYYY-MM-DD`）
- 画像の公開 URL：`https://raw.githubusercontent.com/seiyak8/asa-site-assets/<コミットSHA>/social/cards/YYYY-MM-DD.jpg`（リポジトリは公開）
- `note-content/social-media-campaign.md` … Metricool の運用方針・効果測定（Seiya さん側で作成）
- `social/post-prompt.md` … 月水金の自動投稿の手順
- `note-content/weekly-content-prompt.md` … 毎週木曜の下書き作成の手順

`posts/*.md` の `状態:` は次の順で進む：
`下書き` → `Codexレビュー済み` → `投稿予約OK` → `投稿済み（日時・URL）`
自動投稿は `投稿予約OK` のものだけを出す。

## 守ること

- 子どもの顔が写った写真は使わない。画像は文字だけのカードを基本にする。写真を使うのは、本人が `social/photos-approved/` に入れたものだけ
- 子ども・保護者の名前、個別の記録は書かない
- 料金・時間・会場は `website/ja/price.html` と各クラスのページを正とする
- 経歴は `note-content/facts-kojima.md` だけを使う
- `[要確認]` が残っている投稿は出さない

## 未接続（本人の対応待ち）

- ~~Metricool の接続~~ 済み（2026-12-10、Claude のコネクタとして接続）
- 定期実行「ASA SNS 投稿（月水金）」に、claude.ai の画面で Metricool コネクタを付ける（定期実行はコネクタを自分では付けられない）
- Codex：定期実行の新しい環境では Codex のログインがない。OpenAI の API キーを環境に登録すれば、定期実行でも Codex が動く


## 集客リール（火・木・土）

体験レッスン集客用の Instagram リールと Threads 投稿は `social/reels/README.md` を参照。
