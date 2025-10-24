#!/usr/bin/env node

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface TestConfig {
  serverCommand: string;
  serverArgs: string[];
  testPrompt: string;
  minResponseLines: number;
  timeout: number;
}

interface TestResult {
  success: boolean;
  connectionEstablished: boolean;
  responseReceived: boolean;
  responseLineCount: number;
  responsePreview: string;
  error?: string;
  duration: number;
}

/**
 * Test MCP Server Connection and Response Quality
 *
 * This function tests:
 * 1. Connection to the MCP server (with OAuth)
 * 2. Ability to send a test prompt
 * 3. Validation that response meets minimum quality criteria (10+ lines)
 */
async function testMCPServer(config: TestConfig): Promise<TestResult> {
  const startTime = Date.now();
  const result: TestResult = {
    success: false,
    connectionEstablished: false,
    responseReceived: false,
    responseLineCount: 0,
    responsePreview: '',
    duration: 0
  };

  let client: Client | null = null;
  let transport: StdioClientTransport | null = null;

  try {
    console.log('🔌 Connecting to MCP server...');
    console.log(`   Command: ${config.serverCommand}`);
    console.log(`   Args: ${config.serverArgs.join(' ')}`);

    // Create the stdio transport for the MCP server
    transport = new StdioClientTransport({
      command: config.serverCommand,
      args: config.serverArgs,
      env: {
        ...process.env,
        // OAuth credentials from environment
        OAUTH_CLIENT_ID: process.env.OAUTH_CLIENT_ID,
        OAUTH_CLIENT_SECRET: process.env.OAUTH_CLIENT_SECRET,
        OAUTH_TOKEN: process.env.OAUTH_TOKEN,
        OAUTH_REFRESH_TOKEN: process.env.OAUTH_REFRESH_TOKEN,
      }
    });

    // Create the MCP client
    client = new Client({
      name: 'mcp-test-client',
      version: '1.0.0',
    }, {
      capabilities: {
        sampling: {},
      }
    });

    // Connect to the server
    await client.connect(transport);
    result.connectionEstablished = true;
    console.log('✅ Connection established successfully');

    // Get server capabilities
    console.log('\n📋 Server Information:');
    const serverInfo = await client.getServerVersion();
    console.log(`   Name: ${serverInfo.name || 'Unknown'}`);
    console.log(`   Version: ${serverInfo.version || 'Unknown'}`);

    // List available prompts
    console.log('\n📝 Testing prompt execution...');
    console.log(`   Prompt: "${config.testPrompt}"`);

    // Call the sampling capability to get a response
    // Note: The exact API depends on your MCP server implementation
    // This uses the callTool method to invoke the server
    const toolsList = await client.listTools();
    console.log(`   Available tools: ${toolsList.tools.length}`);

    // Try to get a response - using tools if available
    let responseText = '';

    if (toolsList.tools.length > 0) {
      // Use the first available tool or find account-related tool
      const accountTool = toolsList.tools.find(t =>
        t.name.toLowerCase().includes('account') ||
        t.name.toLowerCase().includes('status')
      ) || toolsList.tools[0];

      console.log(`   Using tool: ${accountTool.name}`);

      const toolResponse = await client.callTool({
        name: accountTool.name,
        arguments: {
          query: config.testPrompt
        }
      });

      // Extract text from response
      if (toolResponse.content && Array.isArray(toolResponse.content)) {
        responseText = toolResponse.content
          .map(c => c.type === 'text' ? c.text : '')
          .join('\n');
      }
    } else {
      // Try using resources or prompts
      const resourcesList = await client.listResources();
      if (resourcesList.resources.length > 0) {
        const resource = resourcesList.resources[0];
        console.log(`   Using resource: ${resource.uri}`);

        const resourceContent = await client.readResource({
          uri: resource.uri
        });

        if (resourceContent.contents && Array.isArray(resourceContent.contents)) {
          responseText = resourceContent.contents
            .map(c => c.type === 'text' ? c.text : '')
            .join('\n');
        }
      } else {
        // Try prompts
        const promptsList = await client.listPrompts();
        if (promptsList.prompts.length > 0) {
          const prompt = promptsList.prompts[0];
          console.log(`   Using prompt: ${prompt.name}`);

          const promptResponse = await client.getPrompt({
            name: prompt.name,
            arguments: {}
          });

          if (promptResponse.messages && Array.isArray(promptResponse.messages)) {
            responseText = promptResponse.messages
              .map(m => m.content.type === 'text' ? m.content.text : '')
              .join('\n');
          }
        }
      }
    }

    if (!responseText) {
      throw new Error('No response received from MCP server');
    }

    result.responseReceived = true;

    // Count lines in response
    const lines = responseText.split('\n').filter(line => line.trim().length > 0);
    result.responseLineCount = lines.length;
    result.responsePreview = lines.slice(0, 5).join('\n') + (lines.length > 5 ? '\n...' : '');

    console.log(`\n📊 Response Analysis:`);
    console.log(`   Lines received: ${result.responseLineCount}`);
    console.log(`   Required minimum: ${config.minResponseLines}`);
    console.log(`\n   Preview (first 5 lines):`);
    console.log(result.responsePreview.split('\n').map(l => `   ${l}`).join('\n'));

    // Validate response meets criteria
    if (result.responseLineCount >= config.minResponseLines) {
      result.success = true;
      console.log(`\n✅ TEST PASSED: Response meets quality criteria (${result.responseLineCount} >= ${config.minResponseLines} lines)`);
    } else {
      console.log(`\n❌ TEST FAILED: Response too short (${result.responseLineCount} < ${config.minResponseLines} lines)`);
    }

  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
    console.error(`\n❌ TEST FAILED: ${result.error}`);
  } finally {
    // Clean up connection
    if (client) {
      try {
        await client.close();
        console.log('\n🔌 Connection closed');
      } catch (closeError) {
        console.error('Warning: Error closing connection:', closeError);
      }
    }

    result.duration = Date.now() - startTime;
  }

  return result;
}

/**
 * Main test execution
 */
async function main() {
  console.log('═══════════════════════════════════════════════════');
  console.log('      MCP Server Release Test Suite');
  console.log('═══════════════════════════════════════════════════\n');

  // Load configuration from environment
  const config: TestConfig = {
    serverCommand: process.env.MCP_SERVER_COMMAND || 'node',
    serverArgs: (process.env.MCP_SERVER_ARGS || '').split(' ').filter(Boolean),
    testPrompt: process.env.TEST_PROMPT || 'Show me the account status',
    minResponseLines: parseInt(process.env.MIN_RESPONSE_LINES || '10', 10),
    timeout: parseInt(process.env.TEST_TIMEOUT || '30000', 10)
  };

  if (!config.serverArgs.length) {
    console.error('❌ Error: MCP_SERVER_ARGS not configured');
    console.error('   Please set MCP_SERVER_ARGS in .env file');
    console.error('   Example: MCP_SERVER_ARGS=path/to/server.js\n');
    process.exit(1);
  }

  console.log('Configuration:');
  console.log(`  Server: ${config.serverCommand} ${config.serverArgs.join(' ')}`);
  console.log(`  Test Prompt: "${config.testPrompt}"`);
  console.log(`  Min Response Lines: ${config.minResponseLines}`);
  console.log(`  Timeout: ${config.timeout}ms\n`);

  // Run the test with timeout
  const timeoutPromise = new Promise<TestResult>((_, reject) => {
    setTimeout(() => reject(new Error(`Test timeout after ${config.timeout}ms`)), config.timeout);
  });

  const testPromise = testMCPServer(config);

  try {
    const result = await Promise.race([testPromise, timeoutPromise]);

    // Print summary
    console.log('\n═══════════════════════════════════════════════════');
    console.log('                 TEST SUMMARY');
    console.log('═══════════════════════════════════════════════════');
    console.log(`Status: ${result.success ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`Duration: ${(result.duration / 1000).toFixed(2)}s`);
    console.log(`Connection: ${result.connectionEstablished ? '✅' : '❌'}`);
    console.log(`Response Received: ${result.responseReceived ? '✅' : '❌'}`);
    console.log(`Response Quality: ${result.responseLineCount}/${config.minResponseLines} lines ${result.responseLineCount >= config.minResponseLines ? '✅' : '❌'}`);
    if (result.error) {
      console.log(`Error: ${result.error}`);
    }
    console.log('═══════════════════════════════════════════════════\n');

    // Exit with appropriate code
    process.exit(result.success ? 0 : 1);

  } catch (error) {
    console.error('\n❌ Test execution error:', error);
    process.exit(1);
  }
}

// Run tests
main().catch(console.error);
