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

## 認証

1. 管理者が、このスタックのCognitoユーザープールに利用者を招待します。
2. 利用者がClaudeのカスタムコネクタを追加し、`GatewayUrl` と `ClaudeClientId` を設定します。
3. 利用者はCognitoのログイン画面で認証します。ClaudeはOAuth 2.0認可コードとPKCEを使い、取得したアクセストークンをHTTPSでGatewayへ送ります。
4. Gatewayは発行元、アプリクライアント、`prime-distribution/invoke` スコープを確認し、専用IAMロールで数学Runtimeを呼びます。

`ClaudeClientId` は公開クライアントの識別子です。利用者のパスワード、認証コード、トークンはCognitoの認証画面とOAuthフローで扱います。AWSの操作権限は、スタックを管理する担当者のIAMセッションで扱います。 [Gatewayの認証](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-inbound-auth.html) · [Claudeカスタムコネクタの設定](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## AWSの費用

| サービス | 課金の目安 |
| --- | --- |
| AgentCore Gateway | AWS公表単価はAPI呼び出し1,000回あたり **$0.005**。たとえば合計10,000回で **$0.05**。1回の会話でもツール一覧や呼び出しなど複数のリクエストが発生します。 |
| AgentCore Runtime | vCPU時間とメモリのGB時間に応じて課金。V2 ARMの従量単価は、AWS公表表で **$0.1276/vCPU時** と **$0.0169/GB時**。テンプレートはアイドル60秒、セッション最大600秒です。 |
| Cognito | 月間アクティブユーザーで課金。Lite/EssentialsでCognitoに直接ログインする利用者は、対象のAWSアカウントまたはOrganizations全体で月間10,000人までの無料枠があります。 |
| S3・CloudWatch | S3の配備ZIPの保管とリクエスト、CloudWatchを利用した場合のログとメトリクスはそれぞれの料金に従います。 |

以上は2026年12月時点の公表単価を使った目安です。実際の費用は東京リージョンの単価、リクエスト数、Runtimeセッションの使用量、無料枠の利用状況で決まります。グラフを開いた後のスライダーや再生はブラウザ内で動作し、追加のMCP呼び出しは発生しません。Claudeの利用料金は別です。 [AgentCore料金](https://aws.amazon.com/bedrock/agentcore/pricing/) · [Cognito料金](https://aws.amazon.com/cognito/pricing/) · [S3料金](https://aws.amazon.com/s3/pricing/) · [CloudWatch料金](https://aws.amazon.com/cloudwatch/pricing/)

## エージェントに渡すプロンプト

### 1. AWSセットアップ用

```text
このリポジトリの数学MCPを、指定したAWSアカウントの東京リージョン
(ap-northeast-1) に配備してください。最初に aws sts get-caller-identity
でアカウントを確認し、指定値と一致してから進めてください。
npm ci、npm run build、npm test を実行し、package-runtime.sh でZIPを作成。
東京の同一アカウントに配備用の非公開S3バケットを用意し、ZIPを
SHA-256を含むキーにSSE-S3で保存してください。cloudformation.yaml で
prime-distribution-mcp スタックを配備してください。
変更対象はこの数学MCP専用のリソースに限定してください。
既存スタックがあれば状態と変更内容を調べ、失敗時はCloudFormationの
イベントから失敗したリソースと理由を特定してください。
完了後にRuntimeとGatewayターゲットの状態、GatewayのOAuthメタデータ、
未認証の呼び出しが拒否されることを確認してください。
GatewayUrl、ClaudeClientId、UserPoolIdと、実際に確認できた結果を報告してください。
認証情報や利用者の個人情報はチャット、Git、ログに書かず、利用者への
招待は対象者と送信の指示が揃ってから実施してください。
```

### 2. MCPクライアント設定用

```text
CloudFormationの出力 GatewayUrl と ClaudeClientId を使って、Claudeに
「素数分布」のカスタムコネクタを追加してください。
リモートMCP URLはGatewayUrlをそのまま使い、OAuthは
Your own OAuth client を選択して ClaudeClientId を入力してください。
クライアントシークレットは空欄です。
Cognitoの本人ログインが表示されたら、招待を受けた本人に画面を渡してください。
接続後は math___compare_prime_distribution が見えることと、
MCP Appsのグラフが開くことを確認してください。数値と表示の結果を報告してください。
```

### 3. 接続後にClaudeへ渡すプロンプト

```text
「素数分布」のMCPを使って、2から100までの重み付き素数分布 ψ(x) と、
リーマンゼータ関数の零点による近似を、最初は零点5組で表示してください。
零点の組数を動かして比較できるグラフを開き、半整数の98点における
0組、5組、20組それぞれの平均絶対誤差も、ツールの値を使って説明してください。
```

[数学の出典](https://dlmf.nist.gov/25.16) · [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview) · [AWSの構成例](https://aws.amazon.com/blogs/machine-learning/build-interactive-mcp-apps-using-amazon-bedrock-agentcore/)
