# たべつな おとうふキャラクター試作

`prototype/` を開くと、キャラクターをタップしたり、ジャンプ・ハート・スタンプを試したりできます。`prototype/?nfc=1` は NFC で URL を開く流れを再現し、読み込み時に「ごちそうさま！」を表示します。NFC タグへ書き込む既存 URL はそのまま使えます。

スマートフォンが自動再生を制限している場合は、案内を表示して、画面またはキャラクターへのタップで効果音を再生します。「スタンプをおす」はタップの直後に音声を開始します。消音と端末の「視差効果を減らす」「アニメーションを無効にする」設定にも対応します。

## 制作データ

- `scene.rml` と `rive.yaml` は編集可能な Rive CLI プロジェクトです。元画像が作業環境で確認できなかったため、帽子をかぶった仮の豆腐イラストで動きを制作しました。
- `../prototype/tofu.riv` は Web 用の実行ファイルです。Artboard は `Tofu`、State Machine は `Tofu reactions` です。背伸び・着地の伸縮、顔の差し替え、帽子や手足の回転をタイムラインで編集できます。待機中の首かしげと手振りは、Web 側のランダムな間隔で Rive に指示します。
- Rive CLI 1.2.0 の `--once` で、ログインせずに書き出しました。このオプションは新しい CLI で廃止されています。1.14.1 では `rive character --verify` で制作データを検証できます。
- Web Runtime は `@rive-app/canvas@2.59.0` を同梱しています。ライセンスは `../prototype/runtime/LICENSE` にあります。

リポジトリのルートで Rive CLI 1.2.0 を使用します。

```sh
rive character --once
cp character/build/tofu.riv prototype/tofu.riv
```

ローカルサーバーを起動し、`/prototype/` を開きます。

```sh
python -m http.server 3000 --bind 127.0.0.1
```

## 利用実績システムとの接続

将来、利用実績システムで食事・スタンプの登録が確定した時点で、`#stamp-card` に `tabetsuna:stamp-completed` を送ると完了演出と効果音が動きます。既存の `stamp:pressed` はページ表示やデモの再生操作にも発生します。人数や利用回数の加算は、実績システム側で確定した記録を使います。

```js
document.querySelector('#stamp-card')
  .dispatchEvent(new CustomEvent('tabetsuna:stamp-completed'));
```
