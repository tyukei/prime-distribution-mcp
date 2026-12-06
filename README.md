# 素数分布 MCP

素数とその累乗を重み付きで数えた `ψ(x)` に、ゼータ関数の零点から求めた近似を重ねます。スライダーで零点を0〜40組に切り替え、再生できます。

![2〜40、零点5組。青い階段が ψ(x)、オレンジが近似曲線](docs/images/prime-distribution.png)

[Claude Code Desktop](#claude-code-desktopで接続) · [AWSに配備](#awsに配備) · [認証と費用](#認証と費用) · [コピペ用プロンプト](#コピペ用プロンプト)

## Claude Code Desktopで接続

1. **Code → Plugins → Add → Add custom connector** を開きます。

   ![Claude CodeのPlugins画面。右上のAddメニューにAdd custom connectorがある](docs/images/claude-code-add-connector.png)

2. **Server URL** にCloudFormationの `GatewayUrl` を貼り、**Continue** を押します。
3. 名前を「素数分布 MCP」にします。**OAuth client** で **Your own OAuth client** を選び、**Client ID** に `ClaudeClientId` を入力します。**Client secret** は空欄です。

   ![OAuth設定。Your own OAuth clientを選び、Client IDを入力。Client secretは空欄](docs/images/claude-code-oauth-settings.png)

4. **Add → Connect** を選び、招待メールのアカウントでCognitoにログインします。

Codeでツールを確認し、グラフはClaude Desktopの **Chat** で[接続後のプロンプト](#接続後)を貼り付けて表示します。 [Claude Code Desktopの手順](https://code.claude.com/docs/en/desktop#connect-external-tools) · [カスタムコネクタの手順](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## AWSに配備

[CloudFormation](cloudformation.yaml) が、東京の **AgentCore Gateway → Runtime** と招待制の **Cognito** を作ります。

<details>
<summary>AWS CLIで配備する</summary>

Node.js 22、AWS CLI、同じAWSアカウントの東京リージョンにある非公開S3バケットを使います。

```bash
export AWS_REGION=ap-northeast-1
export CODE_BUCKET=your-private-tokyo-bucket
STACK_NAME=prime-distribution-mcp

aws sts get-caller-identity
npm ci
bash package-runtime.sh
npm test

ZIP_PATH=dist/prime-distribution-runtime.zip
CODE_SHA=$(sha256sum "$ZIP_PATH" | cut -d ' ' -f 1)
CODE_KEY="prime-distribution/${CODE_SHA}.zip"

aws s3 cp "$ZIP_PATH" "s3://$CODE_BUCKET/$CODE_KEY" --sse AES256
aws cloudformation deploy \
  --stack-name "$STACK_NAME" \
  --template-file cloudformation.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides CodeBucket="$CODE_BUCKET" CodeKey="$CODE_KEY"
aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
  --query 'Stacks[0].Outputs' --output table
```

配備後、管理者が出力の `UserPoolId` を開き、Cognitoで利用者を招待します。`GatewayUrl` と `ClaudeClientId` がコネクタ設定に必要です。

</details>

## 認証と費用

- **認証**　招待を受けた利用者がCognitoでログイン。ClaudeはOAuthの認可コードとPKCEを使い、Gatewayは発行元・クライアントID・`prime-distribution/invoke` スコープを検証します。GatewayからRuntimeへは専用IAMロールで接続します。 [AWSの認証設定](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-inbound-auth.html)
- **Gateway**　1,000 API呼び出しで **$0.005**。グラフのスライダーと再生は画面内で動きます。 [AgentCore料金](https://aws.amazon.com/bedrock/agentcore/pricing/)
- **Runtime・その他**　Runtimeは使用したvCPU・メモリ時間、Cognitoは月間アクティブユーザーに応じて課金されます。Cognito Lite/Essentialsの直接ログインには、対象アカウントまたは組織で月10,000人までの無料枠があります。S3、利用したログ、Claudeの利用料金は別です。 [AgentCore料金](https://aws.amazon.com/bedrock/agentcore/pricing/) · [Cognito料金](https://aws.amazon.com/cognito/pricing/) · [S3料金](https://aws.amazon.com/s3/pricing/)

## コピペ用プロンプト

<details>
<summary>AWSセットアップ用</summary>

> このリポジトリを AWS アカウント <対象アカウント> の東京に配備して。STSで対象を確認し、READMEに沿ってテスト、非公開S3へのZIPアップロード、CloudFormation配備を進めて。変更は数学MCP用に限定。GatewayUrl、ClaudeClientId、UserPoolIdと、未ログインの呼び出しが拒否されることを確認して。

</details>

<details>
<summary>MCPクライアント用</summary>

> Claude Code Desktopに「素数分布 MCP」を追加して。GatewayUrlとClaudeClientIdを使い、OAuthはYour own OAuth client、Client secretは空欄。Cognitoが開いたら本人にログインを渡し、接続後に math___compare_prime_distribution が見えることを確認して。

</details>

### 接続後

> MCPを使って、100までの素数分布を零点5組から表示して。操作できるグラフを開き、0組・5組・20組の平均絶対誤差も教えて。

<details>
<summary>ローカルで試す</summary>

```bash
npm ci
npm run build
npm test
npm start
```

MCP Inspectorは `http://127.0.0.1:8000/mcp` に接続します。グラフだけ見る場合は `dist/prime-distribution.html` を開きます。

ツールは `compare_prime_distribution`。引数は `max_x`（40または100、既定値100）と `initial_zero_pairs`（0〜40、既定値5）です。

</details>

[数学の出典](https://dlmf.nist.gov/25.16) · [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview)
