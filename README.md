# kiki

Discord の特定チャンネルの新着メッセージを、画面上に **弾幕** 形式で流すデスクトップアプリです。

## できること

- 指定 Discord チャンネルの新着メッセージを右から左へ表示
- `::pin` コマンドで固定テキスト表示
- `::image` コマンドで画像を右から左へ表示
- 常時最前面・透過オーバーレイ表示
- トレイ常駐（Connection / Settings を再表示可能）

## 使い方

1. アプリ起動後、`Connection` ウィンドウ右上の歯車ボタンから `Settings` を開く
2. `StreamKit` タブで `Open StreamKit` を押し、ブラウザで StreamKit を開く
3. Discord で対象の Server / Text Channel を選び、`https://streamkit.discord.com/overlay/chat/...` の URL をコピー
4. `StreamKit Chat URL` に貼り付けて `Save URL`
5. `Connection` ウィンドウに戻り `Start` を押す
6. 対象チャンネルへの投稿がオーバーレイに表示される

## Discord 投稿コマンド

通常メッセージはそのまま流れます。先頭が `::` の場合はコマンドとして解釈されます。

- 固定コメント:
  - `::pin <#RRGGBB> <text>`
  - 例: `::pin #FFAA00 わこつ`
- 流れる画像:
  - `::image <https-url>`
  - 例: `::image https://example.com/stamp.gif`

注意:

- `::` で始まる不正コマンドは通常コメントとしては流れず、無視されます
- `::image` は `https` URL のみ有効です

## 設定できる項目

- 言語（English / 日本語）
- オーバーレイ表示先ディスプレイ
- 通常コメントサイズ
- 縁取りサイズ
- 流れる速度
- 固定コメント表示時間
- 固定コメントサイズ
- 画像サイズ

## 常駐と終了

- `Connection` / `Settings` の `×` は「終了」ではなく「非表示」です
- アプリはトレイに常駐します
- 完全終了はトレイメニューの `Quit`

## よくある問題

- `Start` が押せない:
  - Settings で StreamKit Chat URL の保存が完了していません
- `Connecting...` のまま進まない:
  - Discord デスクトップアプリが起動していない可能性があります
- メッセージが流れない:
  - 保存した URL のチャンネルと投稿先チャンネルが一致しているか確認してください
