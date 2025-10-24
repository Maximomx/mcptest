# MCP Server Test Suite

Automated testing suite for MCP (Model Context Protocol) servers with OAuth authentication. This tool validates server connectivity and response quality after each release.

## Features

- **Connection Testing**: Verifies MCP server connection with OAuth authentication
- **Response Validation**: Ensures responses meet quality criteria (minimum line count)
- **Release Validation**: Perfect for CI/CD pipelines to test server releases
- **Detailed Reporting**: Clear pass/fail status with comprehensive logs

## Prerequisites

- Node.js 18+
- TypeScript
- An MCP server with OAuth authentication
- OAuth credentials (client ID, secret, tokens)

## Installation

1. Clone this repository:
```bash
git clone <repository-url>
cd mcptest
```

2. Install dependencies:
```bash
npm install
```

3. Configure your environment:
```bash
cp .env.example .env
```

4. Edit `.env` with your MCP server details:
```env
# Server configuration
MCP_SERVER_COMMAND=node
MCP_SERVER_ARGS=path/to/your/mcp-server.js

# OAuth credentials
OAUTH_CLIENT_ID=your-client-id
OAUTH_CLIENT_SECRET=your-client-secret
OAUTH_TOKEN=your-access-token
OAUTH_REFRESH_TOKEN=your-refresh-token

# Test configuration
TEST_PROMPT=Show me the account status
MIN_RESPONSE_LINES=10
TEST_TIMEOUT=30000
```

## Usage

### Build the Test Suite

```bash
npm run build
```

### Run Tests

```bash
npm test
```

The test will:
1. Connect to your MCP server using OAuth
2. Send the configured test prompt (default: "Show me the account status")
3. Validate the response has at least 10 lines
4. Report detailed results

### Exit Codes

- `0`: All tests passed
- `1`: Tests failed or error occurred

## Test Criteria

The test validates two critical aspects:

### 1. Connection Test
- Establishes connection to MCP server
- Verifies OAuth authentication
- Retrieves server information and capabilities

### 2. Response Quality Test
- Sends test prompt to server
- Receives response
- Validates response contains minimum required lines (default: 10)
- Displays preview of response

## Configuration Options

| Variable | Description | Default |
|----------|-------------|---------|
| `MCP_SERVER_COMMAND` | Command to run server | `node` |
| `MCP_SERVER_ARGS` | Server script path and args | (required) |
| `OAUTH_CLIENT_ID` | OAuth client ID | (required) |
| `OAUTH_CLIENT_SECRET` | OAuth client secret | (required) |
| `OAUTH_TOKEN` | OAuth access token | (required) |
| `OAUTH_REFRESH_TOKEN` | OAuth refresh token | (required) |
| `TEST_PROMPT` | Test prompt to send | `Show me the account status` |
| `MIN_RESPONSE_LINES` | Minimum response lines | `10` |
| `TEST_TIMEOUT` | Timeout in milliseconds | `30000` |

## Example Output

```
═══════════════════════════════════════════════════
      MCP Server Release Test Suite
═══════════════════════════════════════════════════

Configuration:
  Server: node dist/mcp-server.js
  Test Prompt: "Show me the account status"
  Min Response Lines: 10
  Timeout: 30000ms

🔌 Connecting to MCP server...
   Command: node
   Args: dist/mcp-server.js
✅ Connection established successfully

📋 Server Information:
   Name: my-mcp-server
   Version: 1.0.0

📝 Testing prompt execution...
   Prompt: "Show me the account status"
   Available tools: 3
   Using tool: get_account_status

📊 Response Analysis:
   Lines received: 15
   Required minimum: 10

   Preview (first 5 lines):
   Account Status Report
   =====================
   Account ID: 12345
   Status: Active
   Balance: $1,234.56
   ...

✅ TEST PASSED: Response meets quality criteria (15 >= 10 lines)

🔌 Connection closed

═══════════════════════════════════════════════════
                 TEST SUMMARY
═══════════════════════════════════════════════════
Status: ✅ PASSED
Duration: 2.34s
Connection: ✅
Response Received: ✅
Response Quality: 15/10 lines ✅
═══════════════════════════════════════════════════
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Test MCP Server

on:
  release:
    types: [published]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install dependencies
        run: npm install

      - name: Build
        run: npm run build

      - name: Run MCP Server Tests
        env:
          MCP_SERVER_ARGS: ${{ secrets.MCP_SERVER_ARGS }}
          OAUTH_CLIENT_ID: ${{ secrets.OAUTH_CLIENT_ID }}
          OAUTH_CLIENT_SECRET: ${{ secrets.OAUTH_CLIENT_SECRET }}
          OAUTH_TOKEN: ${{ secrets.OAUTH_TOKEN }}
          OAUTH_REFRESH_TOKEN: ${{ secrets.OAUTH_REFRESH_TOKEN }}
        run: npm test
```

## Troubleshooting

### Connection Failures

If connection fails:
1. Verify MCP server is running
2. Check OAuth credentials are valid
3. Ensure server path in `MCP_SERVER_ARGS` is correct
4. Check server logs for authentication errors

### Response Validation Failures

If response validation fails:
1. Manually test the prompt with your server
2. Verify the response format
3. Adjust `MIN_RESPONSE_LINES` if needed
4. Check if the prompt is correctly formatted

### Timeout Issues

If tests timeout:
1. Increase `TEST_TIMEOUT` value
2. Check if server is responding slowly
3. Verify network connectivity

## Development

### Project Structure

```
mcptest/
├── src/
│   └── test-mcp-server.ts    # Main test implementation
├── dist/                      # Compiled JavaScript (generated)
├── package.json              # Dependencies and scripts
├── tsconfig.json             # TypeScript configuration
├── .env.example              # Environment template
└── README.md                 # This file
```

### Running in Development Mode

```bash
npm run build && npm test
```

## License

MIT

## Contributing

Issues and pull requests welcome!
