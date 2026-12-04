# www.asa-th.com のサイト（Netlify）

このフォルダは、Netlify で公開している www.asa-th.com の HTML・CSS などの写し。
Netlify のサイト名は `timely-biscotti-cf04ec`。これまではパソコンのフォルダ `asa-website_43` を
Netlify に手でドラッグ＆ドロップして公開していた。

- 2026-12-04：公開中のファイル（写真以外の79ファイル）を Netlify から取り出して、ここに保存した
- 写真（`assets/img/` の129枚）はここには入れていない。Netlify にあるものをそのまま使う

## 公開のしかた

```bash
python3 website/deploy.py          # 下書き公開：確認用の URL が出る。本番は変わらない
python3 website/deploy.py --prod   # 本番に公開
```

変わるファイルの一覧が先に出る。Netlify のトークンは、Claude のセッションでは
ネットワークの設定が自動で付ける（このリポジトリには書かない）。

## 注意：パソコンのフォルダとの二重管理

パソコンの `asa-website_43` からドラッグ＆ドロップで公開すると、ここで足した記事が消える
（ドロップしたフォルダの中身だけが公開されるため）。どちらか一方に決めること。

- **おすすめ**：今後はここ（GitHub）を正とし、公開は `deploy.py` で行う。
  パソコンのフォルダで直したいときは、先にここの最新を取ってから直す
- パソコン側で公開した場合は、Claude に「Netlify から取り込み直して」と頼む

## ブログ記事の足し方

1. `blog/_template.html` をコピーして `blog/<英語のファイル名>.html` を作る（【】の部分を書き換える）
2. `blog/index.html` の「記事カード」を一番上に1つ足す
3. `sitemap.xml` に1件足す
4. `deploy.py` で下書き公開 → 確認 → `--prod`
