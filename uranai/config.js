// ここだけ書きかえれば設定が変わります
const CFG={
  sample:false,      // true にすると、QRを使わずにスマホ側の画面を見られる見本用リンクが出ます
  start:'today',     // 開いたときの画面 today=スマホ / shop=店頭
  url:'https://app.canvasart-liko.co.jp/uranai/',            // NFCとQRに使うURL。空なら、このページ自身のURL
  shop:'https://likoshop.base.ec/items/171518262', // おみくじのQRに入れる商品ページ
  sheet:'',          // GoogleスプレッドシートのID。空なら content.js の内容を使います
  charm:true,        // 店頭の結果に、NFCキーチャームの案内を出す（出さないときは false）
  qrMinutes:15,      // 持ち帰りQRの有効期限（分）
  idle:60,           // 店頭：無操作で確認を出すまで（秒）
  idleQr:120,        // 店頭：QR表示中はこちら（秒）
  idleLast:15        // 確認を出してから消すまで（秒）
};
