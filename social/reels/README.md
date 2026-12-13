# 集客リール（Instagram リール + Threads）

Advance Sports Academy の体験レッスン集客用。note の宣伝（月水金）とは別に、**毎週 火・木・土 19:00（バンコク）** に出す。

## 役割分担
| 担当 | やること |
|---|---|
| Codex | 台本（シーン5〜6行）、Instagram キャプション（日本語＋英語）、Threads 文を書く。`social/asa-facts.md` の事実だけを使う |
| Claude | テーマ決め、事実確認、`node social/make_reel.js 日付` で動画（1080×1920・15秒前後・文字アニメ、無音）と表紙を作る、目で確認、Metricool に予約、反応を見て翌週のテーマに反映 |
| 聖矢さん | （任意）練習風景や話している動画を撮って `social/footage/` に入れる。子どもの顔が映るものは保護者の許可があるものだけ。BGM を付けたいときは Instagram アプリで追加 |

## 流れ（毎週木曜の定期実行で翌週分を作る）
1. Claude がテーマを3つ決める（初心者歓迎／クラス紹介／走り方・マルチスポーツ／体験の流れ／送迎・会場／代表の経歴 など、前の週と重ならないように）
2. Codex が `social/reels/YYYY-MM-DD.md` を書く（形式は既存ファイルと同じ。`codex exec ... </dev/null`）
3. Claude が `social/asa-facts.md` と照らして直し、`状態: 投稿予約OK` にする
4. `node social/make_reel.js 日付...` → 途中と最後のフレームを目で確認 → コミット・プッシュ
5. Metricool（blogId 8207723）に予約：Instagram は type REEL、media に mp4 の raw URL、videoThumbnailUrl に表紙。Threads は文字だけ（申込フォームのリンク付き）。予約前に getScheduledPosts で重複を確認
6. `状態:` を `予約済み（Metricool）` にしてコミット・プッシュ

## 守ること
- 子どもの顔・名前は出さない。料金や人数は `asa-facts.md` にある数字だけ
- 結果の約束（「必ず速くなる」）、他スクールとの比較はしない
