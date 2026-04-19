# CareQueue Live — Deployment

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 20.x |
| pnpm | ≥ 9.x |
| AWS CLI | v1 or v2 |
| AWS account | IAM user with deploy permissions |

Serverless Framework is a local devDependency — no global install needed.

---

## 1. AWS CLI Profile

```bash
aws configure --profile carequeue
# Enter: Access Key ID, Secret Access Key, region: us-east-1, format: json

export AWS_PROFILE=carequeue              # bash/zsh
# $env:AWS_PROFILE = "carequeue"         # PowerShell

aws sts get-caller-identity               # verify
```

---

## 2. Deploy the Backend

```bash
pnpm install
pnpm build:shared

cd packages/backend
pnpm exec serverless deploy --stage dev
```

**Expected output:**

```
✔ Service deployed to stack carequeue-live-dev

endpoint: wss://<ID>.execute-api.us-east-1.amazonaws.com/dev
functions:
  wsConnect, wsDisconnect, wsDefault, wsRegisterClient,
  wsSubmitIntake, wsUpdateStatus, wsRequestQueueSnapshot, wsPing
```

Copy the `wss://` URL — required for the frontend build.

**Retrieve URL later:**

```bash
aws cloudformation describe-stacks \
  --stack-name carequeue-live-dev \
  --query "Stacks[0].Outputs[?OutputKey=='WebSocketApiUrl'].OutputValue" \
  --output text
```

---

## 3. Build the Frontend

```bash
# From monorepo root
NEXT_PUBLIC_WS_URL=wss://<ID>.execute-api.us-east-1.amazonaws.com/dev \
  pnpm build:frontend:static
```

Output is written to `packages/frontend/out/`.

> **Note:** `NEXT_PUBLIC_WS_URL` is baked into the JS bundle at build time. Rebuild any time the WebSocket URL changes.

---

## 4. Host the Frontend

### S3 Static Website (AWS-native)

```bash
BUCKET=carequeue-live-frontend-<your-account-id>
AWS_PROFILE=carequeue

aws s3 mb s3://$BUCKET --region us-east-1

aws s3 website s3://$BUCKET \
  --index-document index.html \
  --error-document 404.html

aws s3api put-public-access-block \
  --bucket $BUCKET \
  --public-access-block-configuration \
    "BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false"

aws s3api put-bucket-policy --bucket $BUCKET --policy \
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":"*","Action":"s3:GetObject","Resource":"arn:aws:s3:::'"$BUCKET"'/*"}]}'

aws s3 sync packages/frontend/out s3://$BUCKET --delete

echo "http://$BUCKET.s3-website-us-east-1.amazonaws.com"
```

**URLs:**

| Route | URL |
|-------|-----|
| Home | `http://$BUCKET.s3-website-us-east-1.amazonaws.com/` |
| Patient | `http://$BUCKET.s3-website-us-east-1.amazonaws.com/patient/` |
| Staff | `http://$BUCKET.s3-website-us-east-1.amazonaws.com/staff/` |

> Note: URLs require the trailing slash (e.g. `/patient/` not `/patient`). This is enforced by `trailingSlash: true` in `next.config.js`.

> For HTTPS, add a CloudFront distribution in front of the bucket.

---

## 5. Verify the Backend

```bash
npm i -g wscat   # one-time install

WSS=wss://<ID>.execute-api.us-east-1.amazonaws.com/dev

# Ping
wscat -c $WSS -x '{"action":"ping"}' --wait 3
# → {"type":"pong","payload":{},...}

# Register as patient
wscat -c $WSS \
  -x '{"action":"registerClient","payload":{"role":"patient","department":"cardiology"}}' \
  --wait 3
# → {"type":"registered","payload":{"role":"patient","connectionId":"..."},...}

# Submit intake
wscat -c $WSS \
  -x '{"action":"submitIntake","payload":{"patientName":"Jane Doe","department":"cardiology","priority":"urgent","chiefComplaint":"chest pain","age":72}}' \
  --wait 5
# → {"type":"intakeAccepted","payload":{"sessionId":"...","triageScore":85,...},...}
```
