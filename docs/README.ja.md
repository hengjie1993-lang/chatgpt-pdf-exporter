# ChatGPT to PDF Exporter

**ChatGPT の会話を、画像・リンク・コードブロック・表・添付ファイル・思考過程をすべて保持したまま、美しく検索可能な PDF として書き出します。100% ローカル動作、無料、オープンソース、API キー不要、ログイン不要。**

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [한국어](README.ko.md)

![Chrome / Edge · MV3 · MIT](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Privacy: 100% local](https://img.shields.io/badge/privacy-100%25%20local-success)

## プレビュー

会話ページの右下（入力欄の上）に常駐するフローティングの「Export PDF」ボタンから、長い会話の末尾までスクロールせずにすぐ書き出せます。

![ページ内ボタン](../assets/demo.png)

出力 PDF は ChatGPT の画面に近いレイアウトです。ユーザーの吹き出しは右寄せ、回答は全幅、コードは薄グレー背景、画像は枠なしで配置されます。

![PDF プレビュー](../assets/sample-page.png)

[サンプル PDF（架空の会話）](../assets/sample-export.pdf)

## 特徴

- **完全な内容**：質問・回答・Markdown・表・コード・リンク・添付ファイル・思考過程をすべて保存
- **画像をすべて埋め込み**：アップロード画像、`blob:` URL、生成画像、跨域 CDN 画像をバックグラウンドで取得して base64 埋め込み。`srcset` フォールバックや canvas 救済も実装
- **崩れないレイアウト**：ChatGPT の絶対配置・負マージン・変形を除去し、画像と文字の重なりを防止
- **2 つのテーマ**：標準の *Native*（Web 画面再現）と、表紙・目次付きの *Document*（存档向け）
- **選択書き出し**：必要なメッセージだけにチェックを入れて PDF 化
- **完全プライベート**：外部サーバーへの送信、テレメトリ、API キーなし

## インストール（Chrome / Edge）

1. このリポジトリをダウンロードして解凍（または `git clone`）
2. `chrome://extensions` / `edge://extensions` を開く
3. 右上の「開発者モード」をオンにする
4. 「パッケージ化されていない拡張機能を読み込む」をクリックし、`manifest.json` が直接あるフォルダ（リポジトリ直下）を選択
5. [chatgpt.com](https://chatgpt.com) を再読み込みして会話を開く

## 使い方

- **ワンクリック**：右下の「Export PDF」をクリックするだけ。ダウンロード後、ポップアップが邪魔をしません。
- **一部だけ書き出す**：「Select content」から必要な質問・回答を選択し「Export selected」。
- **設定**：ツールバーのアイコンからテーマ、表紙、目次、思考過程、コードハイライト、用紙（A4 / Letter）、文字サイズを変更できます。

> 書き出し中に「拡張機能をデバッグしています」と表示されることがありますが、ベクター PDF 生成に必要なブラウザの通常の通知です。

## プライバシーと権限

会話内容は一切外部に送信されません。権限の詳細は [PRIVACY.md](PRIVACY.md)、よくある質問は [FAQ.md](FAQ.md) をご覧ください。

## ライセンス

[MIT](../LICENSE) · コントリビューション歓迎（[CONTRIBUTING.md](../CONTRIBUTING.md)）

---

⭐ 役に立ったら Star をお願いします。
