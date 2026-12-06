# 数学MCP　ゼータ関数の零点と素数分布

`compare_prime_distribution` を呼ぶと、重み付き素数分布 `ψ(x)` とゼータ関数の零点から求めた近似を比較できます。MCP Apps対応のクライアントには、スライダーと再生ボタン付きのグラフを表示します。階段の跳びと近似曲線はあらかじめ計算し、グラフに同梱します。

| 入力 | 値 | 既定値 |
| --- | --- | --- |
| `max_x` | `40` または `100` | `100` |
| `initial_zero_pairs` | `0`〜`40` の整数 | `5` |

MCP AppsのリソースURIは `ui://math/prime-distribution-v1` です。要約には半整数の評価点数と平均絶対誤差を含めます。たとえば `max_x=100` の98点では、0組・5組・20組の誤差は順に1.174、0.819、0.542です。

## ローカルで起動

Node.js 22を使用します。

```sh
npm ci
npm run build
npm test
npm start
```

MCP Inspectorから `http://127.0.0.1:8000/mcp` にStreamable HTTPで接続できます。アプリの操作だけ試す場合は `dist/prime-distribution.html` を開きます。stdioに対応したクライアントは `node /absolute/path/to/server.mjs --stdio` で起動できます。

## 東京へ配備

付属の `cloudformation.yaml` は専用のCognitoユーザープール、AgentCore GatewayとRuntime、IAMロールを作成します。Cognitoの自己登録は無効で、Claudeの認可コードフローを使います。アップロード用に、同じAWSアカウントの東京リージョンにあるSSE-S3の非公開S3バケットを指定します。

配備ZIPを再ビルドする場合は `npm ci` の後に `bash package-runtime.sh` を実行します。配布済みのZIPを配備する場合は、それを `ZIP_PATH` に指定できます。

```sh
export AWS_REGION=ap-northeast-1
export CODE_BUCKET=your-private-tokyo-bucket
export ZIP_PATH=dist/prime-distribution-runtime.zip
STACK_NAME=prime-distribution-mcp
CODE_SHA=$(sha256sum "$ZIP_PATH" | cut -d ' ' -f 1)
CODE_KEY="prime-distribution/${CODE_SHA}.zip"

aws sts get-caller-identity
aws s3 cp "$ZIP_PATH" "s3://$CODE_BUCKET/$CODE_KEY" --sse AES256 --region "$AWS_REGION"
aws cloudformation deploy \
  --region "$AWS_REGION" \
  --stack-name "$STACK_NAME" \
  --template-file cloudformation.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides CodeBucket="$CODE_BUCKET" CodeKey="$CODE_KEY"
aws cloudformation describe-stacks --region "$AWS_REGION" --stack-name "$STACK_NAME" \
  --query 'Stacks[0].Outputs' --output table
```

利用者は `UserPoolId` のプールにCognitoの管理画面から招待します。Claudeでカスタムコネクタを追加し、URLに `GatewayUrl`、OAuthの **Your own OAuth client** に `ClaudeClientId` を設定します。招待された利用者はCognitoの画面でログインします。

Claudeで「100までの重み付き素数分布を、零点5組から表示して」と入力します。公開されるツール名は `math___compare_prime_distribution` です。グラフを開いてスライダー、再生、範囲切替を確認します。認証を確認する場合は、未ログインでの呼び出しが拒否されることも確認します。

[数学の出典](https://dlmf.nist.gov/25.16) · [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview) · [AWSの構成例](https://aws.amazon.com/blogs/machine-learning/build-interactive-mcp-apps-using-amazon-bedrock-agentcore/)
