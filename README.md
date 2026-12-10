# たべつな ごちそうさまスタンプ

食後に、NFCタグ付きのスタンプで「ごちそうさま！」を楽しむ静的Webページです。ページを開くとシーリングワックス風の印影、星と紙吹雪が現れます。「もういちど」で演出を再生できます。初回に音が出ない場合は画面をタップしてください。「音あり」を押すと消音に切り替わります。消音の設定は表示中のページ内で有効です。

- [体験ページ（GitHub Pages）](https://furusapo.github.io/tabetsuna-nfc-stamp/)
- [スマホ画面](screenshots/chromium-mobile.png) · [PC画面](screenshots/chromium-desktop.png)
- [動作確認結果](TEST_REPORT.md) · [将来のたべつな連携](FUTURE.md)

## すぐに試す

体験ページはスマホのカメラやブラウザからも開けます。ファイル一式をダウンロードした場合は、展開して `index.html` をブラウザで開きます。HTML・CSS・JavaScript・SVGで動作します。利用者の登録、人数集計、データ保存やたべつなへの送信は試作の範囲外です。

## NFCタグの準備

1. **タグを選ぶ。** NFC Forum Type 2対応の **NTAG213** が目安です。NTAG215/216も使えます。金属面に貼る場合は、フェライト層付きの「オンメタル」「金属対応」タグを選びます。木製ハンドルでも、金属の印面から離れた側に貼ると読み取りやすくなります。熱が伝わる印面には貼らず、取り付けた状態で試します。
2. **URLを書き込む。** スマートフォンのNFCタグ書き込みアプリで、新しいレコードの種類を「URL」または「URI（NDEF）」にします。下のHTTPS URLを貼り付け、書き込みを選び、タグを端末にかざします。動作確認が終わるまで、タグの書き込みロックはかけずに試します。書き込みの準備にアプリを使う場合があります。体験する人は対応スマートフォンの標準機能とブラウザで開けます。

   ```text
   https://furusapo.github.io/tabetsuna-nfc-stamp/
   ```

3. **iPhoneで読む。** 背景でのタグ読み取りに対応した機種で画面を点灯・ロック解除し、本体の上端をタグに近づけます。通知が出たらタップし、Safariで開きます。古い機種の読み取り方法は機種とiOSのバージョンによります。
4. **Androidで読む。** 設定でNFCをオンにし、画面を点灯・ロック解除します。背面の上部または中央に数秒かざします。アンテナ位置は機種によって異なります。通知やアプリ選択が出たらChromeなどでURLを開きます。
5. **うまくいかない場合。** まず上のURLを直接開きます。タグを貼った状態で位置や角度を変え、厚いケースや磁石付きのアクセサリーを外して再試行します。金属対応タグか、レコード種別がURLかも確認します。同じタグを続けて読むときは一度離してからかざします。
6. **QRコードで開く。** [URL入りのQRコード](assets/nfc-url-qr.svg)を開くか印刷し、スマートフォンのカメラで読み取ります。QRコードとNFCタグは同じURLを開きます。

## 開発・公開

`index.html` が表示、`style.css` が演出、`script.js` が再生と操作を担当します。押印時には、将来の連携口としてページ内で `stamp:pressed` イベントを発行します。ページの表示に外部フォント、API、有料音源を使用しません。

GitHub Pagesは、この公開リポジトリの **Settings → Pages** で **Deploy from a branch** を選び、**main / (root)** を指定します。以降は `main` の更新で再公開されます。公開後は上記URLとHTTPSでの配信を確認します。GitHub Freeの公開リポジトリで利用できる構成です。スタンプ本体、NFCタグ、印刷物などを購入する場合のみ実費が発生します。

Playwrightで同じ検証を行う場合は、Node.jsを使って下のコマンドを実行します。

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
STAMP_SCREENSHOTS=screenshots node tests/smoke.mjs
```

利用可能なWebKitで試すときは `npx playwright install webkit` の後に `STAMP_ENGINE=webkit node tests/smoke.mjs` を実行します。公開先を検証するには `STAMP_TEST_URL` に対象のHTTPS URLを指定します。
